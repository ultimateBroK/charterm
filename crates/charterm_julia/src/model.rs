//! Pure-Rust ModernBERT (22 layers, RoPE + full/sliding attention + GeGLU)
//! + JuliaDecisionModel (type_emb + 2-layer TransformerEncoder + scorer) inference engine.

use std::path::Path;

use crate::blas::{sgemm_nt, sgemm_nn};
use crate::safetensors::{SafeTensorView, SafeTensorsFile};
use crate::tokenizer::BpeTokenizer;

const HIDDEN: usize = 384;
const NUM_HEADS: usize = 6;
const HEAD_DIM: usize = 64;
const INTERMEDIATE: usize = 1152;
const HEAD_FFN: usize = 1536;
const NUM_ENC_LAYERS: usize = 22;
const SLIDING_HALF_WINDOW: usize = 64; // local_attention=128 -> config.sliding_window=64 -> |q-k| <= 64
const NORM_EPS: f64 = 1e-5;
const ROPE_THETA: f64 = 160_000.0;

struct ModernBertLayerWeights {
    attn_norm: Option<Vec<f32>>, // None for layer 0
    wqkv: Vec<f32>,              // [1152, 384]
    wo: Vec<f32>,                // [384, 384]
    mlp_norm: Vec<f32>,          // [384]
    wi: Vec<f32>,                // [2304, 384]
    mlp_wo: Vec<f32>,            // [384, 1152]
    is_sliding: bool,
}

struct HeadEncoderLayerWeights {
    norm1_w: Vec<f32>,
    norm1_b: Vec<f32>,
    in_proj_w: Vec<f32>, // [1152, 384]
    in_proj_b: Vec<f32>, // [1152]
    out_proj_w: Vec<f32>, // [384, 384]
    out_proj_b: Vec<f32>, // [384]
    norm2_w: Vec<f32>,
    norm2_b: Vec<f32>,
    linear1_w: Vec<f32>, // [1536, 384]
    linear1_b: Vec<f32>, // [1536]
    linear2_w: Vec<f32>, // [384, 1536]
    linear2_b: Vec<f32>, // [384]
}

pub struct JuliaModel {
    st: SafeTensorsFile,
    tok_emb_view: SafeTensorView,
    emb_norm_w: Vec<f32>,
    layers: Vec<ModernBertLayerWeights>,
    final_norm_w: Vec<f32>,
    type_emb: Vec<f32>, // [3, 384]
    head_layers: Vec<HeadEncoderLayerWeights>,
    scorer0_w: Vec<f32>, // LayerNorm weight [384]
    scorer0_b: Vec<f32>, // LayerNorm bias [384]
    scorer1_w: Vec<f32>, // [384, 384]
    scorer1_b: Vec<f32>, // [384]
    scorer3_w: Vec<f32>, // [1, 384]
    scorer3_b: Vec<f32>, // [1]
    inv_freq: Vec<f64>,  // [32]
}

impl JuliaModel {
    pub fn load(model_dir: &Path) -> Result<Self, String> {
        let weights_path = model_dir.join("model.safetensors");
        let st = SafeTensorsFile::open(&weights_path)?;

        let tok_view_ref = st.view("encoder.embeddings.tok_embeddings.weight")?;
        let tok_emb_view = SafeTensorView {
            shape: tok_view_ref.shape.clone(),
            byte_start: tok_view_ref.byte_start,
            byte_end: tok_view_ref.byte_end,
        };

        let (emb_norm_w, _) = st.load_f32_vec("encoder.embeddings.norm.weight")?;
        let mut layers = Vec::with_capacity(NUM_ENC_LAYERS);
        for i in 0..NUM_ENC_LAYERS {
            let attn_norm = if i == 0 {
                None
            } else {
                Some(st.load_f32_vec(&format!("encoder.layers.{i}.attn_norm.weight"))?.0)
            };
            let (wqkv, _) = st.load_f32_vec(&format!("encoder.layers.{i}.attn.Wqkv.weight"))?;
            let (wo, _) = st.load_f32_vec(&format!("encoder.layers.{i}.attn.Wo.weight"))?;
            let (mlp_norm, _) = st.load_f32_vec(&format!("encoder.layers.{i}.mlp_norm.weight"))?;
            let (wi, _) = st.load_f32_vec(&format!("encoder.layers.{i}.mlp.Wi.weight"))?;
            let (mlp_wo, _) = st.load_f32_vec(&format!("encoder.layers.{i}.mlp.Wo.weight"))?;
            layers.push(ModernBertLayerWeights {
                attn_norm,
                wqkv,
                wo,
                mlp_norm,
                wi,
                mlp_wo,
                is_sliding: (i % 3) != 0,
            });
        }

        let (final_norm_w, _) = st.load_f32_vec("encoder.final_norm.weight")?;
        let (type_emb, _) = st.load_f32_vec("type_emb.weight")?;

        let mut head_layers = Vec::with_capacity(2);
        for i in 0..2 {
            let prefix = format!("head.layers.{i}");
            head_layers.push(HeadEncoderLayerWeights {
                norm1_w: st.load_f32_vec(&format!("{prefix}.norm1.weight"))?.0,
                norm1_b: st.load_f32_vec(&format!("{prefix}.norm1.bias"))?.0,
                in_proj_w: st.load_f32_vec(&format!("{prefix}.self_attn.in_proj_weight"))?.0,
                in_proj_b: st.load_f32_vec(&format!("{prefix}.self_attn.in_proj_bias"))?.0,
                out_proj_w: st.load_f32_vec(&format!("{prefix}.self_attn.out_proj.weight"))?.0,
                out_proj_b: st.load_f32_vec(&format!("{prefix}.self_attn.out_proj.bias"))?.0,
                norm2_w: st.load_f32_vec(&format!("{prefix}.norm2.weight"))?.0,
                norm2_b: st.load_f32_vec(&format!("{prefix}.norm2.bias"))?.0,
                linear1_w: st.load_f32_vec(&format!("{prefix}.linear1.weight"))?.0,
                linear1_b: st.load_f32_vec(&format!("{prefix}.linear1.bias"))?.0,
                linear2_w: st.load_f32_vec(&format!("{prefix}.linear2.weight"))?.0,
                linear2_b: st.load_f32_vec(&format!("{prefix}.linear2.bias"))?.0,
            });
        }

        let (scorer0_w, _) = st.load_f32_vec("scorer.0.weight")?;
        let (scorer0_b, _) = st.load_f32_vec("scorer.0.bias")?;
        let (scorer1_w, _) = st.load_f32_vec("scorer.1.weight")?;
        let (scorer1_b, _) = st.load_f32_vec("scorer.1.bias")?;
        let (scorer3_w, _) = st.load_f32_vec("scorer.3.weight")?;
        let (scorer3_b, _) = st.load_f32_vec("scorer.3.bias")?;

        let inv_freq = (0..(HEAD_DIM / 2))
            .map(|j| 1.0_f64 / ROPE_THETA.powf((2 * j) as f64 / HEAD_DIM as f64))
            .collect();

        Ok(Self {
            st,
            tok_emb_view,
            emb_norm_w,
            layers,
            final_norm_w,
            type_emb,
            head_layers,
            scorer0_w,
            scorer0_b,
            scorer1_w,
            scorer1_b,
            scorer3_w,
            scorer3_b,
            inv_freq,
        })
    }

    pub fn forward_row(
        &self,
        ids: &[u32],
        markers: &[usize],
        qtype: usize,
    ) -> Result<Vec<f32>, String> {
        let seq_len = ids.len();
        if seq_len == 0 {
            return Err("Empty token sequence".to_string());
        }
        // PyTorch Collator pads sequence to multiple of 8 using pad_token_id=0 with attention_mask=0 on pads
        let padded_len = ((seq_len + 7) / 8) * 8;
        let real_len = seq_len;

        // 1. Embedding lookup + LayerNorm (no bias)
        let mut hidden = vec![0.0f32; padded_len * HIDDEN];
        for t in 0..real_len {
            let tid = ids[t] as usize;
            let row_slice = &mut hidden[t * HIDDEN..(t + 1) * HIDDEN];
            self.st.read_row_f32(&self.tok_emb_view, tid, HIDDEN, row_slice)?;
            layer_norm_inplace(row_slice, &self.emb_norm_w, None);
        }
        if std::env::var_os("CHARTERM_JULIA_DEBUG").is_some() {
            eprintln!("DEBUG len={real_len} markers={markers:?} emb={:?} cblas={}", &hidden[..5], crate::blas::has_cblas());
        }
        // Notice padded positions also run through embeddings.norm in PyTorch Collator (pad_id=0),
        // though attention_mask=0 ignores their keys everywhere and we only gather real markers.

        // Reusable scratch buffers (zero per-layer allocations)
        let mut norm_buf = vec![0.0f32; padded_len * HIDDEN];
        let mut qkv_buf = vec![0.0f32; padded_len * (3 * HIDDEN)];
        let mut attn_ctx = vec![0.0f32; padded_len * HIDDEN];
        let mut proj_buf = vec![0.0f32; padded_len * HIDDEN];
        let mut wi_buf = vec![0.0f32; padded_len * (2 * INTERMEDIATE)];
        let mut mlp_act = vec![0.0f32; padded_len * INTERMEDIATE];
        let mut head_q = vec![0.0f32; padded_len * HEAD_DIM];
        let mut head_k = vec![0.0f32; padded_len * HEAD_DIM];
        let mut head_v = vec![0.0f32; padded_len * HEAD_DIM];
        let mut head_scores = vec![0.0f32; padded_len * padded_len];
        let mut head_out = vec![0.0f32; padded_len * HEAD_DIM];
        let mut head_ff = vec![0.0f32; padded_len * HEAD_FFN];

        // Precompute RoPE cos/sin for 0..padded_len
        let half_dim = HEAD_DIM / 2;
        let mut cos_tab = vec![0.0f32; padded_len * half_dim];
        let mut sin_tab = vec![0.0f32; padded_len * half_dim];
        for t in 0..padded_len {
            let tf = t as f64;
            for j in 0..half_dim {
                let ang = tf * self.inv_freq[j];
                cos_tab[t * half_dim + j] = ang.cos() as f32;
                sin_tab[t * half_dim + j] = ang.sin() as f32;
            }
        }

        // 2. 22 ModernBERT encoder layers
        // Attention keys only matter for 0..real_len because attention_mask is 0 on real_len..padded_len!
        // Wait: in ModernBERT, pad queries also exist, so let's evaluate real_len rows (pad positions are masked out and never gathered!).
        let eval_len = real_len;
        for (l_idx, layer) in self.layers.iter().enumerate() {
            let attn_in: &[f32] = if let Some(ref w) = layer.attn_norm {
                for t in 0..eval_len {
                    let src = &hidden[t * HIDDEN..(t + 1) * HIDDEN];
                    let dst = &mut norm_buf[t * HIDDEN..(t + 1) * HIDDEN];
                    dst.copy_from_slice(src);
                    layer_norm_inplace(dst, w, None);
                }
                &norm_buf[..eval_len * HIDDEN]
            } else {
                &hidden[..eval_len * HIDDEN]
            };

            // QKV = attn_in * Wqkv^T  ([eval_len, 384] x [1152, 384]^T -> [eval_len, 1152])
            sgemm_nt(
                eval_len,
                3 * HIDDEN,
                HIDDEN,
                attn_in,
                &layer.wqkv,
                &mut qkv_buf[..eval_len * 3 * HIDDEN],
            );

            // Multi-head attention with RoPE
            let scale = 1.0f32 / (HEAD_DIM as f32).sqrt();
            for h in 0..NUM_HEADS {
                let h_off = h * HEAD_DIM;
                for t in 0..eval_len {
                    let row = &qkv_buf[t * 3 * HIDDEN..(t + 1) * 3 * HIDDEN];
                    let q_src = &row[h_off..h_off + HEAD_DIM];
                    let k_src = &row[HIDDEN + h_off..HIDDEN + h_off + HEAD_DIM];
                    let v_src = &row[2 * HIDDEN + h_off..2 * HIDDEN + h_off + HEAD_DIM];
                    let c_row = &cos_tab[t * half_dim..(t + 1) * half_dim];
                    let s_row = &sin_tab[t * half_dim..(t + 1) * half_dim];

                    let q_dst = &mut head_q[t * HEAD_DIM..(t + 1) * HEAD_DIM];
                    let k_dst = &mut head_k[t * HEAD_DIM..(t + 1) * HEAD_DIM];
                    let v_dst = &mut head_v[t * HEAD_DIM..(t + 1) * HEAD_DIM];
                    v_dst.copy_from_slice(v_src);

                    for j in 0..half_dim {
                        let c = c_row[j];
                        let s = s_row[j];
                        let q0 = q_src[j];
                        let q1 = q_src[j + half_dim];
                        q_dst[j] = q0 * c - q1 * s;
                        q_dst[j + half_dim] = q1 * c + q0 * s;

                        let k0 = k_src[j];
                        let k1 = k_src[j + half_dim];
                        k_dst[j] = k0 * c - k1 * s;
                        k_dst[j + half_dim] = k1 * c + k0 * s;
                    }
                }

                // S = Q_h * K_h^T  ([eval_len, 64] x [eval_len, 64]^T -> [eval_len, eval_len])
                sgemm_nt(
                    eval_len,
                    eval_len,
                    HEAD_DIM,
                    &head_q[..eval_len * HEAD_DIM],
                    &head_k[..eval_len * HEAD_DIM],
                    &mut head_scores[..eval_len * eval_len],
                );

                // Scale + Sliding Window mask + Softmax row-by-row
                for q_t in 0..eval_len {
                    let row = &mut head_scores[q_t * eval_len..(q_t + 1) * eval_len];
                    let mut max_v = f32::NEG_INFINITY;
                    let (k_lo, k_hi) = if layer.is_sliding {
                        (
                            q_t.saturating_sub(SLIDING_HALF_WINDOW),
                            (q_t + SLIDING_HALF_WINDOW + 1).min(eval_len),
                        )
                    } else {
                        (0, eval_len)
                    };
                    for k_t in 0..k_lo {
                        row[k_t] = 0.0;
                    }
                    for k_t in k_hi..eval_len {
                        row[k_t] = 0.0;
                    }
                    for k_t in k_lo..k_hi {
                        let v = row[k_t] * scale;
                        row[k_t] = v;
                        if v > max_v {
                            max_v = v;
                        }
                    }
                    let mut sum_exp = 0.0f64;
                    for k_t in k_lo..k_hi {
                        let e = ((row[k_t] - max_v) as f64).exp();
                        row[k_t] = e as f32;
                        sum_exp += e;
                    }
                    let inv_sum = if sum_exp > 0.0 { (1.0 / sum_exp) as f32 } else { 0.0 };
                    for k_t in k_lo..k_hi {
                        row[k_t] *= inv_sum;
                    }
                }

                // C_h = S * V_h  ([eval_len, eval_len] x [eval_len, 64] -> [eval_len, 64])
                sgemm_nn(
                    eval_len,
                    HEAD_DIM,
                    eval_len,
                    &head_scores[..eval_len * eval_len],
                    &head_v[..eval_len * HEAD_DIM],
                    &mut head_out[..eval_len * HEAD_DIM],
                );

                for t in 0..eval_len {
                    attn_ctx[t * HIDDEN + h_off..t * HIDDEN + h_off + HEAD_DIM]
                        .copy_from_slice(&head_out[t * HEAD_DIM..(t + 1) * HEAD_DIM]);
                }
            }

            // Wo + residual
            sgemm_nt(
                eval_len,
                HIDDEN,
                HIDDEN,
                &attn_ctx[..eval_len * HIDDEN],
                &layer.wo,
                &mut proj_buf[..eval_len * HIDDEN],
            );
            for i in 0..(eval_len * HIDDEN) {
                hidden[i] += proj_buf[i];
            }

            // MLP: norm -> Wi -> GeGLU -> Wo + residual
            for t in 0..eval_len {
                let src = &hidden[t * HIDDEN..(t + 1) * HIDDEN];
                let dst = &mut norm_buf[t * HIDDEN..(t + 1) * HIDDEN];
                dst.copy_from_slice(src);
                layer_norm_inplace(dst, &layer.mlp_norm, None);
            }
            sgemm_nt(
                eval_len,
                2 * INTERMEDIATE,
                HIDDEN,
                &norm_buf[..eval_len * HIDDEN],
                &layer.wi,
                &mut wi_buf[..eval_len * 2 * INTERMEDIATE],
            );
            for t in 0..eval_len {
                let row = &wi_buf[t * 2 * INTERMEDIATE..(t + 1) * 2 * INTERMEDIATE];
                let inp = &row[0..INTERMEDIATE];
                let gate = &row[INTERMEDIATE..2 * INTERMEDIATE];
                let dst = &mut mlp_act[t * INTERMEDIATE..(t + 1) * INTERMEDIATE];
                for d in 0..INTERMEDIATE {
                    dst[d] = gelu_erf(inp[d]) * gate[d];
                }
            }
            sgemm_nt(
                eval_len,
                HIDDEN,
                INTERMEDIATE,
                &mlp_act[..eval_len * INTERMEDIATE],
                &layer.mlp_wo,
                &mut proj_buf[..eval_len * HIDDEN],
            );
            for i in 0..(eval_len * HIDDEN) {
                hidden[i] += proj_buf[i];
            }
            if l_idx == 0 && std::env::var_os("CHARTERM_JULIA_DEBUG").is_some() {
                eprintln!("DEBUG l0={:?}", &hidden[..5]);
            }
        }

        // 3. encoder.final_norm + type_emb[qtype]
        let type_vec = &self.type_emb[qtype * HIDDEN..(qtype + 1) * HIDDEN];
        for t in 0..eval_len {
            let row = &mut hidden[t * HIDDEN..(t + 1) * HIDDEN];
            layer_norm_inplace(row, &self.final_norm_w, None);
        }
        if std::env::var_os("CHARTERM_JULIA_DEBUG").is_some() {
            eprintln!("DEBUG enc={:?}", &hidden[..5]);
        }
        for t in 0..eval_len {
            let row = &mut hidden[t * HIDDEN..(t + 1) * HIDDEN];
            for d in 0..HIDDEN {
                row[d] += type_vec[d];
            }
        }

        // 4. 2-layer nn.TransformerEncoder (norm_first = true, ReLU FFN, no RoPE)
        for h_layer in &self.head_layers {
            for t in 0..eval_len {
                let dst = &mut norm_buf[t * HIDDEN..(t + 1) * HIDDEN];
                dst.copy_from_slice(&hidden[t * HIDDEN..(t + 1) * HIDDEN]);
                layer_norm_inplace(dst, &h_layer.norm1_w, Some(&h_layer.norm1_b));
            }
            sgemm_nt(
                eval_len,
                3 * HIDDEN,
                HIDDEN,
                &norm_buf[..eval_len * HIDDEN],
                &h_layer.in_proj_w,
                &mut qkv_buf[..eval_len * 3 * HIDDEN],
            );
            for t in 0..eval_len {
                let row = &mut qkv_buf[t * 3 * HIDDEN..(t + 1) * 3 * HIDDEN];
                for j in 0..(3 * HIDDEN) {
                    row[j] += h_layer.in_proj_b[j];
                }
            }

            let scale = 1.0f32 / (HEAD_DIM as f32).sqrt();
            for h in 0..NUM_HEADS {
                let h_off = h * HEAD_DIM;
                for t in 0..eval_len {
                    let row = &qkv_buf[t * 3 * HIDDEN..(t + 1) * 3 * HIDDEN];
                    head_q[t * HEAD_DIM..(t + 1) * HEAD_DIM].copy_from_slice(&row[h_off..h_off + HEAD_DIM]);
                    head_k[t * HEAD_DIM..(t + 1) * HEAD_DIM].copy_from_slice(&row[HIDDEN + h_off..HIDDEN + h_off + HEAD_DIM]);
                    head_v[t * HEAD_DIM..(t + 1) * HEAD_DIM].copy_from_slice(&row[2 * HIDDEN + h_off..2 * HIDDEN + h_off + HEAD_DIM]);
                }
                sgemm_nt(
                    eval_len,
                    eval_len,
                    HEAD_DIM,
                    &head_q[..eval_len * HEAD_DIM],
                    &head_k[..eval_len * HEAD_DIM],
                    &mut head_scores[..eval_len * eval_len],
                );
                for q_t in 0..eval_len {
                    let row = &mut head_scores[q_t * eval_len..(q_t + 1) * eval_len];
                    let mut max_v = f32::NEG_INFINITY;
                    for v in row.iter_mut() {
                        *v *= scale;
                        if *v > max_v {
                            max_v = *v;
                        }
                    }
                    let mut sum_e = 0.0f64;
                    for v in row.iter_mut() {
                        let e = ((*v - max_v) as f64).exp();
                        *v = e as f32;
                        sum_e += e;
                    }
                    let inv = (1.0 / sum_e) as f32;
                    for v in row.iter_mut() {
                        *v *= inv;
                    }
                }
                sgemm_nn(
                    eval_len,
                    HEAD_DIM,
                    eval_len,
                    &head_scores[..eval_len * eval_len],
                    &head_v[..eval_len * HEAD_DIM],
                    &mut head_out[..eval_len * HEAD_DIM],
                );
                for t in 0..eval_len {
                    attn_ctx[t * HIDDEN + h_off..t * HIDDEN + h_off + HEAD_DIM]
                        .copy_from_slice(&head_out[t * HEAD_DIM..(t + 1) * HEAD_DIM]);
                }
            }

            sgemm_nt(
                eval_len,
                HIDDEN,
                HIDDEN,
                &attn_ctx[..eval_len * HIDDEN],
                &h_layer.out_proj_w,
                &mut proj_buf[..eval_len * HIDDEN],
            );
            for t in 0..eval_len {
                for d in 0..HIDDEN {
                    hidden[t * HIDDEN + d] += proj_buf[t * HIDDEN + d] + h_layer.out_proj_b[d];
                }
            }

            // Norm2 -> linear1 -> ReLU -> linear2 + residual
            for t in 0..eval_len {
                let dst = &mut norm_buf[t * HIDDEN..(t + 1) * HIDDEN];
                dst.copy_from_slice(&hidden[t * HIDDEN..(t + 1) * HIDDEN]);
                layer_norm_inplace(dst, &h_layer.norm2_w, Some(&h_layer.norm2_b));
            }
            sgemm_nt(
                eval_len,
                HEAD_FFN,
                HIDDEN,
                &norm_buf[..eval_len * HIDDEN],
                &h_layer.linear1_w,
                &mut head_ff[..eval_len * HEAD_FFN],
            );
            for t in 0..eval_len {
                let row = &mut head_ff[t * HEAD_FFN..(t + 1) * HEAD_FFN];
                for j in 0..HEAD_FFN {
                    let v = row[j] + h_layer.linear1_b[j];
                    row[j] = if v > 0.0 { v } else { 0.0 };
                }
            }
            sgemm_nt(
                eval_len,
                HIDDEN,
                HEAD_FFN,
                &head_ff[..eval_len * HEAD_FFN],
                &h_layer.linear2_w,
                &mut proj_buf[..eval_len * HIDDEN],
            );
            for t in 0..eval_len {
                for d in 0..HIDDEN {
                    hidden[t * HIDDEN + d] += proj_buf[t * HIDDEN + d] + h_layer.linear2_b[d];
                }
            }
        }

        // 5. Gather marker positions -> scorer (LayerNorm -> Linear -> GELU -> Linear)
        let k = markers.len();
        let mut mark_buf = vec![0.0f32; k * HIDDEN];
        for (i, &pos) in markers.iter().enumerate() {
            if pos >= eval_len {
                return Err(format!("Marker position {pos} out of sequence range {eval_len}"));
            }
            let dst = &mut mark_buf[i * HIDDEN..(i + 1) * HIDDEN];
            dst.copy_from_slice(&hidden[pos * HIDDEN..(pos + 1) * HIDDEN]);
            layer_norm_inplace(dst, &self.scorer0_w, Some(&self.scorer0_b));
        }
        let mut s1 = vec![0.0f32; k * HIDDEN];
        sgemm_nt(k, HIDDEN, HIDDEN, &mark_buf, &self.scorer1_w, &mut s1);
        for i in 0..k {
            for d in 0..HIDDEN {
                s1[i * HIDDEN + d] = gelu_erf(s1[i * HIDDEN + d] + self.scorer1_b[d]);
            }
        }
        let mut logits = vec![0.0f32; k];
        for i in 0..k {
            let mut sum = self.scorer3_b[0];
            let row = &s1[i * HIDDEN..(i + 1) * HIDDEN];
            for d in 0..HIDDEN {
                sum += row[d] * self.scorer3_w[d];
            }
            logits[i] = sum;
        }
        if std::env::var_os("CHARTERM_JULIA_DEBUG").is_some() {
            eprintln!("DEBUG logits={logits:?}");
        }
        Ok(logits)
    }
}

#[inline]
fn layer_norm_inplace(vec: &mut [f32], weight: &[f32], bias: Option<&[f32]>) {
    let n = vec.len();
    let mut sum = 0.0f64;
    for &x in vec.iter() {
        sum += x as f64;
    }
    let mean = sum / n as f64;
    let mut sq = 0.0f64;
    for &x in vec.iter() {
        let d = x as f64 - mean;
        sq += d * d;
    }
    let inv_std = 1.0 / (sq / n as f64 + NORM_EPS).sqrt();
    match bias {
        Some(b) => {
            for i in 0..n {
                let norm = ((vec[i] as f64 - mean) * inv_std) as f32;
                vec[i] = norm * weight[i] + b[i];
            }
        }
        None => {
            for i in 0..n {
                let norm = ((vec[i] as f64 - mean) * inv_std) as f32;
                vec[i] = norm * weight[i];
            }
        }
    }
}

/// Exact Gaussian Error Function `erf(x)` (Abramowitz & Stegun 7.1.26, max err <= 1.5e-7)
/// for PyTorch `nn.GELU()` (`approximate='none'`).
#[inline]
fn erf_approx(x: f32) -> f32 {
    let sign = if x < 0.0 { -1.0f64 } else { 1.0f64 };
    let ax = (x as f64).abs();
    let t = 1.0 / (1.0 + 0.3275911 * ax);
    let poly = (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t
        + 0.254829592)
        * t;
    let y = 1.0 - poly * (-ax * ax).exp();
    (sign * y) as f32
}

#[inline]
fn gelu_erf(x: f32) -> f32 {
    const INV_SQRT2: f32 = std::f32::consts::FRAC_1_SQRT_2;
    0.5 * x * (1.0 + erf_approx(x * INV_SQRT2))
}

/// Sequences a single typed question identically to `julia/data.py:sequence(...)`.
pub fn encode_sequence(
    tok: &BpeTokenizer,
    state_json: &str,
    question: &str,
    qtype_str: &str,
    options: &[String],
    max_length: usize,
    head_length: usize,
) -> Result<(Vec<u32>, Vec<usize>, usize), String> {
    let qtype = match qtype_str {
        "choice" => 0usize,
        "score" => 1usize,
        "noul" => 2usize,
        _ => return Err(format!("Unsupported question type: {qtype_str}")),
    };
    let head = tok.encode_no_special(&format!("{qtype_str} question: {}", tok.clean_mask(question)));
    let option_ids: Vec<Vec<u32>> = options
        .iter()
        .map(|opt| tok.encode_no_special(&format!(" {}", tok.clean_mask(opt))))
        .collect();

    let mut opt_chunks: Vec<Vec<u32>> = option_ids
        .iter()
        .map(|ids| {
            let mut v = Vec::with_capacity(1 + ids.len().min(48));
            v.push(tok.mask_id);
            v.extend_from_slice(&ids[..ids.len().min(48)]);
            v
        })
        .collect();

    let mut opt_total: usize = opt_chunks.iter().map(|v| v.len()).sum();
    let mut budget = head_length as isize - opt_total as isize;
    if budget < 16 {
        let per_option = ((head_length.saturating_sub(16)) / options.len().max(1)).max(4);
        for chunk in &mut opt_chunks {
            chunk.truncate(per_option);
        }
        opt_total = opt_chunks.iter().map(|v| v.len()).sum();
        budget = head_length as isize - opt_total as isize;
    }

    let head_keep = (budget.max(8) as usize).min(head.len());
    let mut ids = Vec::with_capacity(512);
    ids.push(tok.cls_id);
    ids.extend_from_slice(&head[..head_keep]);
    ids.push(tok.sep_id);

    let mut markers = Vec::with_capacity(opt_chunks.len());
    for chunk in opt_chunks {
        markers.push(ids.len());
        ids.extend_from_slice(&chunk);
    }
    ids.push(tok.sep_id);

    let state_ids = tok.encode_no_special(&tok.clean_mask(state_json));
    let room = max_length
        .checked_sub(ids.len() + 1)
        .filter(|&r| r >= 1)
        .ok_or("Question/options exceed sequence budget")?;
    let state_keep = state_ids.len().min(room);
    ids.extend_from_slice(&state_ids[..state_keep]);
    ids.push(tok.sep_id);

    Ok((ids, markers, qtype))
}
