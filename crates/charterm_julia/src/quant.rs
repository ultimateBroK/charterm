//! Weight-only quantized Linear (`int8` per-channel symmetric, `int4` asymmetric group-wise)
//! and Embedding (`hot` int4 g32 + `cold` int2 g32) matching `julia2/quant.py` (`julia2-wq-v1`).
//! Weights stay packed directly in memory (zero fp32 expansion) with AVX2+FMA fused dot products
//! and a shared worker pool across CPU cores.

use rayon::prelude::*;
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

// Split by complete token rows so tasks write directly into the final output.
// Keep groups of four intact for the SIMD kernels and leave just one tail.
fn parallel_rows(
    m: usize, width: usize, threads: usize, y: &mut [f32],
    compute: impl Fn(usize, usize, &mut [f32]) + Sync,
) {
    if threads <= 1 || m * width < 8192 {
        compute(0, m, y);
        return;
    }
    let tile = m.div_ceil(threads).next_multiple_of(4);
    y.par_chunks_mut(tile * width).enumerate().for_each(|(i, part)| {
        compute(i * tile, part.len() / width, part);
    });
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
                if group % 2 != 0 || in_features % group != 0 {
                    return Err(format!("Invalid packed int4 group for '{prefix}'"));
                }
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
                        let chunk = out_f.div_ceil(use_threads);
                        y.par_chunks_mut(chunk).enumerate().for_each(|(tid, part)| {
                            let start = tid * chunk;
                            gemv_int8_range(start, start + part.len(), in_f, q_bytes, scale, x, part);
                        });
                    }
                } else {
                    parallel_rows(m, out_f, n_threads, y, |r, rows, part| {
                        gemm_int8_out_range(0, out_f, rows, in_f, q_bytes, scale, &x[r * in_f..], part);
                    });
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
                        let chunk = out_f.div_ceil(use_threads);
                        y.par_chunks_mut(chunk).enumerate().for_each(|(tid, part)| {
                            let start = tid * chunk;
                            gemv_int4_range(start, start + part.len(), half_in, g, n_groups, q_bytes, sz, x, &x_gsum, part);
                        });
                    }
                } else {
                    parallel_rows(m, out_f, n_threads, y, |r, rows, part| {
                        gemm_int4_out_range(0, out_f, rows, in_f, half_in, g, n_groups, q_bytes, sz,
                            &x[r * in_f..], &x_gsum[r * n_groups..], part);
                    });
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
    let mask = _mm_set1_epi8(0x0f);
    let mut acc = _mm256_setzero_ps();
    let half_g = g / 2;
    let mut b = 0usize;
    while b + 4 <= half_g {
        let packed = _mm_loadu_si32(q_bytes.add(b));
        let pairs = _mm_unpacklo_epi8(packed, _mm_srli_epi16(packed, 4));
        let qf = _mm256_cvtepi32_ps(_mm256_cvtepu8_epi32(_mm_and_si128(pairs, mask)));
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
unsafe fn avx2_int4_rows<const ROWS: usize>(
    row_q: &[u8], row_sz: &[f32], x: &[f32], sums: &[f32],
    stride: usize, g: usize,
) -> [f32; ROWS] {
    use std::arch::x86_64::*;
    let mask = _mm_set1_epi8(0x0f);
    let groups = stride / g;
    debug_assert!(x.len() >= ROWS * stride);
    debug_assert!(row_q.len() >= groups * (g / 2));
    let mut totals = [0.0; ROWS];
    for grp in 0..groups {
        let scale = row_sz[2 * grp];
        let zero = row_sz[2 * grp + 1];
        let q_bytes = row_q.as_ptr().add(grp * (g / 2));
        let base = x.as_ptr().add(grp * g);
        let mut acc = [_mm256_setzero_ps(); ROWS];
        let half_g = g / 2;
        let mut b = 0usize;
        while b + 8 <= half_g {
            // Interleave low and high nibbles before widening. Reuse weights across tokens.
            let packed = _mm_loadl_epi64(q_bytes.add(b).cast());
            let pairs = _mm_unpacklo_epi8(packed, _mm_srli_epi16(packed, 4));
            let values = _mm_and_si128(pairs, mask);
            let q_first = _mm256_cvtepi32_ps(_mm256_cvtepu8_epi32(values));
            let q_second = _mm256_cvtepi32_ps(_mm256_cvtepu8_epi32(_mm_srli_si128(values, 8)));
            for r in 0..ROWS {
                let src = base.add(r * stride + b * 2);
                acc[r] = _mm256_fmadd_ps(q_first, _mm256_loadu_ps(src), acc[r]);
                acc[r] = _mm256_fmadd_ps(q_second, _mm256_loadu_ps(src.add(8)), acc[r]);
            }
            b += 8;
        }
        for r in 0..ROWS {
            let halves = _mm_add_ps(_mm256_castps256_ps128(acc[r]), _mm256_extractf128_ps(acc[r], 1));
            let pairs = _mm_add_ps(halves, _mm_movehdup_ps(halves));
            let mut dot = _mm_cvtss_f32(_mm_add_ss(pairs, _mm_movehl_ps(pairs, pairs)));
            for tail in b..half_g {
                let byte = *q_bytes.add(tail);
                let src = base.add(r * stride + tail * 2);
                dot += (byte & 15) as f32 * *src + (byte >> 4) as f32 * *src.add(1);
            }
            totals[r] += (dot - zero * sums[r * groups + grp]) * scale;
        }
    }
    totals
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
        #[cfg(target_arch = "x86_64")]
        if use_avx2 {
            // SAFETY: dispatch checks AVX2 + FMA. Only complete blocks are passed;
            // the remaining 0..3 tokens use the existing single-row path below.
            macro_rules! block {
                ($rows:literal) => {{
                    let values = unsafe {
                        avx2_int4_rows::<$rows>(
                            row_q, row_sz, &x[r * in_f..], &x_gsum[r * n_groups..], in_f, g,
                        )
                    };
                    for (offset, value) in values.into_iter().enumerate() {
                        y[(r + offset) * oc + oi] = value;
                    }
                    r += $rows;
                }};
            }
            while r + 8 <= m { block!(8); }
            if r + 4 <= m { block!(4); }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn int4_tiles_preserve_nibble_order_scales_zero_points_and_tails() {
        let width = 512;
        for g in [18, 128] {
            let stride = 2 * g;
            let packed: Vec<u8> = (0..width * g).map(|i| (i * 37) as u8).collect();
            let sz = [0.25, 6.0, 0.5, 9.0].repeat(width);
            for m in [1, 4, 8, 15, 35] {
                let x: Vec<f32> = (0..m * stride).map(|i| (i % 19) as f32 - 9.0).collect();
                let sums: Vec<f32> = x.chunks_exact(g).map(|row| row.iter().sum()).collect();
                let mut y = vec![0.0; m * width];
                parallel_rows(m, width, 4, &mut y, |r, count, out| {
                    gemm_int4_out_range(
                        0, width, count, stride, g, g, 2, &packed, &sz,
                        &x[r * stride..], &sums[r * 2..], out,
                    );
                });
                for (idx, value) in y.iter().enumerate() {
                    let row = idx / width;
                    let col = idx % width;
                    let mut expected = 0.0;
                    for k in 0..stride {
                        let byte = packed[col * g + k / 2];
                        let q = if k % 2 == 0 { byte & 15 } else { byte >> 4 };
                        let offset = col * 4 + (k / g) * 2;
                        expected += (q as f32 - sz[offset + 1]) * sz[offset] * x[row * stride + k];
                    }
                    assert_eq!(*value, expected, "group={g}, row={row}, col={col}");
                }
            }
        }
    }
}
