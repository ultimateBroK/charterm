//! Runtime `dlopen` FFI bindings for `libespeak-ng.so.1`.
#![allow(non_camel_case_types, dead_code)]

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_void};
use std::path::Path;
use std::ptr::{null, null_mut};

const RTLD_LAZY: c_int = 0x00001;
const RTLD_LOCAL: c_int = 0x00000;
const AUDIO_OUTPUT_SYNCHRONOUS: c_int = 2;
const ESPEAK_CHARS_UTF8: c_int = 1;
const ESPEAK_PHONEMES_IPA: c_int = 2;

extern "C" {
    fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
    fn dlclose(handle: *mut c_void) -> c_int;
    fn dlerror() -> *const c_char;
}

type FnEspeakInitialize =
    unsafe extern "C" fn(output: c_int, buflength: c_int, path: *const c_char, options: c_int) -> c_int;
type FnEspeakSetVoiceByName = unsafe extern "C" fn(name: *const c_char) -> c_int;
type FnEspeakTextToPhonemes =
    unsafe extern "C" fn(textptr: *mut *const c_void, textmode: c_int, phonememode: c_int) -> *const c_char;
type FnEspeakTerminate = unsafe extern "C" fn() -> c_int;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PhonemeClause {
    pub phonemes: String,
    pub terminator: String,
    pub end_of_sentence: bool,
}

pub struct EspeakEngine {
    lib: *mut c_void,
    set_voice: FnEspeakSetVoiceByName,
    text_to_phonemes: FnEspeakTextToPhonemes,
    terminate: Option<FnEspeakTerminate>,
}

unsafe impl Send for EspeakEngine {}

impl Drop for EspeakEngine {
    fn drop(&mut self) {
        if let Some(term) = self.terminate {
            unsafe {
                term();
            }
        }
        if !self.lib.is_null() {
            unsafe {
                dlclose(self.lib);
            }
        }
    }
}

fn find_espeak_candidates() -> Vec<String> {
    let mut out = Vec::new();
    if let Ok(explicit) = std::env::var("CHARTERM_ESPEAK_LIB") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            out.push(trimmed.to_string());
        }
    }
    for cand in [
        "libespeak-ng.so.1",
        "/usr/lib/libespeak-ng.so.1",
        "/usr/lib/x86_64-linux-gnu/libespeak-ng.so.1",
        "/usr/local/lib/libespeak-ng.so.1",
        "libespeak-ng.so",
    ] {
        out.push(cand.to_string());
    }
    out
}

fn find_espeak_data_path(cwd: &Path) -> Option<String> {
    if let Ok(explicit) = std::env::var("ESPEAK_DATA_PATH") {
        if Path::new(&explicit).exists() {
            return Some(explicit);
        }
    }
    let pixi_lib = cwd.join(".pixi/envs/default/lib");
    if let Ok(entries) = std::fs::read_dir(&pixi_lib) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with("python3.") {
                let candidate = entry.path().join("site-packages/piper/espeak-ng-data");
                if candidate.exists() {
                    return Some(candidate.to_string_lossy().into_owned());
                }
            }
        }
    }
    let candidates = [
        cwd.join(".pixi/envs/default/share/espeak-ng-data"),
        Path::new("/usr/lib/espeak-ng-data").to_path_buf(),
        Path::new("/usr/share/espeak-ng-data").to_path_buf(),
    ];
    for p in candidates {
        if p.exists() {
            return Some(p.to_string_lossy().into_owned());
        }
    }
    None
}

impl EspeakEngine {
    pub fn load(cwd: &Path) -> Result<Self, String> {
        let mut handle: *mut c_void = null_mut();
        let mut last_err = String::new();
        for cand in find_espeak_candidates() {
            let Ok(c_path) = CString::new(cand.as_str()) else {
                continue;
            };
            unsafe {
                let h = dlopen(c_path.as_ptr(), RTLD_LAZY | RTLD_LOCAL);
                if !h.is_null() {
                    handle = h;
                    break;
                }
                let err = dlerror();
                if !err.is_null() {
                    last_err = CStr::from_ptr(err).to_string_lossy().into_owned();
                }
            }
        }
        if handle.is_null() {
            return Err(format!(
                "libespeak-ng.so.1 not found (install espeak-ng or set CHARTERM_ESPEAK_LIB): {last_err}"
            ));
        }

        unsafe {
            let init_sym = CString::new("espeak_Initialize").map_err(|e| e.to_string())?;
            let voice_sym = CString::new("espeak_SetVoiceByName").map_err(|e| e.to_string())?;
            let phon_sym = CString::new("espeak_TextToPhonemes").map_err(|e| e.to_string())?;
            let term_sym = CString::new("espeak_Terminate").map_err(|e| e.to_string())?;

            let p_init = dlsym(handle, init_sym.as_ptr());
            let p_voice = dlsym(handle, voice_sym.as_ptr());
            let p_phon = dlsym(handle, phon_sym.as_ptr());
            let p_term = dlsym(handle, term_sym.as_ptr());
            if p_init.is_null() || p_voice.is_null() || p_phon.is_null() {
                dlclose(handle);
                return Err("Missing required symbols in libespeak-ng.so.1".to_string());
            }

            let init_fn: FnEspeakInitialize = std::mem::transmute(p_init);
            let set_voice: FnEspeakSetVoiceByName = std::mem::transmute(p_voice);
            let text_to_phonemes: FnEspeakTextToPhonemes = std::mem::transmute(p_phon);
            let terminate: Option<FnEspeakTerminate> = if p_term.is_null() {
                None
            } else {
                Some(std::mem::transmute(p_term))
            };

            let data_cstr = find_espeak_data_path(cwd).and_then(|s| CString::new(s).ok());
            let sr = init_fn(
                AUDIO_OUTPUT_SYNCHRONOUS,
                0,
                data_cstr.as_ref().map_or(null(), |c| c.as_ptr()),
                0,
            );
            if sr < 0 {
                dlclose(handle);
                return Err(format!("espeak_Initialize failed (code {sr})"));
            }

            Ok(Self {
                lib: handle,
                set_voice,
                text_to_phonemes,
                terminate,
            })
        }
    }

    pub fn phonemize_clauses(&self, voice: &str, text: &str) -> Result<Vec<PhonemeClause>, String> {
        let c_voice = CString::new(voice).map_err(|e| e.to_string())?;
        let rc = unsafe { (self.set_voice)(c_voice.as_ptr()) };
        if rc != 0 {
            return Err(format!("espeak_SetVoiceByName({voice}) failed (code {rc})"));
        }

        let trimmed = text.trim();
        if trimmed.is_empty() {
            return Ok(Vec::new());
        }

        let c_text = CString::new(trimmed.replace('\0', " ")).map_err(|e| e.to_string())?;
        let raw = c_text.as_bytes();
        let base = raw.as_ptr() as usize;
        let mut cursor: *const c_void = raw.as_ptr() as *const c_void;
        let mut clauses = Vec::new();

        while !cursor.is_null() {
            let prev = (cursor as usize).saturating_sub(base);
            if prev >= raw.len() {
                break;
            }
            let ph_ptr = unsafe {
                (self.text_to_phonemes)(&mut cursor, ESPEAK_CHARS_UTF8, ESPEAK_PHONEMES_IPA)
            };
            let is_eof = cursor.is_null();
            let next = if is_eof {
                raw.len()
            } else {
                (cursor as usize).saturating_sub(base).min(raw.len())
            };
            if !is_eof && next <= prev {
                break;
            }
            let consumed = String::from_utf8_lossy(&raw[prev..next]);
            let (terminator, end_of_sentence) = detect_clause_terminator(&consumed, is_eof);

            let phonemes = if ph_ptr.is_null() {
                String::new()
            } else {
                unsafe { CStr::from_ptr(ph_ptr) }
                    .to_string_lossy()
                    .into_owned()
            };
            if !phonemes.trim().is_empty() || !terminator.is_empty() {
                clauses.push(PhonemeClause {
                    phonemes,
                    terminator,
                    end_of_sentence,
                });
            }
        }

        Ok(clauses)
    }
}

/// Extract trailing clause punctuation from `espeak_TextToPhonemes` consumed slice.
/// When `is_eof` is false, espeak has queued the first char of the next word, so we
/// scan backwards past trailing non-whitespace/non-punct lookahead characters first.
pub(crate) fn detect_clause_terminator(consumed: &str, is_eof: bool) -> (String, bool) {
    let slice = if is_eof {
        consumed.trim_end()
    } else {
        let mut s = consumed;
        if let Some(ws_pos) = consumed.rfind(char::is_whitespace) {
            s = consumed[..ws_pos].trim_end();
        }
        s
    };

    if let Some(last_ch) = slice.chars().next_back() {
        match last_ch {
            '.' | '!' | '?' => (last_ch.to_string(), true),
            ',' | ':' | ';' => (last_ch.to_string(), false),
            _ => (String::new(), is_eof),
        }
    } else {
        (String::new(), is_eof)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_clause_terminators_from_lookahead_slices() {
        assert_eq!(
            detect_clause_terminator("Hello, w", false),
            (",".to_string(), false)
        );
        assert_eq!(
            detect_clause_terminator("orld! G", false),
            ("!".to_string(), true)
        );
        assert_eq!(
            detect_clause_terminator("old is up 2.5% today.", true),
            (".".to_string(), true)
        );
        assert_eq!(
            detect_clause_terminator("chào; t", false),
            (";".to_string(), false)
        );
    }
}
