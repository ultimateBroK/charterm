use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_long, c_longlong, c_uint, c_void};
use std::ptr;

pub const CURLOPT_URL: c_int = 10002;
pub const CURLOPT_ERRORBUFFER: c_int = 10010;
pub const CURLOPT_USERAGENT: c_int = 10018;
pub const CURLOPT_HTTPHEADER: c_int = 10023;
pub const CURLOPT_CAINFO: c_int = 10065;
pub const CURLOPT_CONNECTTIMEOUT: c_int = 78;
pub const CURLOPT_CONNECT_ONLY: c_int = 141;
pub const CURLOPT_TCP_KEEPALIVE: c_int = 213;
pub const CURLOPT_TCP_KEEPIDLE: c_int = 214;
pub const CURLOPT_TCP_KEEPINTVL: c_int = 215;
pub const CURLOPT_PROXY_CAINFO: c_int = 10246;
pub const CURLINFO_RESPONSE_CODE: c_int = 0x200002;

pub const CURLE_OK: c_int = 0;
pub const CURLE_AGAIN: c_int = 81;

pub const CURLWS_TEXT: c_int = 1 << 0;
#[allow(dead_code)]
pub const CURLWS_BINARY: c_int = 1 << 1;
pub const CURLWS_CONT: c_int = 1 << 2;
pub const CURLWS_CLOSE: c_int = 1 << 3;
pub const CURLWS_PING: c_int = 1 << 4;
pub const CURLWS_PONG: c_int = 1 << 6;

#[repr(C)]
pub struct CurlWsFrame {
    pub age: c_int,
    pub flags: c_int,
    pub offset: c_longlong,
    pub bytesleft: c_longlong,
    pub len: usize,
}

#[derive(Debug, PartialEq, Eq)]
pub enum FrameAction {
    Continue,
    PingPong,
    Close(u16, String),
    Message(String),
}

pub fn parse_close_frame(chunk: &[u8]) -> (u16, String) {
    if chunk.len() >= 2 {
        let code = u16::from_be_bytes([chunk[0], chunk[1]]);
        let reason = String::from_utf8_lossy(&chunk[2..]).into_owned();
        (code, reason)
    } else {
        (1000, String::new())
    }
}

#[derive(Default)]
pub struct FrameAccumulator {
    chunks: Vec<u8>,
}

impl FrameAccumulator {
    pub fn push(&mut self, flags: c_int, bytesleft: i64, chunk: &[u8]) -> FrameAction {
        if (flags & CURLWS_CLOSE) != 0 {
            let (code, reason) = parse_close_frame(chunk);
            return FrameAction::Close(code, reason);
        }
        if (flags & (CURLWS_PING | CURLWS_PONG)) != 0 {
            return FrameAction::PingPong;
        }
        if !chunk.is_empty() {
            self.chunks.extend_from_slice(chunk);
        }
        if (flags & CURLWS_CONT) == 0 && bytesleft == 0 {
            if (flags & CURLWS_TEXT) != 0 || !self.chunks.is_empty() {
                let text = String::from_utf8_lossy(&self.chunks).into_owned();
                self.chunks.clear();
                return FrameAction::Message(text);
            }
            self.chunks.clear();
        }
        FrameAction::Continue
    }
}

#[cfg(target_os = "linux")]
#[link(name = "dl")]
extern "C" {}

extern "C" {
    fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
}

const RTLD_NOW: c_int = 2;

pub struct LibCurl {
    _handle: *mut c_void,
    pub easy_init: unsafe extern "C" fn() -> *mut c_void,
    pub easy_cleanup: unsafe extern "C" fn(*mut c_void),
    pub slist_append: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
    pub slist_free_all: unsafe extern "C" fn(*mut c_void),
    pub easy_setopt_ptr: unsafe extern "C" fn(*mut c_void, c_int, *const c_void) -> c_int,
    pub easy_setopt_long: unsafe extern "C" fn(*mut c_void, c_int, c_long) -> c_int,
    pub easy_perform: unsafe extern "C" fn(*mut c_void) -> c_int,
    pub easy_getinfo_long: unsafe extern "C" fn(*mut c_void, c_int, *mut c_long) -> c_int,
    pub easy_strerror: unsafe extern "C" fn(c_int) -> *const c_char,
    pub ws_recv: unsafe extern "C" fn(
        *mut c_void,
        *mut c_void,
        usize,
        *mut usize,
        *mut *const CurlWsFrame,
    ) -> c_int,
    pub ws_send: unsafe extern "C" fn(
        *mut c_void,
        *const c_void,
        usize,
        *mut usize,
        c_longlong,
        c_uint,
    ) -> c_int,
}

unsafe fn load_sym<T>(handle: *mut c_void, name: &str) -> Result<T, String> {
    let cname = CString::new(name).map_err(|_| "Invalid symbol name".to_string())?;
    let ptr = dlsym(handle, cname.as_ptr());
    if ptr.is_null() {
        return Err(format!("Missing symbol {} in libcurl", name));
    }
    Ok(std::mem::transmute_copy(&ptr))
}

impl LibCurl {
    pub fn load() -> Result<Self, String> {
        #[cfg(target_os = "macos")]
        let candidates = ["libcurl.4.dylib", "libcurl.dylib"];
        #[cfg(not(target_os = "macos"))]
        let candidates = ["libcurl.so.4", "libcurl.so"];

        for cand in candidates {
            let Ok(cname) = CString::new(cand) else {
                continue;
            };
            let handle = unsafe { dlopen(cname.as_ptr(), RTLD_NOW) };
            if handle.is_null() {
                continue;
            }
            unsafe {
                let Ok(ws_recv) = load_sym(handle, "curl_ws_recv") else {
                    continue;
                };
                let Ok(ws_send) = load_sym(handle, "curl_ws_send") else {
                    continue;
                };
                return Ok(Self {
                    _handle: handle,
                    easy_init: load_sym(handle, "curl_easy_init")?,
                    easy_cleanup: load_sym(handle, "curl_easy_cleanup")?,
                    slist_append: load_sym(handle, "curl_slist_append")?,
                    slist_free_all: load_sym(handle, "curl_slist_free_all")?,
                    easy_setopt_ptr: load_sym(handle, "curl_easy_setopt")?,
                    easy_setopt_long: load_sym(handle, "curl_easy_setopt")?,
                    easy_perform: load_sym(handle, "curl_easy_perform")?,
                    easy_getinfo_long: load_sym(handle, "curl_easy_getinfo")?,
                    easy_strerror: load_sym(handle, "curl_easy_strerror")?,
                    ws_recv,
                    ws_send,
                });
            }
        }
        Err("libcurl with WebSocket support (curl_ws_recv) not available".to_string())
    }

    pub unsafe fn strerror(&self, code: c_int) -> String {
        let p = (self.easy_strerror)(code);
        if p.is_null() {
            return format!("curl error {}", code);
        }
        CStr::from_ptr(p).to_string_lossy().into_owned()
    }
}

pub fn make_close_payload(code: u16) -> [u8; 2] {
    code.to_be_bytes()
}

pub fn null_ptr() -> *mut c_void {
    ptr::null_mut()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reassembles_fragmented_text_frames_and_skips_ping_pong() {
        let mut acc = FrameAccumulator::default();
        assert_eq!(
            acc.push(CURLWS_TEXT | CURLWS_CONT, 5, b"{\"a\":"),
            FrameAction::Continue
        );
        assert_eq!(acc.push(CURLWS_PING, 0, b"hi"), FrameAction::PingPong);
        assert_eq!(
            acc.push(CURLWS_TEXT, 0, b"123}"),
            FrameAction::Message("{\"a\":123}".to_string())
        );
    }

    #[test]
    fn parses_close_frame_code_and_reason() {
        let mut payload = vec![0x03, 0xE8]; // 1000
        payload.extend_from_slice(b"normal");
        assert_eq!(parse_close_frame(&payload), (1000, "normal".to_string()));
        assert_eq!(parse_close_frame(b""), (1000, String::new()));
    }
}
