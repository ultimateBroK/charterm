//! Weight-only quantized Linear (`int8` per-channel symmetric, `int4` asymmetric group-wise)
//! and Embedding (`hot` int4 g32 + `cold` int2 g32) matching `julia2/quant.py` (`julia2-wq-v1`).
//! Weights stay packed directly in memory (zero fp32 expansion) with AVX2+FMA fused dot products
//! and scoped multi-threading across CPU cores.

use serde::Deserialize;

use crate::safetensors::{f16_to_f32, SafeTensorView, SafeTensorsFile};

#[derive(Debug, Deserialize)]
struct QuantCfg {
    bits: u8,
    #[serde(default)]
    group: usize,
    #[serde(default)]
    compact: bool,
}

pub enum QLinear {
    Int8 {
        out_features: usize,
        in_features: usize,
        q_view: SafeTensorView,
        scale: Vec<f32>, // [out_features]
    },
    Int4 {
        out_features: usize,
        in_features: usize,
        group: usize,
        q_view: SafeTensorView,
        // Pre-decoded fp32 (scale, zero) pairs flattened [out_features, n_groups * 2]
        sz: Vec<f32>,
    },
}

impl QLinear {
    pub fn load(st: &SafeTensorsFile, prefix: &str) -> Result<Self, String> {
        let cfg_str = st.load_string(&format!("{prefix}.qcfg"))?;
        let cfg: QuantCfg = serde_json::from_str(&cfg_str)
            .map_err(|e| format!("Invalid qcfg for '{prefix}': {e}"))?;
        let q_view = st.view(&format!("{prefix}.q"))?.clone();
        if q_view.shape.len() != 2 {
            return Err(format!("Expected 2D q tensor for '{prefix}', got {:?}", q_view.shape));
        }
        let out_features = q_view.shape[0];
        let (scale_f32, _) = st.load_f32_vec(&format!("{prefix}.s"))?;

        match cfg.bits {
            8 => {
                let in_features = q_view.shape[1];
                if scale_f32.len() != out_features {
                    return Err(format!("Int8 scale mismatch for '{prefix}'"));
                }
                Ok(Self::Int8 {
                    out_features,
                    in_features,
                    q_view,
                    scale: scale_f32,
                })
            }
            4 => {
                let in_features = q_view.shape[1] * 2;
                let group = if cfg.group == 0 { 128 } else { cfg.group };
                let n_groups = in_features / group;
                if scale_f32.len() != out_features * n_groups * 2 {
                    return Err(format!("Int4 scale mismatch for '{prefix}'"));
                }
                Ok(Self::Int4 {
                    out_features,
                    in_features,
                    group,
                    q_view,
                    sz: scale_f32,
                })
            }
            other => Err(format!("Unsupported QLinear bits={other} for '{prefix}'")),
        }
    }

    pub fn out_features(&self) -> usize {
        match self {
            Self::Int8 { out_features, .. } | Self::Int4 { out_features, .. } => *out_features,
        }
    }

    pub fn in_features(&self) -> usize {
        match self {
            Self::Int8 { in_features, .. } | Self::Int4 { in_features, .. } => *in_features,
        }
    }

    /// Computes `y = x * W^T` where `x` is `[m, in_features]` and `y` is `[m, out_features]`.
    pub fn matmul(&self, st: &SafeTensorsFile, m: usize, x: &[f32], y: &mut [f32], n_threads: usize) {
        let out_f = self.out_features();
        let in_f = self.in_features();
        debug_assert_eq!(x.len(), m * in_f);
        debug_assert_eq!(y.len(), m * out_f);
        if m == 0 || out_f == 0 {
            return;
        }

        match self {
            Self::Int8 {
                q_view,
                scale,
                ..
            } => {
                let q_bytes = st.raw_bytes(q_view);
                if m == 1 {
                    let xr = x;
                    let use_threads = if out_f >= 1024 && in_f >= 1024 { n_threads } else { 1 };
                    if use_threads <= 1 {
                        gemv_int8_range(0, out_f, in_f, q_bytes, scale, xr, y);
                    } else {
                        let chunk = (out_f + use_threads - 1) / use_threads;
                        std::thread::scope(|sc| {
                            for (tid, out_slice) in y.chunks_mut(chunk).enumerate() {
                                let start = tid * chunk;
                                let end = start + out_slice.len();
                                sc.spawn(move || {
                                    gemv_int8_range(start, end, in_f, q_bytes, scale, xr, out_slice);
                                });
                            }
                        });
                    }
                } else {
                    let use_threads = if m * out_f >= 8192 { n_threads } else { 1 };
                    if use_threads <= 1 {
                        gemm_int8_out_range(0, out_f, m, in_f, q_bytes, scale, x, y);
                    } else {
                        let chunk = (out_f + use_threads - 1) / use_threads;
                        let mut ys: Vec<Vec<f32>> = (0..(out_f + chunk - 1) / chunk)
                            .map(|tid| {
                                let o0 = tid * chunk;
                                let oc = (out_f - o0).min(chunk);
                                vec![0.0f32; m * oc]
                            })
                            .collect();
                        std::thread::scope(|sc| {
                            for (tid, y_part) in ys.iter_mut().enumerate() {
                                let o0 = tid * chunk;
                                let o1 = (o0 + chunk).min(out_f);
                                sc.spawn(move || {
                                    gemm_int8_out_range(o0, o1, m, in_f, q_bytes, scale, x, y_part);
                                });
                            }
                        });
                        for (tid, y_part) in ys.iter().enumerate() {
                            let o0 = tid * chunk;
                            let oc = (out_f - o0).min(chunk);
                            for r in 0..m {
                                y[r * out_f + o0..r * out_f + o0 + oc]
                                    .copy_from_slice(&y_part[r * oc..(r + 1) * oc]);
                            }
                        }
                    }
                }
            }
            Self::Int4 {
                group,
                q_view,
                sz,
                ..
            } => {
                let q_bytes = st.raw_bytes(q_view);
                let g = *group;
                let n_groups = in_f / g;
                let half_in = in_f / 2;
                // Precompute per-group sums of x once: x_gsum[r * n_groups + grp] = sum x[r, grp*g..(grp+1)*g]
                // Because W[o, k] = (q[o, k] - z) * s = q[o, k] * s - z * s,
                // dot(x, W[o]) = sum_grp s * (dot(x_grp, q_grp) - z * x_gsum[grp]).
                let mut x_gsum = vec![0.0f32; m * n_groups];
                for r in 0..m {
                    let xr = &x[r * in_f..(r + 1) * in_f];
                    let gs = &mut x_gsum[r * n_groups..(r + 1) * n_groups];
                    for grp in 0..n_groups {
                        let sl = &xr[grp * g..(grp + 1) * g];
                        let mut s = 0.0f32;
                        for &v in sl {
                            s += v;
                        }
                        gs[grp] = s;
                    }
                }
                if m == 1 {
                    let use_threads = if out_f >= 1024 && in_f >= 1024 { n_threads } else { 1 };
                    if use_threads <= 1 {
                        gemv_int4_range(0, out_f, half_in, g, n_groups, q_bytes, sz, x, &x_gsum, y);
                    } else {
                        let chunk = (out_f + use_threads - 1) / use_threads;
                        let gs_ref = &x_gsum;
                        std::thread::scope(|sc| {
                            for (tid, out_slice) in y.chunks_mut(chunk).enumerate() {
                                let start = tid * chunk;
                                let end = start + out_slice.len();
                                sc.spawn(move || {
                                    gemv_int4_range(start, end, half_in, g, n_groups, q_bytes, sz, x, gs_ref, out_slice);
                                });
                            }
                        });
                    }
                } else {
                    let use_threads = if m * out_f >= 8192 { n_threads } else { 1 };
                    if use_threads <= 1 {
                        gemm_int4_out_range(0, out_f, m, in_f, half_in, g, n_groups, q_bytes, sz, x, &x_gsum, y);
                    } else {
                        let chunk = (out_f + use_threads - 1) / use_threads;
                        let gs_ref = &x_gsum;
                        let mut ys: Vec<Vec<f32>> = (0..(out_f + chunk - 1) / chunk)
                            .map(|tid| {
                                let o0 = tid * chunk;
                                let oc = (out_f - o0).min(chunk);
                                vec![0.0f32; m * oc]
                            })
                            .collect();
                        std::thread::scope(|sc| {
                            for (tid, y_part) in ys.iter_mut().enumerate() {
                                let o0 = tid * chunk;
                                let o1 = (o0 + chunk).min(out_f);
                                sc.spawn(move || {
                                    gemm_int4_out_range(o0, o1, m, in_f, half_in, g, n_groups, q_bytes, sz, x, gs_ref, y_part);
                                });
                            }
                        });
                        for (tid, y_part) in ys.iter().enumerate() {
                            let o0 = tid * chunk;
                            let oc = (out_f - o0).min(chunk);
                            for r in 0..m {
                                y[r * out_f + o0..r * out_f + o0 + oc]
                                    .copy_from_slice(&y_part[r * oc..(r + 1) * oc]);
                            }
                        }
                    }
                }
            }
        }
    }
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_i8_f32(q_ptr: *const i8, x_ptr: *const f32, len: usize) -> f32 {
    use std::arch::x86_64::*;
    let mut acc0 = _mm256_setzero_ps();
    let mut acc1 = _mm256_setzero_ps();
    let mut k = 0usize;
    while k + 16 <= len {
        let q0 = _mm_loadl_epi64(q_ptr.add(k) as *const __m128i);
        let q1 = _mm_loadl_epi64(q_ptr.add(k + 8) as *const __m128i);
        let q0f = _mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q0));
        let q1f = _mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q1));
        acc0 = _mm256_fmadd_ps(q0f, _mm256_loadu_ps(x_ptr.add(k)), acc0);
        acc1 = _mm256_fmadd_ps(q1f, _mm256_loadu_ps(x_ptr.add(k + 8)), acc1);
        k += 16;
    }
    while k + 8 <= len {
        let q0 = _mm_loadl_epi64(q_ptr.add(k) as *const __m128i);
        let q0f = _mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q0));
        acc0 = _mm256_fmadd_ps(q0f, _mm256_loadu_ps(x_ptr.add(k)), acc0);
        k += 8;
    }
    let acc = _mm256_add_ps(acc0, acc1);
    let hi = _mm256_extractf128_ps(acc, 1);
    let lo = _mm256_castps256_ps128(acc);
    let s128 = _mm_add_ps(lo, hi);
    let sh1 = _mm_movehdup_ps(s128);
    let s2 = _mm_add_ps(s128, sh1);
    let sh2 = _mm_movehl_ps(s2, s2);
    let mut sum = _mm_cvtss_f32(_mm_add_ss(s2, sh2));
    while k < len {
        sum += (*q_ptr.add(k) as f32) * *x_ptr.add(k);
        k += 1;
    }
    sum
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_u4_f32_group(q_bytes: *const u8, x_ptr: *const f32, g: usize) -> f32 {
    use std::arch::x86_64::*;
    // Each byte holds [even_lo, odd_hi]: byte = lo | (hi << 4).
    // For 4 bytes (8 values), extract lo and hi nibbles and interleave to match x order.
    let mask_lo = _mm256_set1_epi32(0x0F);
    let mut acc = _mm256_setzero_ps();
    let half_g = g / 2;
    let mut b = 0usize;
    while b + 4 <= half_g {
        // Load 4 bytes = 8 nibbles -> 8 i32 values in order [lo0, hi0, lo1, hi1, lo2, hi2, lo3, hi3]
        let word = (q_bytes.add(b) as *const u32).read_unaligned();
        // Put byte i into lane 2*i (for lo) and lane 2*i+1 (for hi)
        let bytes_dup = _mm256_setr_epi32(
            (word & 0xFF) as i32,
            ((word >> 4) & 0x0F) as i32,
            ((word >> 8) & 0xFF) as i32,
            ((word >> 12) & 0x0F) as i32,
            ((word >> 16) & 0xFF) as i32,
            ((word >> 20) & 0x0F) as i32,
            ((word >> 24) & 0xFF) as i32,
            ((word >> 28) & 0x0F) as i32,
        );
        let qf = _mm256_cvtepi32_ps(_mm256_and_si256(bytes_dup, mask_lo));
        let xv = _mm256_loadu_ps(x_ptr.add(b * 2));
        acc = _mm256_fmadd_ps(qf, xv, acc);
        b += 4;
    }
    let hi = _mm256_extractf128_ps(acc, 1);
    let lo = _mm256_castps256_ps128(acc);
    let s128 = _mm_add_ps(lo, hi);
    let sh1 = _mm_movehdup_ps(s128);
    let s2 = _mm_add_ps(s128, sh1);
    let sh2 = _mm_movehl_ps(s2, s2);
    let mut sum = _mm_cvtss_f32(_mm_add_ss(s2, sh2));
    while b < half_g {
        let byte = *q_bytes.add(b);
        sum += (byte & 0x0F) as f32 * *x_ptr.add(b * 2);
        sum += (byte >> 4) as f32 * *x_ptr.add(b * 2 + 1);
        b += 1;
    }
    sum
}

#[inline]
fn gemv_int8_range(
    o_start: usize,
    o_end: usize,
    in_f: usize,
    q_bytes: &[u8],
    scale: &[f32],
    x: &[f32],
    out: &mut [f32],
) {
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for (idx, o) in (o_start..o_end).enumerate() {
        let row_q = &q_bytes[o * in_f..(o + 1) * in_f];
        let dot = if use_avx2 {
            #[cfg(target_arch = "x86_64")]
            unsafe {
                avx2_dot_i8_f32(row_q.as_ptr() as *const i8, x.as_ptr(), in_f)
            }
            #[cfg(not(target_arch = "x86_64"))]
            0.0
        } else {
            let mut s = 0.0f32;
            for k in 0..in_f {
                s += (row_q[k] as i8 as f32) * x[k];
            }
            s
        };
        out[idx] = dot * scale[o];
    }
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_i8_f32_4r(
    q_ptr: *const i8,
    x0: *const f32,
    x1: *const f32,
    x2: *const f32,
    x3: *const f32,
    len: usize,
) -> (f32, f32, f32, f32) {
    use std::arch::x86_64::*;
    let mut a0 = _mm256_setzero_ps();
    let mut a1 = _mm256_setzero_ps();
    let mut a2 = _mm256_setzero_ps();
    let mut a3 = _mm256_setzero_ps();
    let mut k = 0usize;
    while k + 8 <= len {
        let qv = _mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(_mm_loadl_epi64(q_ptr.add(k) as *const __m128i)));
        a0 = _mm256_fmadd_ps(qv, _mm256_loadu_ps(x0.add(k)), a0);
        a1 = _mm256_fmadd_ps(qv, _mm256_loadu_ps(x1.add(k)), a1);
        a2 = _mm256_fmadd_ps(qv, _mm256_loadu_ps(x2.add(k)), a2);
        a3 = _mm256_fmadd_ps(qv, _mm256_loadu_ps(x3.add(k)), a3);
        k += 8;
    }
    let hsum = |acc: __m256| -> f32 {
        let hi = _mm256_extractf128_ps(acc, 1);
        let lo = _mm256_castps256_ps128(acc);
        let s128 = _mm_add_ps(lo, hi);
        let sh1 = _mm_movehdup_ps(s128);
        let s2 = _mm_add_ps(s128, sh1);
        let sh2 = _mm_movehl_ps(s2, s2);
        _mm_cvtss_f32(_mm_add_ss(s2, sh2))
    };
    let (mut s0, mut s1, mut s2, mut s3) = (hsum(a0), hsum(a1), hsum(a2), hsum(a3));
    while k < len {
        let qf = *q_ptr.add(k) as f32;
        s0 += qf * *x0.add(k);
        s1 += qf * *x1.add(k);
        s2 += qf * *x2.add(k);
        s3 += qf * *x3.add(k);
        k += 1;
    }
    (s0, s1, s2, s3)
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_u4_f32_group_4r(
    q_bytes: *const u8,
    x0: *const f32,
    x1: *const f32,
    x2: *const f32,
    x3: *const f32,
    g: usize,
) -> (f32, f32, f32, f32) {
    use std::arch::x86_64::*;
    let mask_lo = _mm256_set1_epi32(0x0F);
    let mut a0 = _mm256_setzero_ps();
    let mut a1 = _mm256_setzero_ps();
    let mut a2 = _mm256_setzero_ps();
    let mut a3 = _mm256_setzero_ps();
    let half_g = g / 2;
    let mut b = 0usize;
    while b + 8 <= half_g {
        // Load 8 bytes -> 8 u8s in low 64 bits -> unpack to 8 i32s: lo nibbles = even cols, hi nibbles = odd cols.
        let bytes8 = _mm256_cvtepu8_epi32(_mm_loadl_epi64(q_bytes.add(b) as *const __m128i));
        let q_lo = _mm256_cvtepi32_ps(_mm256_and_si256(bytes8, mask_lo));
        let q_hi = _mm256_cvtepi32_ps(_mm256_srli_epi32(bytes8, 4));
        let x_col = b * 2;
        let q_lo_0 = _mm256_castps128_ps256(_mm256_castps256_ps128(q_lo));
        let q_hi_0 = _mm256_castps128_ps256(_mm256_castps256_ps128(q_hi));
        let q_pair0 = _mm256_unpacklo_ps(q_lo_0, q_hi_0);
        let q_pair1 = _mm256_unpackhi_ps(q_lo_0, q_hi_0);
        let q_first = _mm256_permute2f128_ps(q_pair0, q_pair1, 0x20);
        let q_lo_1 = _mm256_castps128_ps256(_mm256_extractf128_ps(q_lo, 1));
        let q_hi_1 = _mm256_castps128_ps256(_mm256_extractf128_ps(q_hi, 1));
        let q_pair2 = _mm256_unpacklo_ps(q_lo_1, q_hi_1);
        let q_pair3 = _mm256_unpackhi_ps(q_lo_1, q_hi_1);
        let q_second = _mm256_permute2f128_ps(q_pair2, q_pair3, 0x20);

        a0 = _mm256_fmadd_ps(q_first, _mm256_loadu_ps(x0.add(x_col)), a0);
        a0 = _mm256_fmadd_ps(q_second, _mm256_loadu_ps(x0.add(x_col + 8)), a0);
        a1 = _mm256_fmadd_ps(q_first, _mm256_loadu_ps(x1.add(x_col)), a1);
        a1 = _mm256_fmadd_ps(q_second, _mm256_loadu_ps(x1.add(x_col + 8)), a1);
        a2 = _mm256_fmadd_ps(q_first, _mm256_loadu_ps(x2.add(x_col)), a2);
        a2 = _mm256_fmadd_ps(q_second, _mm256_loadu_ps(x2.add(x_col + 8)), a2);
        a3 = _mm256_fmadd_ps(q_first, _mm256_loadu_ps(x3.add(x_col)), a3);
        a3 = _mm256_fmadd_ps(q_second, _mm256_loadu_ps(x3.add(x_col + 8)), a3);
        b += 8;
    }
    let hsum = |acc: __m256| -> f32 {
        let hi = _mm256_extractf128_ps(acc, 1);
        let lo = _mm256_castps256_ps128(acc);
        let s128 = _mm_add_ps(lo, hi);
        let sh1 = _mm_movehdup_ps(s128);
        let s2 = _mm_add_ps(s128, sh1);
        let sh2 = _mm_movehl_ps(s2, s2);
        _mm_cvtss_f32(_mm_add_ss(s2, sh2))
    };
    let (mut s0, mut s1, mut s2, mut s3) = (hsum(a0), hsum(a1), hsum(a2), hsum(a3));
    while b < half_g {
        let byte = *q_bytes.add(b);
        let ql = (byte & 0x0F) as f32;
        let qh = (byte >> 4) as f32;
        let xc = b * 2;
        s0 += ql * *x0.add(xc) + qh * *x0.add(xc + 1);
        s1 += ql * *x1.add(xc) + qh * *x1.add(xc + 1);
        s2 += ql * *x2.add(xc) + qh * *x2.add(xc + 1);
        s3 += ql * *x3.add(xc) + qh * *x3.add(xc + 1);
        b += 1;
    }
    (s0, s1, s2, s3)
}

#[inline]
fn gemm_int8_out_range(
    o_start: usize,
    o_end: usize,
    m: usize,
    in_f: usize,
    q_bytes: &[u8],
    scale: &[f32],
    x: &[f32],
    y: &mut [f32],
) {
    let oc = o_end - o_start;
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for (oi, o) in (o_start..o_end).enumerate() {
        let row_q = &q_bytes[o * in_f..(o + 1) * in_f];
        let sc = scale[o];
        let mut r = 0usize;
        if use_avx2 {
            #[cfg(target_arch = "x86_64")]
            unsafe {
                while r + 4 <= m {
                    let (d0, d1, d2, d3) = avx2_dot_i8_f32_4r(
                        row_q.as_ptr() as *const i8,
                        x.as_ptr().add(r * in_f),
                        x.as_ptr().add((r + 1) * in_f),
                        x.as_ptr().add((r + 2) * in_f),
                        x.as_ptr().add((r + 3) * in_f),
                        in_f,
                    );
                    y[r * oc + oi] = d0 * sc;
                    y[(r + 1) * oc + oi] = d1 * sc;
                    y[(r + 2) * oc + oi] = d2 * sc;
                    y[(r + 3) * oc + oi] = d3 * sc;
                    r += 4;
                }
                while r < m {
                    y[r * oc + oi] =
                        avx2_dot_i8_f32(row_q.as_ptr() as *const i8, x.as_ptr().add(r * in_f), in_f) * sc;
                    r += 1;
                }
            }
        } else {
            while r < m {
                let xr = &x[r * in_f..(r + 1) * in_f];
                let mut s = 0.0f32;
                for k in 0..in_f {
                    s += (row_q[k] as i8 as f32) * xr[k];
                }
                y[r * oc + oi] = s * sc;
                r += 1;
            }
        }
    }
}

#[inline]
fn gemv_int4_range(
    o_start: usize,
    o_end: usize,
    half_in: usize,
    g: usize,
    n_groups: usize,
    q_bytes: &[u8],
    sz: &[f32],
    x: &[f32],
    x_gsum: &[f32],
    out: &mut [f32],
) {
    let half_g = g / 2;
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for (idx, o) in (o_start..o_end).enumerate() {
        let row_q = &q_bytes[o * half_in..(o + 1) * half_in];
        let row_sz = &sz[o * n_groups * 2..(o + 1) * n_groups * 2];
        let mut total = 0.0f32;
        for grp in 0..n_groups {
            let gq = &row_q[grp * half_g..(grp + 1) * half_g];
            let gx = &x[grp * g..(grp + 1) * g];
            let s = row_sz[grp * 2];
            let z = row_sz[grp * 2 + 1];
            let dot = if use_avx2 {
                #[cfg(target_arch = "x86_64")]
                unsafe {
                    avx2_dot_u4_f32_group(gq.as_ptr(), gx.as_ptr(), g)
                }
                #[cfg(not(target_arch = "x86_64"))]
                0.0
            } else {
                let mut acc = 0.0f32;
                for b in 0..half_g {
                    let byte = gq[b];
                    acc += (byte & 0x0F) as f32 * gx[b * 2];
                    acc += (byte >> 4) as f32 * gx[b * 2 + 1];
                }
                acc
            };
            total += (dot - z * x_gsum[grp]) * s;
        }
        out[idx] = total;
    }
}

#[inline]
fn gemm_int4_out_range(
    o_start: usize,
    o_end: usize,
    m: usize,
    in_f: usize,
    half_in: usize,
    g: usize,
    n_groups: usize,
    q_bytes: &[u8],
    sz: &[f32],
    x: &[f32],
    x_gsum: &[f32],
    y: &mut [f32],
) {
    let oc = o_end - o_start;
    let half_g = g / 2;
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for (oi, o) in (o_start..o_end).enumerate() {
        let row_q = &q_bytes[o * half_in..(o + 1) * half_in];
        let row_sz = &sz[o * n_groups * 2..(o + 1) * n_groups * 2];
        let mut r = 0usize;
        if use_avx2 {
            #[cfg(target_arch = "x86_64")]
            unsafe {
                while r + 4 <= m {
                    let (mut t0, mut t1, mut t2, mut t3) = (0.0f32, 0.0f32, 0.0f32, 0.0f32);
                    for grp in 0..n_groups {
                        let gq = row_q.as_ptr().add(grp * half_g);
                        let gx = grp * g;
                        let s = row_sz[grp * 2];
                        let z = row_sz[grp * 2 + 1];
                        let (d0, d1, d2, d3) = avx2_dot_u4_f32_group_4r(
                            gq,
                            x.as_ptr().add(r * in_f + gx),
                            x.as_ptr().add((r + 1) * in_f + gx),
                            x.as_ptr().add((r + 2) * in_f + gx),
                            x.as_ptr().add((r + 3) * in_f + gx),
                            g,
                        );
                        t0 += (d0 - z * x_gsum[r * n_groups + grp]) * s;
                        t1 += (d1 - z * x_gsum[(r + 1) * n_groups + grp]) * s;
                        t2 += (d2 - z * x_gsum[(r + 2) * n_groups + grp]) * s;
                        t3 += (d3 - z * x_gsum[(r + 3) * n_groups + grp]) * s;
                    }
                    y[r * oc + oi] = t0;
                    y[(r + 1) * oc + oi] = t1;
                    y[(r + 2) * oc + oi] = t2;
                    y[(r + 3) * oc + oi] = t3;
                    r += 4;
                }
            }
        }
        while r < m {
            let xr = &x[r * in_f..(r + 1) * in_f];
            let gs = &x_gsum[r * n_groups..(r + 1) * n_groups];
            let mut total = 0.0f32;
            for grp in 0..n_groups {
                let gq = &row_q[grp * half_g..(grp + 1) * half_g];
                let gx = &xr[grp * g..(grp + 1) * g];
                let s = row_sz[grp * 2];
                let z = row_sz[grp * 2 + 1];
                let dot = if use_avx2 {
                    #[cfg(target_arch = "x86_64")]
                    unsafe {
                        avx2_dot_u4_f32_group(gq.as_ptr(), gx.as_ptr(), g)
                    }
                    #[cfg(not(target_arch = "x86_64"))]
                    0.0
                } else {
                    let mut acc = 0.0f32;
                    for b in 0..half_g {
                        let byte = gq[b];
                        acc += (byte & 0x0F) as f32 * gx[b * 2];
                        acc += (byte >> 4) as f32 * gx[b * 2 + 1];
                    }
                    acc
                };
                total += (dot - z * gs[grp]) * s;
            }
            y[r * oc + oi] = total;
            r += 1;
        }
    }
}

/// Quantized embedding lookup (`hot` int4 g32 + `cold` int2 g32 compact table).
pub struct QEmbedding {
    hidden: usize,
    vocab_size: usize,
    cold_view: SafeTensorView,
    cold_s_view: SafeTensorView,
    cold_bits: u8,
    cold_group: usize,
    hot_map: Option<Vec<i32>>,
    hot_view: Option<SafeTensorView>,
    hot_s_view: Option<SafeTensorView>,
    hot_bits: u8,
    hot_group: usize,
    hot_compact: bool,
}

impl QEmbedding {
    pub fn load(st: &SafeTensorsFile, prefix: &str, hidden: usize) -> Result<Self, String> {
        let cfg_str = st.load_string(&format!("{prefix}.qcfg"))?;
        let cfg: QuantCfg = serde_json::from_str(&cfg_str)
            .map_err(|e| format!("Invalid embedding qcfg '{prefix}': {e}"))?;
        let cold_view = st.view(&format!("{prefix}.q"))?.clone();
        let cold_s_view = st.view(&format!("{prefix}.s"))?.clone();
        let cold_group = if cfg.group == 0 { 32 } else { cfg.group };

        let hot_q_name = format!("{prefix}.hot.q");
        if st.has(&hot_q_name) {
            let (hot_map, _) = st.load_i32_vec(&format!("{prefix}.hot.map"))?;
            let vocab_size = hot_map.len();
            let hot_cfg_str = st.load_string(&format!("{prefix}.hot.qcfg"))?;
            let hot_cfg: QuantCfg = serde_json::from_str(&hot_cfg_str)
                .map_err(|e| format!("Invalid hot embedding qcfg '{prefix}': {e}"))?;
            let hot_view = st.view(&hot_q_name)?.clone();
            let hot_s_view = st.view(&format!("{prefix}.hot.s"))?.clone();
            Ok(Self {
                hidden,
                vocab_size,
                cold_view,
                cold_s_view,
                cold_bits: cfg.bits,
                cold_group,
                hot_map: Some(hot_map),
                hot_view: Some(hot_view),
                hot_s_view: Some(hot_s_view),
                hot_bits: hot_cfg.bits,
                hot_group: if hot_cfg.group == 0 { 32 } else { hot_cfg.group },
                hot_compact: hot_cfg.compact,
            })
        } else {
            Ok(Self {
                hidden,
                vocab_size: cold_view.shape[0],
                cold_view,
                cold_s_view,
                cold_bits: cfg.bits,
                cold_group,
                hot_map: None,
                hot_view: None,
                hot_s_view: None,
                hot_bits: 0,
                hot_group: 0,
                hot_compact: false,
            })
        }
    }

    pub fn lookup(&self, st: &SafeTensorsFile, token_id: u32, dst: &mut [f32]) -> Result<(), String> {
        let tid = token_id as usize;
        if tid >= self.vocab_size {
            return Err(format!("token_id {token_id} out of vocab {}", self.vocab_size));
        }
        debug_assert_eq!(dst.len(), self.hidden);

        if let (Some(hmap), Some(hview), Some(hsview)) = (&self.hot_map, &self.hot_view, &self.hot_s_view) {
            let h = hmap[tid];
            if h >= 0 {
                return dequant_row(
                    st,
                    hview,
                    hsview,
                    h as usize,
                    self.hidden,
                    self.hot_bits,
                    self.hot_group,
                    dst,
                );
            }
            let cold_idx = if self.hot_compact { (-1 - h) as usize } else { tid };
            return dequant_row(
                st,
                &self.cold_view,
                &self.cold_s_view,
                cold_idx,
                self.hidden,
                self.cold_bits,
                self.cold_group,
                dst,
            );
        }

        dequant_row(
            st,
            &self.cold_view,
            &self.cold_s_view,
            tid,
            self.hidden,
            self.cold_bits,
            self.cold_group,
            dst,
        )
    }
}

fn dequant_row(
    st: &SafeTensorsFile,
    q_view: &SafeTensorView,
    s_view: &SafeTensorView,
    row_idx: usize,
    hidden: usize,
    bits: u8,
    group: usize,
    dst: &mut [f32],
) -> Result<(), String> {
    let q_bytes = st.raw_bytes(q_view);
    let s_bytes = st.raw_bytes(s_view);
    let n_groups = hidden / group;
    let s_row_bytes = n_groups * 2 * 2; // 2 f16 values per group
    let s_off = row_idx * s_row_bytes;
    let s_sl = &s_bytes[s_off..s_off + s_row_bytes];

    match bits {
        4 => {
            let row_bytes = hidden / 2;
            let q_off = row_idx * row_bytes;
            let q_sl = &q_bytes[q_off..q_off + row_bytes];
            let half_g = group / 2;
            for grp in 0..n_groups {
                let s = f16_to_f32(u16::from_le_bytes([s_sl[grp * 4], s_sl[grp * 4 + 1]]));
                let z = f16_to_f32(u16::from_le_bytes([s_sl[grp * 4 + 2], s_sl[grp * 4 + 3]]));
                let base_out = grp * group;
                let base_q = grp * half_g;
                for b in 0..half_g {
                    let byte = q_sl[base_q + b];
                    dst[base_out + b * 2] = ((byte & 0x0F) as f32 - z) * s;
                    dst[base_out + b * 2 + 1] = ((byte >> 4) as f32 - z) * s;
                }
            }
            Ok(())
        }
        2 => {
            let row_bytes = hidden / 4;
            let q_off = row_idx * row_bytes;
            let q_sl = &q_bytes[q_off..q_off + row_bytes];
            let quarter_g = group / 4;
            for grp in 0..n_groups {
                let s = f16_to_f32(u16::from_le_bytes([s_sl[grp * 4], s_sl[grp * 4 + 1]]));
                let z = f16_to_f32(u16::from_le_bytes([s_sl[grp * 4 + 2], s_sl[grp * 4 + 3]]));
                let base_out = grp * group;
                let base_q = grp * quarter_g;
                for b in 0..quarter_g {
                    let byte = q_sl[base_q + b];
                    dst[base_out + b * 4] = ((byte & 0x03) as f32 - z) * s;
                    dst[base_out + b * 4 + 1] = (((byte >> 2) & 0x03) as f32 - z) * s;
                    dst[base_out + b * 4 + 2] = (((byte >> 4) & 0x03) as f32 - z) * s;
                    dst[base_out + b * 4 + 3] = ((byte >> 6) as f32 - z) * s;
                }
            }
            Ok(())
        }
        8 => {
            let q_off = row_idx * hidden;
            let q_sl = &q_bytes[q_off..q_off + hidden];
            let s = f16_to_f32(u16::from_le_bytes([s_bytes[row_idx * 2], s_bytes[row_idx * 2 + 1]]));
            for k in 0..hidden {
                dst[k] = (q_sl[k] as i8 as f32) * s;
            }
            Ok(())
        }
        other => Err(format!("Unsupported embedding bits={other}")),
    }
}
