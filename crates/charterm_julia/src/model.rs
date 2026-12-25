//! Pure-Rust Julia-2 / Julia-2-Flash decision trunk (Qwen3.5 hybrid architecture):
//! 20 active layers (14 Gated-DeltaNet linear-attention + 6 full GQA attention with partial RoPE),
//! hidden=1024, SwiGLU MLP=3584, 255-way linear decision readout, zero-centred RMSNorm.
//! Supports shared-state branching: read the situation state once into `TrunkState`, then fork
//! read-only for each question branch (`should_dispatch`, `regime`, `quality_score`, ...).

use std::collections::HashSet;
use std::path::Path;

use serde::Deserialize;

use crate::quant::{QEmbedding, QLinear};
use crate::safetensors::SafeTensorsFile;

#[derive(Debug, Deserialize)]
struct TrunkWrapperConfig {
    text_config: TextConfig,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RopeParams {
    pub rope_theta: f64,
    #[serde(default = "default_partial_rotary")]
    pub partial_rotary_factor: f64,
}

fn default_partial_rotary() -> f64 {
    1.0
}

#[derive(Debug, Clone, Deserialize)]
pub struct TextConfig {
    pub hidden_size: usize,
    pub intermediate_size: usize,
    pub num_attention_heads: usize,
    pub num_key_value_heads: usize,
    pub head_dim: usize,
    pub num_hidden_layers: usize,
    pub layer_types: Vec<String>,
    pub linear_conv_kernel_dim: usize,
    pub linear_key_head_dim: usize,
    pub linear_num_key_heads: usize,
    pub linear_num_value_heads: usize,
    pub linear_value_head_dim: usize,
    pub rms_norm_eps: f64,
    pub rope_parameters: RopeParams,
}

struct LinearAttnWeights {
    in_proj_qkv: QLinear,
    in_proj_z: QLinear,
    in_proj_b: QLinear,
    in_proj_a: QLinear,
    conv1d_w: Vec<f32>, // [conv_dim, kernel_size] (row-major)
    dt_bias: Vec<f32>,  // [num_v_heads]
    a_log: Vec<f32>,    // [num_v_heads]
    norm_w: Vec<f32>,   // [v_head_dim] (standard RMSNorm, NOT 1+w)
    out_proj: QLinear,
}

struct FullAttnWeights {
    q_proj: QLinear, // [n_heads * head_dim * 2, hidden]
    k_proj: QLinear, // [n_kv_heads * head_dim, hidden]
    v_proj: QLinear, // [n_kv_heads * head_dim, hidden]
    o_proj: QLinear, // [hidden, n_heads * head_dim]
    q_norm_w: Vec<f32>, // [head_dim] (zero-centred RMSNorm: 1+w)
    k_norm_w: Vec<f32>, // [head_dim] (zero-centred RMSNorm: 1+w)
}

enum AttnKind {
    Linear {
        lin_idx: usize,
        w: LinearAttnWeights,
    },
    Full {
        att_idx: usize,
        w: FullAttnWeights,
    },
}

struct MlpWeights {
    gate_proj: QLinear,
    up_proj: QLinear,
    down_proj: QLinear,
}

struct LayerWeights {
    input_norm_w: Vec<f32>,
    post_attn_norm_w: Vec<f32>,
    attn: AttnKind,
    mlp: MlpWeights,
}

/// Reusable state for shared-state inference (`append` once, `ask` many branches read-only).
pub struct TrunkState {
    // Per active linear layer: conv tail [(kernel_size - 1) * conv_dim], row-major [t_slot, c]
    conv_states: Vec<Vec<f32>>,
    // Per active linear layer: recurrent matrix [n_v_heads * dk * dv], row-major [h, dk, dv]
    rec_states: Vec<Vec<f32>>,
    // Per active full-attention layer: K/V caches [n_kv_heads * n_tok * head_dim], stored token-major [t, kv_h, d]
    k_caches: Vec<Vec<f32>>,
    v_caches: Vec<Vec<f32>>,
    pub n_tok: usize,
}

impl TrunkState {
    pub fn empty() -> Self {
        Self {
            conv_states: Vec::new(),
            rec_states: Vec::new(),
            k_caches: Vec::new(),
            v_caches: Vec::new(),
            n_tok: 0,
        }
    }

    pub fn is_empty(&self) -> bool {
        self.n_tok == 0
    }
}

pub struct Julia2Model {
    st: SafeTensorsFile,
    pub cfg: TextConfig,
    embed: QEmbedding,
    layers: Vec<LayerWeights>,
    final_norm_w: Vec<f32>,
    readout_w: Vec<f32>, // [n_codes, hidden]
    readout_b: Vec<f32>, // [n_codes]
    pub n_codes: usize,
    n_lin: usize,
    n_att: usize,
    rot_dim: usize,
    inv_freq: Vec<f64>,
    conv_dim: usize,
    key_dim: usize,
    value_dim: usize,
    pub n_threads: usize,
}

#[inline]
fn rms_norm_zero_centered(x: &[f32], w: &[f32], eps: f64, out: &mut [f32]) {
    let d = w.len();
    let rows = x.len() / d;
    for r in 0..rows {
        let xr = &x[r * d..(r + 1) * d];
        let or = &mut out[r * d..(r + 1) * d];
        let mut ss = 0.0f64;
        for &v in xr {
            let vf = v as f64;
            ss += vf * vf;
        }
        let inv = 1.0 / (ss / (d as f64) + eps).sqrt();
        for i in 0..d {
            or[i] = ((xr[i] as f64) * inv * (1.0 + w[i] as f64)) as f32;
        }
    }
}

#[inline]
fn silu(x: f32) -> f32 {
    x / (1.0 + (-x).exp())
}

#[inline]
fn sigmoid(x: f32) -> f32 {
    1.0 / (1.0 + (-x).exp())
}

#[inline]
fn softplus(x: f64) -> f64 {
    if x > 20.0 {
        x
    } else if x < -20.0 {
        x.exp()
    } else {
        (1.0 + x.exp()).ln()
    }
}

fn default_threads() -> usize {
    if let Ok(raw) = std::env::var("CHARTERM_JULIA_THREADS") {
        if let Ok(n) = raw.trim().parse::<usize>() {
            return n.clamp(1, 32);
        }
    }
    let avail = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(4);
    (avail / 2).clamp(1, 8)
}

impl Julia2Model {
    pub fn load(model_dir: &Path) -> Result<Self, String> {
        let trunk_cfg_path = model_dir.join("trunk").join("config.json");
        let trunk_cfg_raw = std::fs::read_to_string(&trunk_cfg_path)
            .map_err(|e| format!("Failed to read {}: {e}", trunk_cfg_path.display()))?;
        let wrapper: TrunkWrapperConfig = serde_json::from_str(&trunk_cfg_raw)
            .map_err(|e| format!("Failed to parse trunk/config.json: {e}"))?;
        let cfg = wrapper.text_config;

        let weights_path = if model_dir.join("text.safetensors").is_file() {
            model_dir.join("text.safetensors")
        } else {
            model_dir.join("model.safetensors")
        };
        let st = SafeTensorsFile::open(&weights_path)?;

        let drop_set: HashSet<usize> = st
            .metadata("drop_layers")
            .unwrap_or("")
            .split(',')
            .filter_map(|s| {
                let t = s.trim();
                if t.is_empty() {
                    None
                } else {
                    t.parse::<usize>().ok()
                }
            })
            .collect();

        let embed = QEmbedding::load(&st, "trunk.language_model.embed_tokens", cfg.hidden_size)?;

        let mut layers = Vec::new();
        let mut n_lin = 0usize;
        let mut n_att = 0usize;

        for (i, kind) in cfg.layer_types.iter().enumerate() {
            if drop_set.contains(&i) {
                continue;
            }
            let pfx = format!("trunk.language_model.layers.{i}");
            let (input_norm_w, _) = st.load_f32_vec(&format!("{pfx}.input_layernorm.weight"))?;
            let (post_attn_norm_w, _) =
                st.load_f32_vec(&format!("{pfx}.post_attention_layernorm.weight"))?;

            let attn = if kind == "linear_attention" {
                let ap = format!("{pfx}.linear_attn");
                let w = LinearAttnWeights {
                    in_proj_qkv: QLinear::load(&st, &format!("{ap}.in_proj_qkv"))?,
                    in_proj_z: QLinear::load(&st, &format!("{ap}.in_proj_z"))?,
                    in_proj_b: QLinear::load(&st, &format!("{ap}.in_proj_b"))?,
                    in_proj_a: QLinear::load(&st, &format!("{ap}.in_proj_a"))?,
                    conv1d_w: st.load_f32_vec(&format!("{ap}.conv1d.weight"))?.0,
                    dt_bias: st.load_f32_vec(&format!("{ap}.dt_bias"))?.0,
                    a_log: st.load_f32_vec(&format!("{ap}.A_log"))?.0,
                    norm_w: st.load_f32_vec(&format!("{ap}.norm.weight"))?.0,
                    out_proj: QLinear::load(&st, &format!("{ap}.out_proj"))?,
                };
                let idx = n_lin;
                n_lin += 1;
                AttnKind::Linear { lin_idx: idx, w }
            } else {
                let ap = format!("{pfx}.self_attn");
                let w = FullAttnWeights {
                    q_proj: QLinear::load(&st, &format!("{ap}.q_proj"))?,
                    k_proj: QLinear::load(&st, &format!("{ap}.k_proj"))?,
                    v_proj: QLinear::load(&st, &format!("{ap}.v_proj"))?,
                    o_proj: QLinear::load(&st, &format!("{ap}.o_proj"))?,
                    q_norm_w: st.load_f32_vec(&format!("{ap}.q_norm.weight"))?.0,
                    k_norm_w: st.load_f32_vec(&format!("{ap}.k_norm.weight"))?.0,
                };
                let idx = n_att;
                n_att += 1;
                AttnKind::Full { att_idx: idx, w }
            };

            let mp = format!("{pfx}.mlp");
            let mlp = MlpWeights {
                gate_proj: QLinear::load(&st, &format!("{mp}.gate_proj"))?,
                up_proj: QLinear::load(&st, &format!("{mp}.up_proj"))?,
                down_proj: QLinear::load(&st, &format!("{mp}.down_proj"))?,
            };

            layers.push(LayerWeights {
                input_norm_w,
                post_attn_norm_w,
                attn,
                mlp,
            });
        }

        let (final_norm_w, _) = st.load_f32_vec("trunk.language_model.norm.weight")?;
        let (readout_w, ro_shape) = st.load_f32_vec("readout.weight")?;
        let (readout_b, _) = st.load_f32_vec("readout.bias")?;
        let n_codes = ro_shape[0];

        let rot_dim = ((cfg.head_dim as f64) * cfg.rope_parameters.partial_rotary_factor) as usize;
        let half_rot = rot_dim / 2;
        let mut inv_freq = Vec::with_capacity(half_rot);
        for i in 0..half_rot {
            let exp = (2 * i) as f64 / (rot_dim as f64);
            inv_freq.push(1.0 / cfg.rope_parameters.rope_theta.powf(exp));
        }

        let key_dim = cfg.linear_key_head_dim * cfg.linear_num_key_heads;
        let value_dim = cfg.linear_value_head_dim * cfg.linear_num_value_heads;
        let conv_dim = key_dim * 2 + value_dim;

        Ok(Self {
            st,
            cfg,
            embed,
            layers,
            final_norm_w,
            readout_w,
            readout_b,
            n_codes,
            n_lin,
            n_att,
            rot_dim,
            inv_freq,
            conv_dim,
            key_dim,
            value_dim,
            n_threads: default_threads(),
        })
    }

    pub fn new_state(&self) -> TrunkState {
        let km1 = self.cfg.linear_conv_kernel_dim - 1;
        let rec_len =
            self.cfg.linear_num_value_heads * self.cfg.linear_key_head_dim * self.cfg.linear_value_head_dim;
        TrunkState {
            conv_states: (0..self.n_lin).map(|_| vec![0.0f32; km1 * self.conv_dim]).collect(),
            rec_states: (0..self.n_lin).map(|_| vec![0.0f32; rec_len]).collect(),
            k_caches: (0..self.n_att).map(|_| Vec::new()).collect(),
            v_caches: (0..self.n_att).map(|_| Vec::new()).collect(),
            n_tok: 0,
        }
    }

    /// Reads state tokens into `state` (mutating recurrent/conv states and appending K/V).
    pub fn append_state(&self, state: &mut TrunkState, token_ids: &[u32]) -> Result<(), String> {
        if token_ids.is_empty() {
            return Ok(());
        }
        let h = self.cfg.hidden_size;
        let t = token_ids.len();
        let mut x = vec![0.0f32; t * h];
        for (i, &tid) in token_ids.iter().enumerate() {
            self.embed.lookup(&self.st, tid, &mut x[i * h..(i + 1) * h])?;
        }
        let pos0 = state.n_tok;
        self.forward_layers(state, &mut x, t, pos0, true);
        state.n_tok += t;
        Ok(())
    }

    /// Runs a read-only question branch on top of `state` and returns the 255-way readout logits.
    pub fn ask_branch(&self, state: &TrunkState, suffix_ids: &[u32]) -> Result<Vec<f32>, String> {
        if suffix_ids.is_empty() {
            return Err("Empty suffix token list".into());
        }
        let h = self.cfg.hidden_size;
        let t = suffix_ids.len();
        let mut x = vec![0.0f32; t * h];
        for (i, &tid) in suffix_ids.iter().enumerate() {
            self.embed.lookup(&self.st, tid, &mut x[i * h..(i + 1) * h])?;
        }
        let pos0 = state.n_tok;
        // Read-only fork: clone linear states? We avoid cloning when state is empty;
        // when non-empty, run with cloned local scratch inside forward_layers_readonly.
        let mut dummy_state = TrunkState::empty();
        if state.is_empty() {
            self.forward_layers(&mut dummy_state, &mut x, t, 0, false);
        } else {
            self.forward_layers_readonly(state, &mut x, t, pos0);
        }
        let last_in = &x[(t - 1) * h..t * h];
        let mut hl = vec![0.0f32; h];
        rms_norm_zero_centered(last_in, &self.final_norm_w, self.cfg.rms_norm_eps, &mut hl);

        let mut logits = vec![0.0f32; self.n_codes];
        for c in 0..self.n_codes {
            let row = &self.readout_w[c * h..(c + 1) * h];
            let mut sum = self.readout_b[c];
            for k in 0..h {
                sum += row[k] * hl[k];
            }
            logits[c] = sum;
        }
        Ok(logits)
    }

    /// One-shot convenience (no shared state).
    pub fn forward_oneshot(&self, token_ids: &[u32]) -> Result<Vec<f32>, String> {
        let empty = TrunkState::empty();
        self.ask_branch(&empty, token_ids)
    }

    fn build_rope_cos_sin(&self, pos0: usize, t: usize) -> (Vec<f32>, Vec<f32>) {
        let half_rot = self.rot_dim / 2;
        let mut cos = vec![0.0f32; t * half_rot];
        let mut sin = vec![0.0f32; t * half_rot];
        for step in 0..t {
            let p = (pos0 + step) as f64;
            let row_c = &mut cos[step * half_rot..(step + 1) * half_rot];
            let row_s = &mut sin[step * half_rot..(step + 1) * half_rot];
            for i in 0..half_rot {
                let ang = p * self.inv_freq[i];
                row_c[i] = ang.cos() as f32;
                row_s[i] = ang.sin() as f32;
            }
        }
        (cos, sin)
    }

    fn forward_layers(&self, state: &mut TrunkState, x: &mut [f32], t: usize, pos0: usize, write: bool) {
        let h = self.cfg.hidden_size;
        let im = self.cfg.intermediate_size;
        let (cos, sin) = self.build_rope_cos_sin(pos0, t);
        let mut norm_buf = vec![0.0f32; t * h];
        let mut attn_out = vec![0.0f32; t * h];
        let mut gate_buf = vec![0.0f32; t * im];
        let mut up_buf = vec![0.0f32; t * im];
        let mut mlp_out = vec![0.0f32; t * h];

        for layer in &self.layers {
            rms_norm_zero_centered(x, &layer.input_norm_w, self.cfg.rms_norm_eps, &mut norm_buf);
            match &layer.attn {
                AttnKind::Linear { lin_idx, w } => {
                    let km1 = self.cfg.linear_conv_kernel_dim - 1;
                    let rec_len = self.cfg.linear_num_value_heads
                        * self.cfg.linear_key_head_dim
                        * self.cfg.linear_value_head_dim;
                    if write {
                        let conv = &mut state.conv_states[*lin_idx];
                        let rec = &mut state.rec_states[*lin_idx];
                        self.run_linear_attn(w, &norm_buf, t, conv, rec, true, &mut attn_out);
                    } else {
                        let mut conv = vec![0.0f32; km1 * self.conv_dim];
                        let mut rec = vec![0.0f32; rec_len];
                        self.run_linear_attn(w, &norm_buf, t, &mut conv, &mut rec, false, &mut attn_out);
                    }
                }
                AttnKind::Full { att_idx, w } => {
                    if write {
                        let kc = &mut state.k_caches[*att_idx];
                        let vc = &mut state.v_caches[*att_idx];
                        self.run_full_attn(w, &norm_buf, t, &cos, &sin, kc, vc, pos0, true, &mut attn_out);
                    } else {
                        let mut empty_k = Vec::new();
                        let mut empty_v = Vec::new();
                        self.run_full_attn(
                            w,
                            &norm_buf,
                            t,
                            &cos,
                            &sin,
                            &mut empty_k,
                            &mut empty_v,
                            0,
                            false,
                            &mut attn_out,
                        );
                    }
                }
            }
            for i in 0..t * h {
                x[i] += attn_out[i];
            }

            rms_norm_zero_centered(x, &layer.post_attn_norm_w, self.cfg.rms_norm_eps, &mut norm_buf);
            layer.mlp.gate_proj.matmul(&self.st, t, &norm_buf, &mut gate_buf, self.n_threads);
            layer.mlp.up_proj.matmul(&self.st, t, &norm_buf, &mut up_buf, self.n_threads);
            for i in 0..t * im {
                gate_buf[i] = silu(gate_buf[i]) * up_buf[i];
            }
            layer.mlp.down_proj.matmul(&self.st, t, &gate_buf, &mut mlp_out, self.n_threads);
            for i in 0..t * h {
                x[i] += mlp_out[i];
            }
        }
    }

    fn forward_layers_readonly(&self, state: &TrunkState, x: &mut [f32], t: usize, pos0: usize) {
        let h = self.cfg.hidden_size;
        let im = self.cfg.intermediate_size;
        let (cos, sin) = self.build_rope_cos_sin(pos0, t);
        let mut norm_buf = vec![0.0f32; t * h];
        let mut attn_out = vec![0.0f32; t * h];
        let mut gate_buf = vec![0.0f32; t * im];
        let mut up_buf = vec![0.0f32; t * im];
        let mut mlp_out = vec![0.0f32; t * h];

        for layer in &self.layers {
            rms_norm_zero_centered(x, &layer.input_norm_w, self.cfg.rms_norm_eps, &mut norm_buf);
            match &layer.attn {
                AttnKind::Linear { lin_idx, w } => {
                    let mut conv = state.conv_states[*lin_idx].clone();
                    let mut rec = state.rec_states[*lin_idx].clone();
                    self.run_linear_attn(w, &norm_buf, t, &mut conv, &mut rec, false, &mut attn_out);
                }
                AttnKind::Full { att_idx, w } => {
                    self.run_full_attn_readonly(
                        w,
                        &norm_buf,
                        t,
                        &cos,
                        &sin,
                        &state.k_caches[*att_idx],
                        &state.v_caches[*att_idx],
                        state.n_tok,
                        &mut attn_out,
                    );
                }
            }
            for i in 0..t * h {
                x[i] += attn_out[i];
            }

            rms_norm_zero_centered(x, &layer.post_attn_norm_w, self.cfg.rms_norm_eps, &mut norm_buf);
            layer.mlp.gate_proj.matmul(&self.st, t, &norm_buf, &mut gate_buf, self.n_threads);
            layer.mlp.up_proj.matmul(&self.st, t, &norm_buf, &mut up_buf, self.n_threads);
            for i in 0..t * im {
                gate_buf[i] = silu(gate_buf[i]) * up_buf[i];
            }
            layer.mlp.down_proj.matmul(&self.st, t, &gate_buf, &mut mlp_out, self.n_threads);
            for i in 0..t * h {
                x[i] += mlp_out[i];
            }
        }
    }

    fn run_linear_attn(
        &self,
        w: &LinearAttnWeights,
        x: &[f32],
        t: usize,
        conv_state: &mut [f32], // [(K-1) * conv_dim]
        rec_state: &mut [f32],  // [H * dk * dv]
        write_state: bool,
        out: &mut [f32],
    ) {
        let num_h = self.cfg.linear_num_value_heads;
        let num_kh = self.cfg.linear_num_key_heads;
        let dk = self.cfg.linear_key_head_dim;
        let dv = self.cfg.linear_value_head_dim;
        let k_size = self.cfg.linear_conv_kernel_dim;
        let km1 = k_size - 1;
        let cd = self.conv_dim;
        let kd = self.key_dim;
        let vd = self.value_dim;
        let rep = num_h / num_kh;
        let q_scale = (dk as f64).powf(-0.5);

        let mut qkv = vec![0.0f32; t * cd];
        let mut z = vec![0.0f32; t * vd];
        let mut b_raw = vec![0.0f32; t * num_h];
        let mut a_raw = vec![0.0f32; t * num_h];
        w.in_proj_qkv.matmul(&self.st, t, x, &mut qkv, self.n_threads);
        w.in_proj_z.matmul(&self.st, t, x, &mut z, self.n_threads);
        w.in_proj_b.matmul(&self.st, t, x, &mut b_raw, 1);
        w.in_proj_a.matmul(&self.st, t, x, &mut a_raw, 1);

        // Depthwise causal conv1d + SiLU (channel-last over [conv_state; qkv])
        let mut y_conv = vec![0.0f32; t * cd];
        for step in 0..t {
            let dst = &mut y_conv[step * cd..(step + 1) * cd];
            for c in 0..cd {
                let cw = &w.conv1d_w[c * k_size..(c + 1) * k_size];
                let mut sum = 0.0f32;
                for kk in 0..k_size {
                    let src_pos = step + kk;
                    let val = if src_pos < km1 {
                        conv_state[src_pos * cd + c]
                    } else {
                        qkv[(src_pos - km1) * cd + c]
                    };
                    sum += val * cw[kk];
                }
                dst[c] = silu(sum);
            }
        }
        if write_state {
            // Keep last km1 rows of [conv_state; qkv]
            let total = km1 + t;
            let mut next_conv = vec![0.0f32; km1 * cd];
            for slot in 0..km1 {
                let pos = total - km1 + slot;
                let src = if pos < km1 {
                    &conv_state[pos * cd..(pos + 1) * cd]
                } else {
                    &qkv[(pos - km1) * cd..(pos - km1 + 1) * cd]
                };
                next_conv[slot * cd..(slot + 1) * cd].copy_from_slice(src);
            }
            conv_state.copy_from_slice(&next_conv);
        }

        // Exact step-by-step Gated-DeltaNet recurrence (parallel across heads h = 0..num_h)
        let mut o_heads = vec![0.0f32; t * vd];
        let rec_head_size = dk * dv;
        let eps = self.cfg.rms_norm_eps;
        let y_conv_ref = &y_conv;
        let z_ref = &z;
        let b_ref = &b_raw;
        let a_ref = &a_raw;
        let dt_bias = &w.dt_bias;
        let a_log = &w.a_log;
        let norm_w = &w.norm_w;

        // Gather head outputs directly into per-head slices, then copy or write strided safely via raw chunks?
        // Use a temporary [num_h, t * dv] buffer so every thread owns disjoint contiguous memory!
        let mut per_head_out = vec![0.0f32; num_h * t * dv];
        std::thread::scope(|sc| {
            let rec_chunks = rec_state.chunks_mut(rec_head_size);
            let out_chunks = per_head_out.chunks_mut(t * dv);
            for (h_idx, (s_mat, ho)) in rec_chunks.zip(out_chunks).enumerate() {
                let kh = h_idx / rep;
                let decay_base = -(a_log[h_idx] as f64).exp();
                let bias_h = dt_bias[h_idx] as f64;
                sc.spawn(move || {
                    let mut q_h = vec![0.0f64; dk];
                    let mut k_h = vec![0.0f64; dk];
                    let mut kv_mem = vec![0.0f64; dv];
                    let mut delta = vec![0.0f64; dv];
                    let mut o_vec = vec![0.0f64; dv];

                    for step in 0..t {
                        let row = &y_conv_ref[step * cd..(step + 1) * cd];
                        let q_src = &row[kh * dk..(kh + 1) * dk];
                        let k_src = &row[kd + kh * dk..kd + (kh + 1) * dk];
                        let v_src = &row[2 * kd + h_idx * dv..2 * kd + (h_idx + 1) * dv];

                        // l2norm(q) * dk^-0.5, l2norm(k)
                        let mut q_ss = 0.0f64;
                        let mut k_ss = 0.0f64;
                        for j in 0..dk {
                            let qv = q_src[j] as f64;
                            let kv = k_src[j] as f64;
                            q_ss += qv * qv;
                            k_ss += kv * kv;
                        }
                        let q_inv = q_scale / (q_ss + 1e-6).sqrt();
                        let k_inv = 1.0 / (k_ss + 1e-6).sqrt();
                        for j in 0..dk {
                            q_h[j] = (q_src[j] as f64) * q_inv;
                            k_h[j] = (k_src[j] as f64) * k_inv;
                        }

                        let beta = sigmoid(b_ref[step * num_h + h_idx]) as f64;
                        let g = decay_base * softplus((a_ref[step * num_h + h_idx] as f64) + bias_h);
                        let decay = g.exp() as f32;

                        // Decay state S *= exp(g), compute kv_mem = S^T k
                        kv_mem.fill(0.0);
                        for di in 0..dk {
                            let s_row = &mut s_mat[di * dv..(di + 1) * dv];
                            let ki = k_h[di];
                            for dj in 0..dv {
                                let sv = s_row[dj] * decay;
                                s_row[dj] = sv;
                                kv_mem[dj] += (sv as f64) * ki;
                            }
                        }

                        for dj in 0..dv {
                            delta[dj] = ((v_src[dj] as f64) - kv_mem[dj]) * beta;
                        }

                        // Rank-1 update S += k ⊗ delta, and o = S^T q
                        o_vec.fill(0.0);
                        for di in 0..dk {
                            let s_row = &mut s_mat[di * dv..(di + 1) * dv];
                            let ki = k_h[di];
                            let qi = q_h[di];
                            for dj in 0..dv {
                                let sv = ((s_row[dj] as f64) + ki * delta[dj]) as f32;
                                s_row[dj] = sv;
                                o_vec[dj] += (sv as f64) * qi;
                            }
                        }

                        // Standard RMSNorm (w, NOT 1+w) * silu(z)
                        let mut o_ss = 0.0f64;
                        for dj in 0..dv {
                            o_ss += o_vec[dj] * o_vec[dj];
                        }
                        let o_inv = 1.0 / (o_ss / (dv as f64) + eps).sqrt();
                        let z_sl = &z_ref[step * vd + h_idx * dv..step * vd + (h_idx + 1) * dv];
                        let ho_sl = &mut ho[step * dv..(step + 1) * dv];
                        for dj in 0..dv {
                            let normed = (o_vec[dj] * o_inv) * (norm_w[dj] as f64);
                            ho_sl[dj] = (normed * (silu(z_sl[dj]) as f64)) as f32;
                        }
                    }
                });
            }
        });

        for h_idx in 0..num_h {
            let src = &per_head_out[h_idx * t * dv..(h_idx + 1) * t * dv];
            for step in 0..t {
                o_heads[step * vd + h_idx * dv..step * vd + (h_idx + 1) * dv]
                    .copy_from_slice(&src[step * dv..(step + 1) * dv]);
            }
        }

        w.out_proj.matmul(&self.st, t, &o_heads, out, self.n_threads);
    }

    fn apply_qk_norm_and_rope(
        &self,
        q_raw: &[f32],
        k_raw: &[f32],
        t: usize,
        cos: &[f32],
        sin: &[f32],
        q_norm_w: &[f32],
        k_norm_w: &[f32],
        q_out: &mut [f32],
        k_out: &mut [f32],
        gate_out: &mut [f32],
    ) {
        let nh = self.cfg.num_attention_heads;
        let nkv = self.cfg.num_key_value_heads;
        let hd = self.cfg.head_dim;
        let half_rot = self.rot_dim / 2;
        let eps = self.cfg.rms_norm_eps;
        let q_stride = nh * hd * 2;
        let kv_stride = nkv * hd;

        let mut tmp = vec![0.0f32; hd];
        for step in 0..t {
            let c_row = &cos[step * half_rot..(step + 1) * half_rot];
            let s_row = &sin[step * half_rot..(step + 1) * half_rot];

            for hh in 0..nh {
                let src_base = step * q_stride + hh * hd * 2;
                let dst_base = step * (nh * hd) + hh * hd;
                rms_norm_zero_centered(&q_raw[src_base..src_base + hd], q_norm_w, eps, &mut tmp);
                for j in 0..half_rot {
                    let x1 = tmp[j];
                    let x2 = tmp[j + half_rot];
                    q_out[dst_base + j] = x1 * c_row[j] - x2 * s_row[j];
                    q_out[dst_base + j + half_rot] = x2 * c_row[j] + x1 * s_row[j];
                }
                q_out[dst_base + self.rot_dim..dst_base + hd].copy_from_slice(&tmp[self.rot_dim..hd]);
                gate_out[dst_base..dst_base + hd]
                    .copy_from_slice(&q_raw[src_base + hd..src_base + hd * 2]);
            }

            for kvh in 0..nkv {
                let src_base = step * kv_stride + kvh * hd;
                let dst_base = step * kv_stride + kvh * hd;
                rms_norm_zero_centered(&k_raw[src_base..src_base + hd], k_norm_w, eps, &mut tmp);
                for j in 0..half_rot {
                    let x1 = tmp[j];
                    let x2 = tmp[j + half_rot];
                    k_out[dst_base + j] = x1 * c_row[j] - x2 * s_row[j];
                    k_out[dst_base + j + half_rot] = x2 * c_row[j] + x1 * s_row[j];
                }
                k_out[dst_base + self.rot_dim..dst_base + hd].copy_from_slice(&tmp[self.rot_dim..hd]);
            }
        }
    }

    fn run_full_attn(
        &self,
        w: &FullAttnWeights,
        x: &[f32],
        t: usize,
        cos: &[f32],
        sin: &[f32],
        k_cache: &mut Vec<f32>,
        v_cache: &mut Vec<f32>,
        pos0: usize,
        write_cache: bool,
        out: &mut [f32],
    ) {
        let nh = self.cfg.num_attention_heads;
        let nkv = self.cfg.num_key_value_heads;
        let hd = self.cfg.head_dim;
        let q_dim = nh * hd;
        let kv_dim = nkv * hd;
        let rep = nh / nkv;
        let scale = (hd as f64).powf(-0.5);

        let mut q_raw = vec![0.0f32; t * q_dim * 2];
        let mut k_raw = vec![0.0f32; t * kv_dim];
        let mut v_new = vec![0.0f32; t * kv_dim];
        w.q_proj.matmul(&self.st, t, x, &mut q_raw, self.n_threads);
        w.k_proj.matmul(&self.st, t, x, &mut k_raw, self.n_threads);
        w.v_proj.matmul(&self.st, t, x, &mut v_new, self.n_threads);

        let mut q = vec![0.0f32; t * q_dim];
        let mut k_new = vec![0.0f32; t * kv_dim];
        let mut gate = vec![0.0f32; t * q_dim];
        self.apply_qk_norm_and_rope(
            &q_raw,
            &k_raw,
            t,
            cos,
            sin,
            &w.q_norm_w,
            &w.k_norm_w,
            &mut q,
            &mut k_new,
            &mut gate,
        );

        let (k_all, v_all, total_k): (&[f32], &[f32], usize) = if write_cache {
            k_cache.extend_from_slice(&k_new);
            v_cache.extend_from_slice(&v_new);
            (k_cache.as_slice(), v_cache.as_slice(), pos0 + t)
        } else {
            (k_new.as_slice(), v_new.as_slice(), t)
        };

        let mut attn = vec![0.0f32; t * q_dim];
        let mut scores = vec![0.0f64; total_k];
        for step in 0..t {
            let max_k = if write_cache { pos0 + step } else { step };
            let n_k = max_k + 1;
            for hh in 0..nh {
                let kvh = hh / rep;
                let q_sl = &q[step * q_dim + hh * hd..step * q_dim + (hh + 1) * hd];
                let mut mx = f64::NEG_INFINITY;
                for kt in 0..n_k {
                    let k_sl = &k_all[kt * kv_dim + kvh * hd..kt * kv_dim + (kvh + 1) * hd];
                    let mut dot = 0.0f64;
                    for d in 0..hd {
                        dot += (q_sl[d] as f64) * (k_sl[d] as f64);
                    }
                    let sc = dot * scale;
                    scores[kt] = sc;
                    if sc > mx {
                        mx = sc;
                    }
                }
                let mut sum_e = 0.0f64;
                for kt in 0..n_k {
                    let e = (scores[kt] - mx).exp();
                    scores[kt] = e;
                    sum_e += e;
                }
                let inv = 1.0 / sum_e.max(1e-12);
                let o_sl = &mut attn[step * q_dim + hh * hd..step * q_dim + (hh + 1) * hd];
                for d in 0..hd {
                    let mut acc = 0.0f64;
                    for kt in 0..n_k {
                        acc += scores[kt] * (v_all[kt * kv_dim + kvh * hd + d] as f64);
                    }
                    let g_val = sigmoid(gate[step * q_dim + hh * hd + d]) as f64;
                    o_sl[d] = (acc * inv * g_val) as f32;
                }
            }
        }

        w.o_proj.matmul(&self.st, t, &attn, out, self.n_threads);
    }

    fn run_full_attn_readonly(
        &self,
        w: &FullAttnWeights,
        x: &[f32],
        t: usize,
        cos: &[f32],
        sin: &[f32],
        k_prefix: &[f32],
        v_prefix: &[f32],
        prefix_len: usize,
        out: &mut [f32],
    ) {
        let nh = self.cfg.num_attention_heads;
        let nkv = self.cfg.num_key_value_heads;
        let hd = self.cfg.head_dim;
        let q_dim = nh * hd;
        let kv_dim = nkv * hd;
        let rep = nh / nkv;
        let scale = (hd as f64).powf(-0.5);

        let mut q_raw = vec![0.0f32; t * q_dim * 2];
        let mut k_raw = vec![0.0f32; t * kv_dim];
        let mut v_new = vec![0.0f32; t * kv_dim];
        w.q_proj.matmul(&self.st, t, x, &mut q_raw, self.n_threads);
        w.k_proj.matmul(&self.st, t, x, &mut k_raw, self.n_threads);
        w.v_proj.matmul(&self.st, t, x, &mut v_new, self.n_threads);

        let mut q = vec![0.0f32; t * q_dim];
        let mut k_new = vec![0.0f32; t * kv_dim];
        let mut gate = vec![0.0f32; t * q_dim];
        self.apply_qk_norm_and_rope(
            &q_raw,
            &k_raw,
            t,
            cos,
            sin,
            &w.q_norm_w,
            &w.k_norm_w,
            &mut q,
            &mut k_new,
            &mut gate,
        );

        let total_k = prefix_len + t;
        let mut attn = vec![0.0f32; t * q_dim];
        let mut scores = vec![0.0f64; total_k];
        for step in 0..t {
            let n_k = prefix_len + step + 1;
            for hh in 0..nh {
                let kvh = hh / rep;
                let q_sl = &q[step * q_dim + hh * hd..step * q_dim + (hh + 1) * hd];
                let mut mx = f64::NEG_INFINITY;
                for kt in 0..n_k {
                    let k_sl = if kt < prefix_len {
                        &k_prefix[kt * kv_dim + kvh * hd..kt * kv_dim + (kvh + 1) * hd]
                    } else {
                        let lt = kt - prefix_len;
                        &k_new[lt * kv_dim + kvh * hd..lt * kv_dim + (kvh + 1) * hd]
                    };
                    let mut dot = 0.0f64;
                    for d in 0..hd {
                        dot += (q_sl[d] as f64) * (k_sl[d] as f64);
                    }
                    let sc = dot * scale;
                    scores[kt] = sc;
                    if sc > mx {
                        mx = sc;
                    }
                }
                let mut sum_e = 0.0f64;
                for kt in 0..n_k {
                    let e = (scores[kt] - mx).exp();
                    scores[kt] = e;
                    sum_e += e;
                }
                let inv = 1.0 / sum_e.max(1e-12);
                let o_sl = &mut attn[step * q_dim + hh * hd..step * q_dim + (hh + 1) * hd];
                for d in 0..hd {
                    let mut acc = 0.0f64;
                    for kt in 0..n_k {
                        let vv = if kt < prefix_len {
                            v_prefix[kt * kv_dim + kvh * hd + d]
                        } else {
                            v_new[(kt - prefix_len) * kv_dim + kvh * hd + d]
                        };
                        acc += scores[kt] * (vv as f64);
                    }
                    let g_val = sigmoid(gate[step * q_dim + hh * hd + d]) as f64;
                    o_sl[d] = (acc * inv * g_val) as f32;
                }
            }
        }

        w.o_proj.matmul(&self.st, t, &attn, out, self.n_threads);
    }
}
