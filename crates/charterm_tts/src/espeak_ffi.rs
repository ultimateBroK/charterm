//! Runtime `dlopen` FFI bindings for `libespeak-ng.so.1`.
#![allow(non_camel_case_types, dead_code)]

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_void};
use std::path::Path;
use std::ptr::{null, null_mut};

const AUDIO_OUTPUT_SYNCHRONOUS: c_int = 2;
const ESPEAK_CHARS_UTF8: c_int = 1;
const ESPEAK_PHONEMES_IPA: c_int = 2;

#[cfg(unix)]
mod dynlib {
    use std::ffi::{CStr, CString};
    use std::os::raw::{c_char, c_int, c_void};

    const RTLD_LAZY: c_int = 0x00001;
    const RTLD_LOCAL: c_int = 0x00000;

    #[cfg(target_os = "linux")]
    #[link(name = "dl")]
    extern "C" {}

    extern "C" {
        fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
        fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
        fn dlclose(handle: *mut c_void) -> c_int;
        fn dlerror() -> *const c_char;
    }

    pub fn open(name: &str) -> Result<*mut c_void, String> {
        let c_path = CString::new(name).map_err(|_| "Invalid library path".to_string())?;
        let h = unsafe { dlopen(c_path.as_ptr(), RTLD_LAZY | RTLD_LOCAL) };
        if h.is_null() {
            let err = unsafe {
                let p = dlerror();
                if p.is_null() {
                    String::new()
                } else {
                    CStr::from_ptr(p).to_string_lossy().into_owned()
                }
            };
            return Err(err);
        }
        Ok(h)
    }

    pub unsafe fn sym(handle: *mut c_void, name: &str) -> Result<*mut c_void, String> {
        let cname = CString::new(name).map_err(|e| e.to_string())?;
        let p = dlsym(handle, cname.as_ptr());
        if p.is_null() {
            Err(format!("{name} symbol missing"))
        } else {
            Ok(p)
        }
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            dlclose(handle);
        }
    }
}

#[cfg(windows)]
mod dynlib {
    use std::ffi::{CString, OsStr};
    use std::os::raw::{c_char, c_void};
    use std::os::windows::ffi::OsStrExt;

    const LOAD_WITH_ALTERED_SEARCH_PATH: u32 = 0x0000_0008;

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryExW(
            lp_lib_file_name: *const u16,
            h_file: *mut c_void,
            dw_flags: u32,
        ) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const c_char) -> *mut c_void;
        fn FreeLibrary(h_lib_module: *mut c_void) -> i32;
        fn GetLastError() -> u32;
    }

    pub fn open(name: &str) -> Result<*mut c_void, String> {
        if name.contains('\0') {
            return Err("Invalid library path containing NUL byte".to_string());
        }
        let wide: Vec<u16> = OsStr::new(name)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let flags = if name.contains('\\') || name.contains('/') {
            LOAD_WITH_ALTERED_SEARCH_PATH
        } else {
            0
        };
        let h = unsafe { LoadLibraryExW(wide.as_ptr(), std::ptr::null_mut(), flags) };
        if h.is_null() {
            let code = unsafe { GetLastError() };
            return Err(format!("LoadLibraryExW({name}) failed (Win32 error {code})"));
        }
        Ok(h)
    }

    pub unsafe fn sym(handle: *mut c_void, name: &str) -> Result<*mut c_void, String> {
        let cname = CString::new(name).map_err(|e| e.to_string())?;
        let p = GetProcAddress(handle, cname.as_ptr());
        if p.is_null() {
            Err(format!("{name} symbol missing"))
        } else {
            Ok(p)
        }
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            FreeLibrary(handle);
        }
    }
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
                dynlib::close(self.lib);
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
    #[cfg(windows)]
    const CANDIDATES: &[&str] = &[
        "libespeak-ng.dll",
        "espeak-ng.dll",
        r"C:\Program Files\eSpeak NG\libespeak-ng.dll",
        r"C:\Program Files\eSpeak NG\espeak-ng.dll",
    ];
    #[cfg(not(windows))]
    const CANDIDATES: &[&str] = &[
        "libespeak-ng.so.1",
        "/usr/lib/libespeak-ng.so.1",
        "/usr/lib/x86_64-linux-gnu/libespeak-ng.so.1",
        "/usr/local/lib/libespeak-ng.so.1",
        "libespeak-ng.so",
    ];
    for cand in CANDIDATES {
        out.push((*cand).to_string());
    }
    out
}

fn find_espeak_data_path(_cwd: &Path) -> Option<String> {
    if let Ok(explicit) = std::env::var("ESPEAK_DATA_PATH") {
        if Path::new(&explicit).exists() {
            return Some(explicit);
        }
    }
    #[cfg(windows)]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let sibling = dir.join("espeak-ng-data");
                if sibling.exists() {
                    return Some(sibling.to_string_lossy().into_owned());
                }
            }
        }
        let default_dir = Path::new(r"C:\Program Files\eSpeak NG\espeak-ng-data");
        if default_dir.exists() {
            return Some(default_dir.to_string_lossy().into_owned());
        }
    }
    #[cfg(not(windows))]
    {
        let candidates = [
            Path::new("/usr/lib/espeak-ng-data"),
            Path::new("/usr/share/espeak-ng-data"),
            Path::new("/usr/lib/x86_64-linux-gnu/espeak-ng-data"),
            Path::new("/usr/local/share/espeak-ng-data"),
        ];
        for p in candidates {
            if p.exists() {
                return Some(p.to_string_lossy().into_owned());
            }
        }
    }
    None
}

impl EspeakEngine {
    pub fn load(cwd: &Path) -> Result<Self, String> {
        let mut handle: *mut c_void = null_mut();
        let mut last_err = String::new();
        for cand in find_espeak_candidates() {
            match dynlib::open(&cand) {
                Ok(h) => {
                    handle = h;
                    break;
                }
                Err(e) => last_err = e,
            }
        }
        if handle.is_null() {
            return Err(format!(
                "espeak-ng library not found (install espeak-ng or set CHARTERM_ESPEAK_LIB): {last_err}"
            ));
        }

        unsafe {
            let p_init = dynlib::sym(handle, "espeak_Initialize");
            let p_voice = dynlib::sym(handle, "espeak_SetVoiceByName");
            let p_phon = dynlib::sym(handle, "espeak_TextToPhonemes");
            let p_term = dynlib::sym(handle, "espeak_Terminate").ok();
            let (Ok(p_init), Ok(p_voice), Ok(p_phon)) = (p_init, p_voice, p_phon) else {
                dynlib::close(handle);
                return Err("Missing required symbols in espeak-ng library".to_string());
            };

            let init_fn: FnEspeakInitialize = std::mem::transmute(p_init);
            let set_voice: FnEspeakSetVoiceByName = std::mem::transmute(p_voice);
            let text_to_phonemes: FnEspeakTextToPhonemes = std::mem::transmute(p_phon);
            let terminate: Option<FnEspeakTerminate> = p_term.map(|p| std::mem::transmute(p));

            let data_cstr = find_espeak_data_path(cwd).and_then(|s| CString::new(s).ok());
            let sr = init_fn(
                AUDIO_OUTPUT_SYNCHRONOUS,
                0,
                data_cstr.as_ref().map_or(null(), |c| c.as_ptr()),
                0,
            );
            if sr < 0 {
                dynlib::close(handle);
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

    #[test]
    fn collects_espeak_candidates_for_current_platform() {
        let candidates = find_espeak_candidates();
        if cfg!(windows) {
            assert!(candidates.iter().any(|c| c.contains("espeak-ng.dll")));
        } else {
            assert!(candidates.iter().any(|c| c.contains("libespeak-ng")));
        }
    }
}
