//! Native Rust persistent NDJSON neural TTS worker (Kokoro-82M EN + Piper VITS VI).

mod audio;
mod dynlib;
mod espeak_ffi;
mod ort_ffi;
mod tokenizer;

use crate::audio::{
    encode_base64, encode_wav_pcm16, load_kokoro_voices_zip, master_speech_pcm, KokoroVoiceTable,
    KOKORO_STYLE_DIM,
};
use crate::espeak_ffi::EspeakEngine;
use crate::ort_ffi::{OrtRuntime, OrtSessionHandle, TensorInput};
use crate::tokenizer::{
    format_kokoro_phonemes, kokoro_pause_after, split_kokoro_phonemes, tokenize_kokoro,
    PiperModelConfig, KOKORO_MAX_PHONEME_LEN, KOKORO_SAMPLE_RATE,
};
use serde::{Deserialize, Serialize};
use std::io::{self, BufRead, BufWriter, Write};
use std::path::{Path, PathBuf};

const KOKORO_VOICES: &[&str] = &[
    "af_heart",
    "af_bella",
    "af_nova",
    "af_sarah",
    "am_michael",
    "am_adam",
    "bf_emma",
    "bm_george",
];

#[derive(Debug, Deserialize)]
struct WorkerRequest {
    #[serde(default)]
    id: String,
    #[serde(default = "default_op")]
    op: String,
    #[serde(default)]
    lang: Option<String>,
    #[serde(default)]
    text: Option<String>,
    #[serde(default)]
    voice: Option<String>,
    #[serde(default)]
    speed: Option<f32>,
}

fn default_op() -> String {
    "speak".to_string()
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct WorkerResponse {
    id: String,
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    mime: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    engine_used: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    duration_ms: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    audio_base64: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    warmed: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

impl WorkerResponse {
    fn error(id: String, msg: String) -> Self {
        Self {
            id,
            ok: false,
            mime: None,
            engine_used: None,
            duration_ms: None,
            audio_base64: None,
            warmed: None,
            error: Some(msg),
        }
    }
}

struct KokoroState {
    session: OrtSessionHandle,
    voices: KokoroVoiceTable,
}

struct PiperState {
    session: OrtSessionHandle,
    config: PiperModelConfig,
}

struct TtsWorker {
    cwd: PathBuf,
    cache_dir: PathBuf,
    // Drop ONNX sessions before runtime/env/dlopen handles.
    kokoro: Option<KokoroState>,
    piper_vi: Option<PiperState>,
    ort: Option<OrtRuntime>,
    espeak: Option<EspeakEngine>,
}

impl TtsWorker {
    fn new(cwd: PathBuf) -> Self {
        let cache_dir = std::env::var("CHARTERM_TTS_CACHE_DIR")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| cwd.join(".cache").join("tts"));
        Self {
            cwd,
            cache_dir,
            kokoro: None,
            piper_vi: None,
            ort: None,
            espeak: None,
        }
    }

    fn ensure_runtimes(&mut self) -> Result<(), String> {
        if self.ort.is_none() {
            self.ort = Some(OrtRuntime::load(&self.cwd)?);
        }
        if self.espeak.is_none() {
            self.espeak = Some(EspeakEngine::load(&self.cwd)?);
        }
        Ok(())
    }

    fn intra_threads() -> usize {
        let cpus = std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(8);
        (cpus / 2).clamp(4, 8)
    }

    fn ensure_kokoro(&mut self) -> Result<(), String> {
        if self.kokoro.is_some() {
            return Ok(());
        }
        self.ensure_runtimes()?;
        let kokoro_dir = self.cache_dir.join("kokoro");
        let fp32 = kokoro_dir.join("kokoro-v1.0.onnx");
        let int8 = kokoro_dir.join("kokoro-v1.0.int8.onnx");
        let model_path = if fp32.exists() {
            fp32
        } else if int8.exists() {
            int8
        } else {
            return Err(format!(
                "Kokoro ONNX model not found at {}",
                fp32.display()
            ));
        };
        let voices_path = kokoro_dir.join("voices-v1.0.bin");
        let voices_bytes = std::fs::read(&voices_path).map_err(|e| {
            format!(
                "Failed to read Kokoro voices {}: {e}",
                voices_path.display()
            )
        })?;
        let voices = load_kokoro_voices_zip(&voices_bytes)?;
        let ort = self.ort.as_ref().ok_or("ORT runtime missing")?;
        let session = ort.load_session(&model_path, Self::intra_threads())?;
        self.kokoro = Some(KokoroState { session, voices });
        Ok(())
    }

    fn ensure_piper_vi(&mut self) -> Result<(), String> {
        if self.piper_vi.is_some() {
            return Ok(());
        }
        self.ensure_runtimes()?;
        let piper_dir = self.cache_dir.join("piper");
        let model_path = piper_dir.join("vi_VN-vais1000-medium.onnx");
        let cfg_path = piper_dir.join("vi_VN-vais1000-medium.onnx.json");
        if !model_path.exists() {
            return Err(format!(
                "Piper VI ONNX model not found at {}",
                model_path.display()
            ));
        }
        let cfg_bytes = std::fs::read(&cfg_path)
            .map_err(|e| format!("Failed to read Piper config {}: {e}", cfg_path.display()))?;
        let config = PiperModelConfig::from_json_bytes(&cfg_bytes)?;
        let ort = self.ort.as_ref().ok_or("ORT runtime missing")?;
        let session = ort.load_session(&model_path, Self::intra_threads())?;
        self.piper_vi = Some(PiperState { session, config });
        Ok(())
    }

    fn synth_kokoro(&mut self, text: &str, voice: &str, speed: f32) -> Result<(Vec<u8>, i64), String> {
        self.ensure_kokoro()?;
        let resolved_voice = if KOKORO_VOICES.contains(&voice) {
            voice
        } else {
            "af_heart"
        };
        let espeak_lang = if resolved_voice.starts_with('b') {
            "en-gb"
        } else {
            "en-us"
        };
        let clamped_speed = speed.clamp(0.85, 1.3);

        let clauses = self
            .espeak
            .as_ref()
            .ok_or("espeak runtime missing")?
            .phonemize_clauses(espeak_lang, text)?;
        let phonemes = format_kokoro_phonemes(&clauses);
        let batches = split_kokoro_phonemes(&phonemes, KOKORO_MAX_PHONEME_LEN);
        if batches.is_empty() {
            return Err("Nothing to synthesize: produced no phonemes".to_string());
        }

        let ort = self.ort.as_ref().ok_or("ORT runtime missing")?;
        let kokoro = self.kokoro.as_ref().ok_or("Kokoro state missing")?;

        let mut all_pcm: Vec<f32> = Vec::new();
        for (idx, batch) in batches.iter().enumerate() {
            let tokens = tokenize_kokoro(batch);
            if tokens.is_empty() {
                continue;
            }
            let style = kokoro
                .voices
                .style_for(resolved_voice, tokens.len())
                .ok_or_else(|| format!("Voice {resolved_voice} missing from voices archive"))?;

            let mut padded_ids = Vec::with_capacity(tokens.len() + 2);
            padded_ids.push(0i64);
            padded_ids.extend_from_slice(&tokens);
            padded_ids.push(0i64);

            let id_shape = [1i64, padded_ids.len() as i64];
            let style_shape = [1i64, KOKORO_STYLE_DIM as i64];
            let speed_buf = [clamped_speed];
            let speed_shape = [1i64];

            let raw_audio = ort.run_f32(
                &kokoro.session,
                &[
                    TensorInput::I64 {
                        name: "input_ids",
                        data: &padded_ids,
                        shape: &id_shape,
                    },
                    TensorInput::F32 {
                        name: "style",
                        data: style,
                        shape: &style_shape,
                    },
                    TensorInput::F32 {
                        name: "speed",
                        data: &speed_buf,
                        shape: &speed_shape,
                    },
                ],
                "waveform",
            )?;

            all_pcm.extend(trim_edge_silence(&raw_audio, 0.004));
            if idx + 1 < batches.len() {
                let pause_sec = kokoro_pause_after(batch, 0.25, 0.10);
                if pause_sec > 0.0 {
                    let zeros = ((pause_sec * KOKORO_SAMPLE_RATE as f32).round() as usize).max(1);
                    all_pcm.extend(std::iter::repeat_n(0.0f32, zeros));
                }
            }
        }

        let mastered = master_speech_pcm(&all_pcm, KOKORO_SAMPLE_RATE);
        let duration_ms = ((mastered.len() as f64 / KOKORO_SAMPLE_RATE as f64) * 1000.0).round() as i64;
        let wav = encode_wav_pcm16(&mastered, KOKORO_SAMPLE_RATE);
        Ok((wav, duration_ms))
    }

    fn synth_piper_vi(&mut self, text: &str, speed: f32) -> Result<(Vec<u8>, i64), String> {
        self.ensure_piper_vi()?;
        let clamped_speed = speed.clamp(0.85, 1.3);

        let (sr, noise_scale, base_len_scale, noise_w, sentence_ids) = {
            let piper = self.piper_vi.as_ref().ok_or("Piper state missing")?;
            let clauses = self
                .espeak
                .as_ref()
                .ok_or("espeak runtime missing")?
                .phonemize_clauses(&piper.config.espeak.voice, text)?;
            let ids = piper.config.encode_clauses(&clauses);
            (
                piper.config.audio.sample_rate.max(8000),
                piper.config.inference.noise_scale,
                piper.config.inference.length_scale,
                piper.config.inference.noise_w,
                ids,
            )
        };

        if sentence_ids.is_empty() {
            return Err("Nothing to synthesize: produced no Vietnamese phonemes".to_string());
        }

        let ort = self.ort.as_ref().ok_or("ORT runtime missing")?;
        let piper = self.piper_vi.as_ref().ok_or("Piper state missing")?;
        let scales = [noise_scale, base_len_scale / clamped_speed, noise_w];
        let scales_shape = [3i64];

        let mut all_pcm: Vec<f32> = Vec::new();
        for ids in sentence_ids {
            if ids.is_empty() {
                continue;
            }
            let len_buf = [ids.len() as i64];
            let id_shape = [1i64, ids.len() as i64];
            let len_shape = [1i64];

            let raw_audio = ort.run_f32(
                &piper.session,
                &[
                    TensorInput::I64 {
                        name: "input",
                        data: &ids,
                        shape: &id_shape,
                    },
                    TensorInput::I64 {
                        name: "input_lengths",
                        data: &len_buf,
                        shape: &len_shape,
                    },
                    TensorInput::F32 {
                        name: "scales",
                        data: &scales,
                        shape: &scales_shape,
                    },
                ],
                "output",
            )?;
            all_pcm.extend(raw_audio);
        }

        // Normalize similarly to Piper's float->PCM16 step before studio mastering
        let max_abs = all_pcm.iter().fold(0.0f32, |m, &v| m.max(v.abs())).max(0.01);
        let norm_scale = (32767.0 / max_abs) / 32768.0;
        for v in &mut all_pcm {
            *v *= norm_scale;
        }

        let mastered = master_speech_pcm(&all_pcm, sr);
        let duration_ms = ((mastered.len() as f64 / sr as f64) * 1000.0).round() as i64;
        let wav = encode_wav_pcm16(&mastered, sr);
        Ok((wav, duration_ms))
    }

    fn handle_request(&mut self, req: WorkerRequest) -> WorkerResponse {
        match req.op.as_str() {
            "ping" => WorkerResponse {
                id: req.id,
                ok: true,
                mime: None,
                engine_used: None,
                duration_ms: None,
                audio_base64: None,
                warmed: Some(serde_json::json!({
                    "en": self.kokoro.is_some(),
                    "vi": self.piper_vi.is_some(),
                })),
                error: None,
            },
            "warm" => {
                let lang = req.lang.as_deref().unwrap_or("en");
                let res = if lang == "vi" {
                    self.ensure_piper_vi().map(|_| "vi")
                } else {
                    self.ensure_kokoro().map(|_| "en")
                };
                match res {
                    Ok(warmed_lang) => WorkerResponse {
                        id: req.id,
                        ok: true,
                        mime: None,
                        engine_used: None,
                        duration_ms: None,
                        audio_base64: None,
                        warmed: Some(serde_json::json!(warmed_lang)),
                        error: None,
                    },
                    Err(e) => WorkerResponse::error(req.id, e),
                }
            }
            "speak" => {
                let text = req.text.as_deref().unwrap_or("").trim();
                if text.is_empty() {
                    return WorkerResponse::error(req.id, "Empty text".to_string());
                }
                let lang = req.lang.as_deref().unwrap_or("en");
                let speed = req.speed.unwrap_or(1.0);
                let voice = req.voice.as_deref().unwrap_or("af_heart");

                let synth = if lang == "vi" {
                    self.synth_piper_vi(text, speed).map(|r| ("piper", r))
                } else {
                    self.synth_kokoro(text, voice, speed).map(|r| ("kokoro", r))
                };
                match synth {
                    Ok((engine_used, (wav, duration_ms))) => WorkerResponse {
                        id: req.id,
                        ok: true,
                        mime: Some("audio/wav"),
                        engine_used: Some(engine_used),
                        duration_ms: Some(duration_ms),
                        audio_base64: Some(encode_base64(&wav)),
                        warmed: None,
                        error: None,
                    },
                    Err(e) => WorkerResponse::error(req.id, e),
                }
            }
            other => WorkerResponse::error(req.id, format!("Unknown op: {other}")),
        }
    }
}

fn trim_edge_silence(samples: &[f32], thresh: f32) -> &[f32] {
    let first = samples.iter().position(|&v| v.abs() > thresh);
    let last = samples.iter().rposition(|&v| v.abs() > thresh);
    match (first, last) {
        (Some(f), Some(l)) if f <= l => &samples[f..=l],
        _ => samples,
    }
}

fn run_check(cwd: &Path) -> Result<(), String> {
    let mut worker = TtsWorker::new(cwd.to_path_buf());
    worker.ensure_runtimes()?;
    let kokoro_dir = worker.cache_dir.join("kokoro");
    let piper_dir = worker.cache_dir.join("piper");
    println!(
        "{}",
        serde_json::json!({
            "ok": true,
            "cacheDir": worker.cache_dir.display().to_string(),
            "kokoroPresent": (kokoro_dir.join("kokoro-v1.0.onnx").exists()
                || kokoro_dir.join("kokoro-v1.0.int8.onnx").exists())
                && kokoro_dir.join("voices-v1.0.bin").exists(),
            "piperPresent": piper_dir.join("vi_VN-vais1000-medium.onnx").exists()
                && piper_dir.join("vi_VN-vais1000-medium.onnx.json").exists(),
        })
    );
    Ok(())
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.iter().any(|a| a == "--help" || a == "-h") {
        println!("charterm_tts: persistent NDJSON neural TTS worker (stdin/stdout: ping | warm | speak)");
        return;
    }

    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    if args.iter().any(|a| a == "--check") {
        if let Err(err) = run_check(&cwd) {
            eprintln!("{{\"ok\":false,\"error\":{}}}", serde_json::json!(err));
            std::process::exit(1);
        }
        return;
    }

    let mut worker = TtsWorker::new(cwd);
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = BufWriter::new(stdout.lock());

    for line in stdin.lock().lines() {
        let Ok(raw) = line else {
            break;
        };
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let resp = match serde_json::from_str::<WorkerRequest>(trimmed) {
            Ok(req) => worker.handle_request(req),
            Err(err) => WorkerResponse::error(String::new(), format!("Invalid request JSON: {err}")),
        };
        if let Ok(json) = serde_json::to_string(&resp) {
            let _ = writeln!(out, "{json}");
            let _ = out.flush();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ping_and_unknown_op_match_ndjson_contract() {
        let mut worker = TtsWorker::new(PathBuf::from("."));
        let ping_resp = worker.handle_request(WorkerRequest {
            id: "1".to_string(),
            op: "ping".to_string(),
            lang: None,
            text: None,
            voice: None,
            speed: None,
        });
        assert!(ping_resp.ok);
        assert_eq!(ping_resp.id, "1");
        assert_eq!(
            ping_resp.warmed,
            Some(serde_json::json!({ "en": false, "vi": false }))
        );

        let empty_resp = worker.handle_request(WorkerRequest {
            id: "2".to_string(),
            op: "speak".to_string(),
            lang: Some("en".to_string()),
            text: Some("   ".to_string()),
            voice: None,
            speed: None,
        });
        assert!(!empty_resp.ok);
        assert_eq!(empty_resp.error.as_deref(), Some("Empty text"));
    }
}
