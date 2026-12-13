//! Pure-Rust ZIP_STORED `.npy` voice loader, radix-2 FFT EQ/RMS/limiter DSP, WAV & base64.

use std::collections::HashMap;
use std::f64::consts::PI;

pub const KOKORO_STYLE_DIM: usize = 256;

#[derive(Debug, Clone)]
pub struct KokoroVoiceTable {
    /// Flattened `(N, 256)` row-major f32 style embeddings per voice name.
    pub voices: HashMap<String, Vec<f32>>,
}

impl KokoroVoiceTable {
    pub fn style_for(&self, voice: &str, token_count: usize) -> Option<&[f32]> {
        let data = self
            .voices
            .get(voice)
            .or_else(|| self.voices.get("af_heart"))?;
        let rows = data.len() / KOKORO_STYLE_DIM;
        if rows == 0 {
            return None;
        }
        let idx = token_count.min(rows).saturating_sub(1);
        let start = idx * KOKORO_STYLE_DIM;
        Some(&data[start..start + KOKORO_STYLE_DIM])
    }
}

/// Parse uncompressed (`ZIP_STORED`) `.zip` containing `<voice>.npy` float32 matrices.
pub fn load_kokoro_voices_zip(bytes: &[u8]) -> Result<KokoroVoiceTable, String> {
    let mut voices = HashMap::new();
    let mut pos = 0usize;

    while pos + 30 <= bytes.len() {
        let sig = u32::from_le_bytes([bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]]);
        if sig != 0x0403_4b50 {
            break;
        }
        let flags = u16::from_le_bytes([bytes[pos + 6], bytes[pos + 7]]);
        let method = u16::from_le_bytes([bytes[pos + 8], bytes[pos + 9]]);
        let comp_size32 = u32::from_le_bytes([
            bytes[pos + 18],
            bytes[pos + 19],
            bytes[pos + 20],
            bytes[pos + 21],
        ]);
        let uncomp_size32 = u32::from_le_bytes([
            bytes[pos + 22],
            bytes[pos + 23],
            bytes[pos + 24],
            bytes[pos + 25],
        ]);
        let name_len = u16::from_le_bytes([bytes[pos + 26], bytes[pos + 27]]) as usize;
        let extra_len = u16::from_le_bytes([bytes[pos + 28], bytes[pos + 29]]) as usize;

        let name_start = pos + 30;
        let extra_start = name_start
            .checked_add(name_len)
            .ok_or_else(|| "ZIP header name length overflow".to_string())?;
        let data_start = extra_start
            .checked_add(extra_len)
            .ok_or_else(|| "ZIP header extra length overflow".to_string())?;
        if data_start > bytes.len() {
            return Err("Truncated ZIP local header in voices-v1.0.bin".to_string());
        }
        let name = String::from_utf8_lossy(&bytes[name_start..extra_start]).into_owned();
        if (flags & 0x0008) != 0 || method != 0 {
            return Err(format!(
                "Unsupported compressed ZIP entry {name} (method={method}, flags={flags})"
            ));
        }
        let comp_size = if comp_size32 == u32::MAX {
            parse_zip64_comp_size(&bytes[extra_start..data_start], uncomp_size32 == u32::MAX)
                .ok_or_else(|| format!("Missing ZIP64 compressed size extra field for {name}"))?
        } else {
            comp_size32 as usize
        };
        let data_end = data_start
            .checked_add(comp_size)
            .ok_or_else(|| format!("ZIP entry size overflow for {name}"))?;
        if data_end > bytes.len() {
            return Err(format!("Truncated ZIP payload for {name}"));
        }

        if let Some(voice_key) = name.strip_suffix(".npy") {
            let floats = parse_npy_f32(&bytes[data_start..data_end])?;
            voices.insert(voice_key.to_string(), floats);
        }
        pos = data_end;
    }

    if voices.is_empty() {
        return Err("No .npy voice entries found in voices archive".to_string());
    }
    Ok(KokoroVoiceTable { voices })
}

fn parse_zip64_comp_size(extra: &[u8], has_uncomp_size: bool) -> Option<usize> {
    let mut i = 0usize;
    while i + 4 <= extra.len() {
        let tag = u16::from_le_bytes([extra[i], extra[i + 1]]);
        let sz = u16::from_le_bytes([extra[i + 2], extra[i + 3]]) as usize;
        let body = &extra[i + 4..];
        if body.len() < sz {
            break;
        }
        if tag == 0x0001 {
            let comp_bytes: [u8; 8] = if has_uncomp_size {
                if sz < 16 {
                    return None;
                }
                body[8..16].try_into().ok()?
            } else {
                if sz < 8 {
                    return None;
                }
                body[0..8].try_into().ok()?
            };
            let comp64 = u64::from_le_bytes(comp_bytes);
            return usize::try_from(comp64).ok();
        }
        i += 4 + sz;
    }
    None
}

pub fn parse_npy_f32(raw: &[u8]) -> Result<Vec<f32>, String> {
    if raw.len() < 10 || &raw[0..6] != b"\x93NUMPY" {
        return Err("Invalid .npy magic header".to_string());
    }
    let major = raw[6];
    let (hdr_len, hdr_start) = match major {
        1 => (u16::from_le_bytes([raw[8], raw[9]]) as usize, 10usize),
        2 | 3 => {
            if raw.len() < 12 {
                return Err("Truncated .npy v2/v3 header".to_string());
            }
            (
                u32::from_le_bytes([raw[8], raw[9], raw[10], raw[11]]) as usize,
                12usize,
            )
        }
        _ => return Err(format!("Unsupported .npy version {major}")),
    };
    let data_start = hdr_start
        .checked_add(hdr_len)
        .ok_or_else(|| ".npy header length overflow".to_string())?;
    if data_start > raw.len() {
        return Err("Truncated .npy data section".to_string());
    }
    let header = std::str::from_utf8(&raw[hdr_start..data_start])
        .map_err(|_| "Non-UTF8 .npy header".to_string())?;
    if !header.contains("'<f4'") && !header.contains("\"<f4\"") {
        return Err(format!("Expected '<f4' float32 .npy dtype, got: {header}"));
    }
    let payload = &raw[data_start..];
    if payload.len() % 4 != 0 {
        return Err("Unaligned .npy float32 payload".to_string());
    }
    let mut out = Vec::with_capacity(payload.len() / 4);
    for chunk in payload.chunks_exact(4) {
        out.push(f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]));
    }
    Ok(out)
}

#[derive(Copy, Clone, Default)]
struct Complex64 {
    re: f64,
    im: f64,
}

impl Complex64 {
    fn mul(self, rhs: Self) -> Self {
        Self {
            re: self.re * rhs.re - self.im * rhs.im,
            im: self.re * rhs.im + self.im * rhs.re,
        }
    }
    fn add(self, rhs: Self) -> Self {
        Self {
            re: self.re + rhs.re,
            im: self.im + rhs.im,
        }
    }
    fn sub(self, rhs: Self) -> Self {
        Self {
            re: self.re - rhs.re,
            im: self.im - rhs.im,
        }
    }
}

fn fft_in_place(buf: &mut [Complex64], inverse: bool) {
    let n = buf.len();
    debug_assert!(n.is_power_of_two());

    // Bit-reversal permutation
    let mut j = 0usize;
    for i in 1..n {
        let mut bit = n >> 1;
        while (j & bit) != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            buf.swap(i, j);
        }
    }

    let sign = if inverse { 1.0 } else { -1.0 };
    let mut len = 2usize;
    while len <= n {
        let half = len >> 1;
        let angle = sign * 2.0 * PI / (len as f64);
        let wlen = Complex64 {
            re: angle.cos(),
            im: angle.sin(),
        };
        for start in (0..n).step_by(len) {
            let mut w = Complex64 { re: 1.0, im: 0.0 };
            for k in 0..half {
                let u = buf[start + k];
                let v = buf[start + k + half].mul(w);
                buf[start + k] = u.add(v);
                buf[start + k + half] = u.sub(v);
                w = w.mul(wlen);
            }
        }
        len <<= 1;
    }

    if inverse {
        let inv_n = 1.0 / (n as f64);
        for c in buf.iter_mut() {
            c.re *= inv_n;
            c.im *= inv_n;
        }
    }
}

/// Port of `scripts/tts_worker.py::_master_speech_pcm`.
pub fn master_speech_pcm(samples: &[f32], sample_rate: u32) -> Vec<f32> {
    if samples.is_empty() {
        return Vec::new();
    }

    let sr = sample_rate.max(1) as f64;
    let mean = samples.iter().map(|&s| s as f64).sum::<f64>() / (samples.len() as f64);
    let centered: Vec<f64> = samples.iter().map(|&s| (s as f64) - mean).collect();

    let first_active = centered.iter().position(|&v| v.abs() > 0.008);
    let last_active = centered.iter().rposition(|&v| v.abs() > 0.008);
    let mut x = match (first_active, last_active) {
        (Some(f), Some(l)) => {
            let start = f.saturating_sub((0.025 * sr) as usize);
            let end = (l + 1 + (0.065 * sr) as usize).min(centered.len());
            centered[start..end].to_vec()
        }
        _ => centered,
    };

    if x.is_empty() {
        return samples.to_vec();
    }

    let orig_len = x.len();
    let pad_n = orig_len + orig_len.min(2048);
    let n_fft = pad_n.next_power_of_two();
    let mut spec = vec![Complex64::default(); n_fft];
    for (i, &val) in x.iter().enumerate() {
        spec[i].re = val;
    }

    fft_in_place(&mut spec, false);

    let bin_hz = sr / (n_fft as f64);
    let half = n_fft / 2;
    for k in 0..=half {
        let gain = if k == 0 {
            0.0
        } else {
            let freq = (k as f64) * bin_hz;
            let f_safe = freq.max(1.0);
            let f_safe20 = freq.max(20.0);
            let h_hp = 1.0 / (1.0 + (80.0 / f_safe).powi(4)).sqrt();
            let log_ratio = (f_safe20 / 3200.0).log2() / 0.75;
            let presence_db = 2.5 * (-0.5 * log_ratio * log_ratio).exp();
            let h_pres = 10.0_f64.powf(presence_db / 20.0);
            let air_db = 1.5 / (1.0 + (6500.0 / f_safe20).powi(4));
            let h_air = 10.0_f64.powf(air_db / 20.0);
            h_hp * h_pres * h_air
        };
        spec[k].re *= gain;
        spec[k].im *= gain;
        if k > 0 && k < half {
            spec[n_fft - k].re *= gain;
            spec[n_fft - k].im *= gain;
        }
    }

    fft_in_place(&mut spec, true);
    x.truncate(orig_len);
    for (i, slot) in x.iter_mut().enumerate() {
        *slot = spec[i].re;
    }

    let mut voiced_sq_sum = 0.0;
    let mut voiced_cnt = 0usize;
    let mut total_sq_sum = 0.0;
    for &v in &x {
        let sq = v * v;
        total_sq_sum += sq;
        if v.abs() > 0.015 {
            voiced_sq_sum += sq;
            voiced_cnt += 1;
        }
    }
    let rms = if voiced_cnt > 0 {
        (voiced_sq_sum / (voiced_cnt as f64)).sqrt()
    } else {
        (total_sq_sum / (x.len() as f64)).sqrt()
    };

    if rms > 1e-6 {
        let gain = (0.22 / rms).clamp(0.5, 6.0);
        for v in &mut x {
            *v *= gain;
        }
    }

    for v in &mut x {
        let av = v.abs();
        if av > 0.72 {
            *v = v.signum() * (0.72 + 0.20 * ((av - 0.72) / 0.20).tanh());
        }
    }

    let fade_in = x.len().min((0.004 * sr) as usize);
    if fade_in > 1 {
        let denom = (fade_in - 1) as f64;
        for (i, v) in x[..fade_in].iter_mut().enumerate() {
            *v *= (i as f64) / denom;
        }
    }

    let fade_out = x.len().min((0.020 * sr) as usize);
    if fade_out > 1 {
        let denom = (fade_out - 1) as f64;
        let offset = x.len() - fade_out;
        for (i, v) in x[offset..].iter_mut().enumerate() {
            *v *= 1.0 - (i as f64) / denom;
        }
    }

    x.into_iter().map(|v| v as f32).collect()
}

pub fn encode_wav_pcm16(samples: &[f32], sample_rate: u32) -> Vec<u8> {
    let data_bytes = (samples.len().saturating_mul(2)).min((u32::MAX - 36) as usize);
    let sample_cap = data_bytes / 2;
    let riff_size = 36 + data_bytes;
    let mut out = Vec::with_capacity(44 + data_bytes);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(riff_size as u32).to_le_bytes());
    out.extend_from_slice(b"WAVE");
    out.extend_from_slice(b"fmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes()); // PCM
    out.extend_from_slice(&1u16.to_le_bytes()); // Mono
    out.extend_from_slice(&sample_rate.to_le_bytes());
    out.extend_from_slice(&(sample_rate * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes()); // BlockAlign
    out.extend_from_slice(&16u16.to_le_bytes()); // BitsPerSample
    out.extend_from_slice(b"data");
    out.extend_from_slice(&(data_bytes as u32).to_le_bytes());

    for &s in &samples[..sample_cap] {
        let clipped = s.clamp(-1.0, 1.0);
        let q = (clipped * 32767.0) as i16;
        out.extend_from_slice(&q.to_le_bytes());
    }
    out
}

pub fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as usize;
        let b1 = if chunk.len() > 1 { chunk[1] as usize } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as usize } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[(triple >> 18) & 0x3F] as char);
        out.push(TABLE[(triple >> 12) & 0x3F] as char);
        out.push(if chunk.len() > 1 {
            TABLE[(triple >> 6) & 0x3F] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[triple & 0x3F] as char
        } else {
            '='
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn build_test_npy_f32(rows: usize, cols: usize, fill: f32) -> Vec<u8> {
        let header = format!(
            "{{'descr': '<f4', 'fortran_order': False, 'shape': ({rows}, {cols}), }}"
        );
        let mut hdr_bytes = header.into_bytes();
        while (10 + hdr_bytes.len()) % 16 != 0 {
            hdr_bytes.push(b' ');
        }
        let mut out = Vec::new();
        out.extend_from_slice(b"\x93NUMPY\x01\x00");
        out.extend_from_slice(&(hdr_bytes.len() as u16).to_le_bytes());
        out.extend_from_slice(&hdr_bytes);
        for i in 0..(rows * cols) {
            let v = fill + (i as f32) * 0.001;
            out.extend_from_slice(&v.to_le_bytes());
        }
        out
    }

    fn build_stored_zip(name: &str, payload: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // flags
        out.extend_from_slice(&0u16.to_le_bytes()); // ZIP_STORED
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes()); // crc unused by parser
        out.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        out.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        out.extend_from_slice(&(name.len() as u16).to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(name.as_bytes());
        out.extend_from_slice(payload);
        out
    }

    #[test]
    fn loads_zip_stored_npy_voice_matrix() {
        let npy = build_test_npy_f32(2, KOKORO_STYLE_DIM, 0.25);
        let zip = build_stored_zip("af_heart.npy", &npy);
        let table = load_kokoro_voices_zip(&zip).expect("parse stored zip");
        let row0 = table.style_for("af_heart", 1).expect("row0");
        let row1 = table.style_for("af_heart", 10).expect("clamped row1");
        assert_eq!(row0.len(), KOKORO_STYLE_DIM);
        assert!((row0[0] - 0.25).abs() < 1e-6);
        assert!((row1[0] - (0.25 + (KOKORO_STYLE_DIM as f32) * 0.001)).abs() < 1e-5);
    }

    #[test]
    fn masters_sine_speech_and_encodes_wav_base64() {
        let sr = 24000u32;
        let mut pcm = vec![0.0f32; sr as usize];
        for (i, sample) in pcm.iter_mut().enumerate().take(12000).skip(2400) {
            *sample = 0.08 * ((2.0 * PI * 440.0 * (i as f64) / (sr as f64)).sin() as f32);
        }
        let mastered = master_speech_pcm(&pcm, sr);
        assert!(mastered.len() < pcm.len(), "expected leading/trailing silence trim");
        assert!(mastered.iter().all(|v| v.is_finite() && v.abs() <= 0.95));
        let wav = encode_wav_pcm16(&mastered, sr);
        assert_eq!(&wav[0..4], b"RIFF");
        assert_eq!(&wav[8..12], b"WAVE");
        assert_eq!(wav.len(), 44 + mastered.len() * 2);
        assert_eq!(encode_base64(b"hi!"), "aGkh");
    }

    #[test]
    fn rejects_zip64_size_overflow_without_panic() {
        let mut bad_zip = build_stored_zip("af_evil.npy", &[]);
        // Point comp_size32 to u32::MAX and inject huge 8-byte ZIP64 comp_size
        bad_zip[18..22].copy_from_slice(&u32::MAX.to_le_bytes());
        bad_zip[28..30].copy_from_slice(&12u16.to_le_bytes());
        bad_zip.extend_from_slice(&0x0001u16.to_le_bytes());
        bad_zip.extend_from_slice(&8u16.to_le_bytes());
        bad_zip.extend_from_slice(&(usize::MAX as u64).to_le_bytes());
        let err = load_kokoro_voices_zip(&bad_zip).expect_err("must reject overflowing ZIP64 size");
        assert!(err.contains("overflow") || err.contains("Truncated"));
    }
}
