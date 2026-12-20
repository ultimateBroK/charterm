//! Shared in-process `libcurl` dynamic FFI crate (`dlopen`) for HTTP and WebSocket clients.
//! Unifies loader, CA bundle detection, loopback `NO_PROXY`, RAII cleanup, and WS frame helpers
//! across `charterm_server`, `charterm_news`, and `charterm_ws_bridge`.
#![allow(non_camel_case_types)]

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_long, c_longlong, c_void};
use std::path::Path;
use std::ptr::{null, null_mut};
use std::sync::{Once, OnceLock};

const CURL_GLOBAL_DEFAULT: c_long = 3;
const ERROR_BUF_LEN: usize = 256;

pub const CURLOPT_WRITEDATA: c_int = 10001;
pub const CURLOPT_URL: c_int = 10002;
pub const CURLOPT_ERRORBUFFER: c_int = 10010;
pub const CURLOPT_POSTFIELDS: c_int = 10015;
pub const CURLOPT_USERAGENT: c_int = 10018;
pub const CURLOPT_HTTPHEADER: c_int = 10023;
pub const CURLOPT_CUSTOMREQUEST: c_int = 10036;
pub const CURLOPT_FOLLOWLOCATION: c_int = 52;
pub const CURLOPT_NOBODY: c_int = 44;
pub const CURLOPT_POSTFIELDSIZE: c_int = 60;
pub const CURLOPT_CAINFO: c_int = 10065;
pub const CURLOPT_MAXREDIRS: c_int = 68;
pub const CURLOPT_CONNECTTIMEOUT: c_int = 78;
pub const CURLOPT_NOSIGNAL: c_int = 99;
pub const CURLOPT_ACCEPT_ENCODING: c_int = 10102;
pub const CURLOPT_TIMEOUT: c_int = 13;
pub const CURLOPT_TIMEOUT_MS: c_int = 155;
pub const CURLOPT_CONNECTTIMEOUT_MS: c_int = 156;
pub const CURLOPT_PROTOCOLS: c_int = 181;
pub const CURLOPT_REDIR_PROTOCOLS: c_int = 182;
pub const CURLOPT_NOPROXY: c_int = 10177;
pub const CURLOPT_PROXY_CAINFO: c_int = 10246;
pub const CURLOPT_PROTOCOLS_STR: c_int = 10318;
pub const CURLOPT_REDIR_PROTOCOLS_STR: c_int = 10319;
pub const CURLOPT_WRITEFUNCTION: c_int = 20011;
pub const CURLOPT_MAXFILESIZE_LARGE: c_int = 30117;

pub const CURLPROTO_HTTP_AND_HTTPS: c_long = 1 | 2;
pub const CURLINFO_RESPONSE_CODE: c_int = 0x200002;
pub const CURLE_OK: c_int = 0;
pub const CURLE_AGAIN: c_int = 81;

#[cfg(unix)]
mod dynlib {
    use std::ffi::{CStr, CString};
    use std::os::raw::{c_char, c_int, c_void};

    const RTLD_NOW: c_int = 2;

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
        let cname = CString::new(name).map_err(|_| "Invalid library name".to_string())?;
        let handle = unsafe { dlopen(cname.as_ptr(), RTLD_NOW) };
        if handle.is_null() {
            let err = unsafe {
                let p = dlerror();
                if p.is_null() {
                    format!("dlopen({name}) returned null")
                } else {
                    CStr::from_ptr(p).to_string_lossy().into_owned()
                }
            };
            return Err(err);
        }
        Ok(handle)
    }

    pub unsafe fn sym<T>(handle: *mut c_void, name: &str) -> Result<T, String> {
        let cname = CString::new(name).map_err(|_| "Invalid symbol name".to_string())?;
        let ptr = dlsym(handle, cname.as_ptr());
        if ptr.is_null() {
            return Err(format!("Missing symbol {name} in libcurl"));
        }
        Ok(std::mem::transmute_copy(&ptr))
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            dlclose(handle);
        }
    }
}

#[cfg(windows)]
mod dynlib {
    use std::ffi::CString;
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
            return Err("Invalid library name containing NUL byte".to_string());
        }
        let wide: Vec<u16> = std::ffi::OsStr::new(name)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let flags = if name.contains('\\') || name.contains('/') {
            LOAD_WITH_ALTERED_SEARCH_PATH
        } else {
            0
        };
        let handle = unsafe { LoadLibraryExW(wide.as_ptr(), std::ptr::null_mut(), flags) };
        if handle.is_null() {
            let code = unsafe { GetLastError() };
            return Err(format!("LoadLibraryExW({name}) failed (Win32 error {code})"));
        }
        Ok(handle)
    }

    pub unsafe fn sym<T>(handle: *mut c_void, name: &str) -> Result<T, String> {
        let cname = CString::new(name).map_err(|_| "Invalid symbol name".to_string())?;
        let ptr = GetProcAddress(handle, cname.as_ptr());
        if ptr.is_null() {
            return Err(format!("Missing symbol {name} in libcurl"));
        }
        Ok(std::mem::transmute_copy(&ptr))
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            FreeLibrary(handle);
        }
    }
}

pub(crate) use dynlib::{close as dyn_close, open as dyn_open, sym as dyn_sym};

#[cfg(target_os = "windows")]
const LIBCURL_CANDIDATES: &[&str] = &["libcurl-x64.dll", "libcurl.dll"];
#[cfg(target_os = "macos")]
const LIBCURL_CANDIDATES: &[&str] = &["libcurl.4.dylib", "libcurl.dylib"];
#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
const LIBCURL_CANDIDATES: &[&str] = &["libcurl.so.4", "libcurl.so"];

pub(crate) fn libcurl_candidates_with_override(explicit: Option<&str>) -> Vec<String> {
    let mut out = Vec::new();
    if let Some(val) = explicit {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            out.push(trimmed.to_string());
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            for cand in LIBCURL_CANDIDATES {
                let sibling = dir.join(cand);
                if sibling.is_file() {
                    out.push(sibling.to_string_lossy().into_owned());
                }
            }
        }
    }
    for cand in LIBCURL_CANDIDATES {
        out.push((*cand).to_string());
    }
    out
}

pub(crate) fn libcurl_candidates() -> Vec<String> {
    let explicit = std::env::var("CHARTERM_CURL_LIB").ok();
    libcurl_candidates_with_override(explicit.as_deref())
}

static CURL_GLOBAL_INIT_ONCE: Once = Once::new();
static LIBCURL_HTTP: OnceLock<Result<LibCurlHttp, String>> = OnceLock::new();

pub struct LibCurlHttp {
    _handle: *mut c_void,
    global_init: unsafe extern "C" fn(c_long) -> c_int,
    easy_init: unsafe extern "C" fn() -> *mut c_void,
    easy_cleanup: unsafe extern "C" fn(*mut c_void),
    slist_append: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
    slist_free_all: unsafe extern "C" fn(*mut c_void),
    easy_setopt_ptr: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_setopt_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_setopt_i64: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_perform: unsafe extern "C" fn(*mut c_void) -> c_int,
    easy_getinfo_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_strerror: unsafe extern "C" fn(c_int) -> *const c_char,
    ca_bundle: Option<CString>,
    no_proxy: Option<CString>,
}

unsafe impl Send for LibCurlHttp {}
unsafe impl Sync for LibCurlHttp {}

pub fn find_ca_bundle() -> Option<CString> {
    for env_key in ["CURL_CA_BUNDLE", "SSL_CERT_FILE", "REQUESTS_CA_BUNDLE"] {
        if let Ok(val) = std::env::var(env_key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() && Path::new(trimmed).is_file() {
                if let Ok(cs) = CString::new(trimmed) {
                    return Some(cs);
                }
            }
        }
    }
    #[cfg(unix)]
    {
        const CA_PATHS: &[&str] = &[
            "/etc/ssl/certs/ca-certificates.crt",
            "/etc/pki/tls/certs/ca-bundle.crt",
            "/etc/ssl/cert.pem",
        ];
        for p in CA_PATHS {
            if Path::new(p).is_file() {
                if let Ok(cs) = CString::new(*p) {
                    return Some(cs);
                }
            }
        }
    }
    #[cfg(windows)]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                for name in ["curl-ca-bundle.crt", "cacert.pem"] {
                    let p = dir.join(name);
                    if p.is_file() {
                        if let Some(s) = p.to_str().filter(|s| s.is_ascii()) {
                            if let Ok(cs) = CString::new(s) {
                                return Some(cs);
                            }
                        }
                    }
                }
            }
        }
    }
    None
}

pub fn build_noproxy_cstr() -> Option<CString> {
    let mut list = std::env::var("NO_PROXY")
        .or_else(|_| std::env::var("no_proxy"))
        .unwrap_or_default();
    if list.trim() == "*" {
        return CString::new("*").ok();
    }
    for host in ["127.0.0.1", "localhost", "::1"] {
        if !list
            .split(',')
            .any(|p| p.trim().eq_ignore_ascii_case(host))
        {
            if !list.trim().is_empty() {
                list.push(',');
            }
            list.push_str(host);
        }
    }
    CString::new(list).ok()
}

impl LibCurlHttp {
    fn load() -> Result<Self, String> {
        let candidates = libcurl_candidates();
        let mut last_err = String::new();
        for cand in &candidates {
            let handle = match dyn_open(cand) {
                Ok(h) => h,
                Err(e) => {
                    last_err = e;
                    continue;
                }
            };
            unsafe {
                let loaded = (|| -> Result<Self, String> {
                    Ok(Self {
                        _handle: handle,
                        global_init: dyn_sym(handle, "curl_global_init")?,
                        easy_init: dyn_sym(handle, "curl_easy_init")?,
                        easy_cleanup: dyn_sym(handle, "curl_easy_cleanup")?,
                        slist_append: dyn_sym(handle, "curl_slist_append")?,
                        slist_free_all: dyn_sym(handle, "curl_slist_free_all")?,
                        easy_setopt_ptr: dyn_sym(handle, "curl_easy_setopt")?,
                        easy_setopt_long: dyn_sym(handle, "curl_easy_setopt")?,
                        easy_setopt_i64: dyn_sym(handle, "curl_easy_setopt")?,
                        easy_perform: dyn_sym(handle, "curl_easy_perform")?,
                        easy_getinfo_long: dyn_sym(handle, "curl_easy_getinfo")?,
                        easy_strerror: dyn_sym(handle, "curl_easy_strerror")?,
                        ca_bundle: find_ca_bundle(),
                        no_proxy: build_noproxy_cstr(),
                    })
                })();
                match loaded {
                    Ok(lib) => return Ok(lib),
                    Err(e) => {
                        last_err = e;
                        dyn_close(handle);
                        continue;
                    }
                }
            }
        }
        Err(format!(
            "libcurl shared library not found (tried {}; set CHARTERM_CURL_LIB): {last_err}",
            candidates.join(", ")
        ))
    }

    pub fn get() -> Result<&'static Self, String> {
        let res = LIBCURL_HTTP.get_or_init(|| {
            let lib = Self::load()?;
            let mut init_rc = CURLE_OK;
            CURL_GLOBAL_INIT_ONCE.call_once(|| unsafe {
                init_rc = (lib.global_init)(CURL_GLOBAL_DEFAULT);
            });
            if init_rc != CURLE_OK {
                return Err(format!("curl_global_init failed with code {init_rc}"));
            }
            Ok(lib)
        });
        match res {
            Ok(lib) => Ok(lib),
            Err(e) => Err(e.clone()),
        }
    }
}

struct WriteState {
    buf: Vec<u8>,
    max_bytes: usize,
}

unsafe extern "C" fn write_body_callback(
    ptr: *const c_void,
    size: usize,
    nmemb: usize,
    userdata: *mut c_void,
) -> usize {
    if ptr.is_null() || userdata.is_null() {
        return 0;
    }
    let Some(total) = size.checked_mul(nmemb) else {
        return 0;
    };
    if total == 0 {
        return 0;
    }
    let state = &mut *(userdata as *mut WriteState);
    if state.max_bytes > 0 && state.buf.len().saturating_add(total) > state.max_bytes {
        return 0;
    }
    if state.buf.try_reserve(total).is_err() {
        return 0;
    }
    let slice = std::slice::from_raw_parts(ptr as *const u8, total);
    state.buf.extend_from_slice(slice);
    total
}

struct CurlCleanup<'a> {
    lib: &'a LibCurlHttp,
    curl: *mut c_void,
    slist: *mut c_void,
}

impl Drop for CurlCleanup<'_> {
    fn drop(&mut self) {
        unsafe {
            if !self.curl.is_null() {
                (self.lib.easy_cleanup)(self.curl);
            }
            if !self.slist.is_null() {
                (self.lib.slist_free_all)(self.slist);
            }
        }
    }
}

unsafe fn check_setopt(lib: &LibCurlHttp, rc: c_int, option: &str) -> Result<(), String> {
    if rc == CURLE_OK {
        return Ok(());
    }
    let p = (lib.easy_strerror)(rc);
    let detail = if p.is_null() {
        format!("curl error {rc}")
    } else {
        CStr::from_ptr(p).to_string_lossy().into_owned()
    };
    Err(format!("libcurl setopt {option} failed ({rc}): {detail}"))
}

#[derive(Debug, Clone)]
pub struct HttpRequestOptions<'a> {
    pub url: &'a str,
    pub method: &'a str,
    pub headers: &'a [(String, String)],
    pub body: Option<&'a [u8]>,
    pub user_agent: &'a str,
    pub timeout_ms: i64,
    pub connect_timeout_ms: i64,
    pub follow_redirects: bool,
    pub max_redirs: i64,
    pub max_response_bytes: usize,
    pub restrict_http_protocols: bool,
}

pub fn request_bytes_blocking(opts: &HttpRequestOptions<'_>) -> Result<(u16, Vec<u8>), String> {
    if opts.restrict_http_protocols
        && !opts.url.starts_with("http://")
        && !opts.url.starts_with("https://")
    {
        return Err("Only http:// and https:// URLs are permitted".to_string());
    }
    let lib = LibCurlHttp::get()?;
    let url_cs =
        CString::new(opts.url).map_err(|_| "Invalid URL containing NUL byte".to_string())?;
    let method_upper = opts.method.trim().to_ascii_uppercase();
    let method_cs =
        CString::new(method_upper.as_str()).map_err(|_| "Invalid HTTP method".to_string())?;
    let ua_cs =
        CString::new(opts.user_agent).map_err(|_| "Invalid User-Agent header".to_string())?;
    let enc_cs = CString::new("").unwrap();
    let protos_cs = CString::new("http,https").unwrap();

    unsafe {
        // Declare buffers BEFORE CurlCleanup so easy_cleanup always runs before buffers drop.
        let mut errbuf = [0u8; ERROR_BUF_LEN];
        let mut write_state = WriteState {
            buf: Vec::with_capacity(8192),
            max_bytes: opts.max_response_bytes,
        };
        let mut header_cstrings: Vec<CString> = Vec::with_capacity(opts.headers.len() + 2);

        let curl = (lib.easy_init)();
        if curl.is_null() {
            return Err("curl_easy_init failed".into());
        }
        let mut cleanup = CurlCleanup {
            lib,
            curl,
            slist: null_mut(),
        };

        for (k, v) in opts.headers {
            if k.contains('\0')
                || k.contains('\r')
                || k.contains('\n')
                || v.contains('\0')
                || v.contains('\r')
                || v.contains('\n')
            {
                return Err("Invalid HTTP header containing NUL or CR/LF".to_string());
            }
            let cs = CString::new(format!("{k}: {v}"))
                .map_err(|_| "Invalid HTTP header containing NUL byte".to_string())?;
            let next = (lib.slist_append)(cleanup.slist, cs.as_ptr());
            if next.is_null() {
                return Err("curl_slist_append failed".into());
            }
            cleanup.slist = next;
            header_cstrings.push(cs);
        }

        check_setopt(lib, (lib.easy_setopt_ptr)(curl, CURLOPT_URL, url_cs.as_ptr()), "CURLOPT_URL")?;
        (lib.easy_setopt_ptr)(curl, CURLOPT_USERAGENT, ua_cs.as_ptr());
        (lib.easy_setopt_ptr)(curl, CURLOPT_ACCEPT_ENCODING, enc_cs.as_ptr());
        if let Some(ref ca) = lib.ca_bundle {
            (lib.easy_setopt_ptr)(curl, CURLOPT_CAINFO, ca.as_ptr());
        }
        if let Some(ref np) = lib.no_proxy {
            (lib.easy_setopt_ptr)(curl, CURLOPT_NOPROXY, np.as_ptr());
        }
        (lib.easy_setopt_ptr)(curl, CURLOPT_ERRORBUFFER, errbuf.as_mut_ptr());
        (lib.easy_setopt_long)(curl, CURLOPT_NOSIGNAL, 1 as c_long);
        (lib.easy_setopt_long)(
            curl,
            CURLOPT_TIMEOUT_MS,
            opts.timeout_ms.clamp(500, 120_000) as c_long,
        );
        (lib.easy_setopt_long)(
            curl,
            CURLOPT_CONNECTTIMEOUT_MS,
            opts.connect_timeout_ms.clamp(500, 30_000) as c_long,
        );

        if opts.follow_redirects {
            (lib.easy_setopt_long)(curl, CURLOPT_FOLLOWLOCATION, 1 as c_long);
            (lib.easy_setopt_long)(curl, CURLOPT_MAXREDIRS, opts.max_redirs.clamp(0, 10) as c_long);
        }
        if opts.restrict_http_protocols {
            (lib.easy_setopt_long)(curl, CURLOPT_PROTOCOLS, CURLPROTO_HTTP_AND_HTTPS);
            (lib.easy_setopt_long)(curl, CURLOPT_REDIR_PROTOCOLS, CURLPROTO_HTTP_AND_HTTPS);
            (lib.easy_setopt_ptr)(curl, CURLOPT_PROTOCOLS_STR, protos_cs.as_ptr());
            (lib.easy_setopt_ptr)(curl, CURLOPT_REDIR_PROTOCOLS_STR, protos_cs.as_ptr());
        }
        if opts.max_response_bytes > 0 {
            (lib.easy_setopt_i64)(
                curl,
                CURLOPT_MAXFILESIZE_LARGE,
                opts.max_response_bytes as c_longlong,
            );
        }

        check_setopt(
            lib,
            (lib.easy_setopt_ptr)(
                curl,
                CURLOPT_WRITEFUNCTION,
                write_body_callback as *const () as *const c_void,
            ),
            "CURLOPT_WRITEFUNCTION",
        )?;
        check_setopt(
            lib,
            (lib.easy_setopt_ptr)(
                curl,
                CURLOPT_WRITEDATA,
                (&mut write_state as *mut WriteState) as *const c_void,
            ),
            "CURLOPT_WRITEDATA",
        )?;

        if method_upper == "HEAD" {
            check_setopt(
                lib,
                (lib.easy_setopt_long)(curl, CURLOPT_NOBODY, 1 as c_long),
                "CURLOPT_NOBODY",
            )?;
        } else if method_upper != "GET" || opts.body.is_some() {
            check_setopt(
                lib,
                (lib.easy_setopt_ptr)(curl, CURLOPT_CUSTOMREQUEST, method_cs.as_ptr()),
                "CURLOPT_CUSTOMREQUEST",
            )?;
        }
        if let Some(b) = opts.body {
            check_setopt(
                lib,
                (lib.easy_setopt_ptr)(curl, CURLOPT_POSTFIELDS, b.as_ptr()),
                "CURLOPT_POSTFIELDS",
            )?;
            check_setopt(
                lib,
                (lib.easy_setopt_long)(curl, CURLOPT_POSTFIELDSIZE, b.len() as c_long),
                "CURLOPT_POSTFIELDSIZE",
            )?;
        } else if method_upper == "POST" {
            let cl = CString::new("Content-Length: 0").unwrap();
            let next = (lib.slist_append)(cleanup.slist, cl.as_ptr());
            if next.is_null() {
                return Err("curl_slist_append failed".into());
            }
            cleanup.slist = next;
            header_cstrings.push(cl);
            check_setopt(
                lib,
                (lib.easy_setopt_ptr)(curl, CURLOPT_POSTFIELDS, "".as_ptr()),
                "CURLOPT_POSTFIELDS",
            )?;
            check_setopt(
                lib,
                (lib.easy_setopt_long)(curl, CURLOPT_POSTFIELDSIZE, 0 as c_long),
                "CURLOPT_POSTFIELDSIZE",
            )?;
        }

        if !cleanup.slist.is_null() {
            check_setopt(
                lib,
                (lib.easy_setopt_ptr)(curl, CURLOPT_HTTPHEADER, cleanup.slist),
                "CURLOPT_HTTPHEADER",
            )?;
        } else {
            check_setopt(
                lib,
                (lib.easy_setopt_ptr)(curl, CURLOPT_HTTPHEADER, null::<c_void>()),
                "CURLOPT_HTTPHEADER",
            )?;
        }

        let rc = (lib.easy_perform)(curl);
        let mut code: c_long = 0;
        let _ = (lib.easy_getinfo_long)(curl, CURLINFO_RESPONSE_CODE, &mut code);
        drop(cleanup);

        if rc != CURLE_OK {
            let nul_pos = errbuf.iter().position(|&b| b == 0).unwrap_or(errbuf.len());
            let err_c = String::from_utf8_lossy(&errbuf[..nul_pos])
                .trim()
                .to_string();
            let detail = if err_c.is_empty() {
                let p = (lib.easy_strerror)(rc);
                if p.is_null() {
                    format!("curl error {rc}")
                } else {
                    CStr::from_ptr(p).to_string_lossy().into_owned()
                }
            } else {
                err_c
            };
            return Err(format!("libcurl error ({rc}): {detail}"));
        }

        let status = u16::try_from(code.clamp(0, u16::MAX as c_long)).unwrap_or(502);
        Ok((status, write_state.buf))
    }
}

pub fn request_text_blocking(
    url: &str,
    method: &str,
    headers: &[(String, String)],
    body: Option<&[u8]>,
    timeout_secs: i64,
) -> Result<(u16, String), String> {
    let opts = HttpRequestOptions {
        url,
        method,
        headers,
        body,
        user_agent: "curl/8.23.0",
        timeout_ms: timeout_secs.max(1).saturating_mul(1000),
        connect_timeout_ms: 5_000,
        follow_redirects: false,
        max_redirs: 0,
        max_response_bytes: 0,
        restrict_http_protocols: true,
    };
    let (status, bytes) = request_bytes_blocking(&opts)?;
    let text = String::from_utf8_lossy(&bytes).trim().to_string();
    Ok((status, text))
}

pub mod ws {
    use super::{
        dyn_close, dyn_open, dyn_sym, libcurl_candidates, CURL_GLOBAL_DEFAULT,
    };
    use std::ffi::CStr;
    use std::os::raw::{c_char, c_int, c_long, c_longlong, c_uint, c_void};
    use std::ptr;

    pub use super::{
        CURLE_AGAIN, CURLE_OK, CURLINFO_RESPONSE_CODE, CURLOPT_CAINFO, CURLOPT_CONNECTTIMEOUT,
        CURLOPT_ERRORBUFFER, CURLOPT_HTTPHEADER, CURLOPT_PROXY_CAINFO, CURLOPT_URL,
        CURLOPT_USERAGENT,
    };

    pub const CURLOPT_CONNECT_ONLY: c_int = 141;
    pub const CURLOPT_TCP_KEEPALIVE: c_int = 213;
    pub const CURLOPT_TCP_KEEPIDLE: c_int = 214;
    pub const CURLOPT_TCP_KEEPINTVL: c_int = 215;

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

    pub struct LibCurl {
        _handle: *mut c_void,
        pub easy_init: unsafe extern "C" fn() -> *mut c_void,
        pub easy_cleanup: unsafe extern "C" fn(*mut c_void),
        pub slist_append: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
        pub slist_free_all: unsafe extern "C" fn(*mut c_void),
        pub easy_setopt_ptr: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
        pub easy_setopt_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
        pub easy_perform: unsafe extern "C" fn(*mut c_void) -> c_int,
        pub easy_getinfo_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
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

    unsafe impl Send for LibCurl {}
    unsafe impl Sync for LibCurl {}

    impl Drop for LibCurl {
        fn drop(&mut self) {
            if !self._handle.is_null() {
                unsafe {
                    dyn_close(self._handle);
                }
                self._handle = ptr::null_mut();
            }
        }
    }

    impl LibCurl {
        pub fn load() -> Result<Self, String> {
            for cand in libcurl_candidates() {
                let Ok(handle) = dyn_open(&cand) else {
                    continue;
                };
                unsafe {
                    let loaded = (|| -> Result<(Self, unsafe extern "C" fn(c_long) -> c_int), String> {
                        let global_init = dyn_sym(handle, "curl_global_init")?;
                        let ws_recv = dyn_sym(handle, "curl_ws_recv")?;
                        let ws_send = dyn_sym(handle, "curl_ws_send")?;
                        let lib = Self {
                            _handle: handle,
                            easy_init: dyn_sym(handle, "curl_easy_init")?,
                            easy_cleanup: dyn_sym(handle, "curl_easy_cleanup")?,
                            slist_append: dyn_sym(handle, "curl_slist_append")?,
                            slist_free_all: dyn_sym(handle, "curl_slist_free_all")?,
                            easy_setopt_ptr: dyn_sym(handle, "curl_easy_setopt")?,
                            easy_setopt_long: dyn_sym(handle, "curl_easy_setopt")?,
                            easy_perform: dyn_sym(handle, "curl_easy_perform")?,
                            easy_getinfo_long: dyn_sym(handle, "curl_easy_getinfo")?,
                            easy_strerror: dyn_sym(handle, "curl_easy_strerror")?,
                            ws_recv,
                            ws_send,
                        };
                        Ok((lib, global_init))
                    })();
                    match loaded {
                        Ok((lib, global_init)) => {
                            // curl_global_init is reference-counted; initialize each loaded library
                            // handle independently in case WS picked a different DLL than HTTP.
                            let init_rc = global_init(CURL_GLOBAL_DEFAULT);
                            if init_rc != CURLE_OK {
                                drop(lib);
                                return Err(format!("curl_global_init failed with code {init_rc}"));
                            }
                            return Ok(lib);
                        }
                        Err(_) => {
                            dyn_close(handle);
                            continue;
                        }
                    }
                }
            }
            Err("libcurl with WebSocket support (curl_ws_recv) not available (set CHARTERM_CURL_LIB)".to_string())
        }

        /// Returns the human-readable libcurl error string for `code`.
        ///
        /// # Safety
        /// `self` must hold valid dynamically loaded `libcurl` function pointers (`_handle` still open).
        pub unsafe fn strerror(&self, code: c_int) -> String {
            let p = (self.easy_strerror)(code);
            if p.is_null() {
                return format!("curl error {code}");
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
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::time::Duration;

    fn spawn_loopback_server<F>(handler: F) -> (std::net::SocketAddr, std::thread::JoinHandle<()>)
    where
        F: FnOnce(std::net::TcpStream) + Send + 'static,
    {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = std::thread::spawn(move || {
            if let Ok((stream, _)) = listener.accept() {
                let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
                let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
                handler(stream);
            }
        });
        (addr, handle)
    }

    #[test]
    fn rejects_non_http_schemes_and_nul_bytes() {
        let file_res = request_text_blocking("file:///etc/passwd", "GET", &[], None, 2);
        assert!(file_res.is_err());
        assert!(file_res.unwrap_err().contains("Only http:// and https://"));

        let nul_res = request_text_blocking("http://127.0.0.1/\0bad", "GET", &[], None, 2);
        assert!(nul_res.is_err());
        assert!(nul_res.unwrap_err().contains("NUL"));
    }

    #[test]
    fn rejects_invalid_headers_with_crlf_or_nul() {
        let crlf_val = request_text_blocking(
            "http://127.0.0.1:9/unused",
            "GET",
            &[("X-Test".to_string(), "ok\r\nInjected: 1".to_string())],
            None,
            2,
        );
        assert!(crlf_val.is_err());
        assert!(crlf_val.unwrap_err().contains("CR/LF"));

        let lf_key = request_text_blocking(
            "http://127.0.0.1:9/unused",
            "GET",
            &[("X-Bad\nName".to_string(), "val".to_string())],
            None,
            2,
        );
        assert!(lf_key.is_err());
        assert!(lf_key.unwrap_err().contains("CR/LF"));

        let nul_hdr = request_text_blocking(
            "http://127.0.0.1:9/unused",
            "GET",
            &[("X-Null".to_string(), "a\0b".to_string())],
            None,
            2,
        );
        assert!(nul_hdr.is_err());
        assert!(nul_hdr.unwrap_err().contains("NUL"));
    }

    #[test]
    fn enforces_max_response_bytes_on_loopback_http() {
        let (addr, handle) = spawn_loopback_server(|mut stream| {
            let mut req_buf = [0u8; 1024];
            let _ = stream.read(&mut req_buf);
            let payload = "X".repeat(2048);
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                payload.len(),
                payload
            );
            let _ = stream.write_all(resp.as_bytes());
        });

        let opts = HttpRequestOptions {
            url: &format!("http://{addr}/big"),
            method: "GET",
            headers: &[],
            body: None,
            user_agent: "charterm-test",
            timeout_ms: 3_000,
            connect_timeout_ms: 2_000,
            follow_redirects: false,
            max_redirs: 0,
            max_response_bytes: 512,
            restrict_http_protocols: true,
        };
        let res = request_bytes_blocking(&opts);
        handle.join().unwrap();
        assert!(res.is_err(), "expected error when body exceeds max_response_bytes");
    }

    #[test]
    fn enforces_max_response_bytes_without_content_length_via_write_callback() {
        let (addr, handle) = spawn_loopback_server(|mut stream| {
            let mut req_buf = [0u8; 1024];
            let _ = stream.read(&mut req_buf);
            let payload = "Y".repeat(2048);
            let resp = format!("HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n{payload}");
            let _ = stream.write_all(resp.as_bytes());
        });

        let opts = HttpRequestOptions {
            url: &format!("http://{addr}/stream"),
            method: "GET",
            headers: &[],
            body: None,
            user_agent: "charterm-test",
            timeout_ms: 3_000,
            connect_timeout_ms: 2_000,
            follow_redirects: false,
            max_redirs: 0,
            max_response_bytes: 512,
            restrict_http_protocols: true,
        };
        let res = request_bytes_blocking(&opts);
        handle.join().unwrap();
        assert!(
            res.is_err(),
            "expected write_body_callback to abort when chunked/unbounded body exceeds max_response_bytes"
        );
    }

    #[test]
    fn head_request_completes_without_hanging_on_content_length() {
        let (addr, handle) = spawn_loopback_server(|mut stream| {
            let mut req_buf = [0u8; 1024];
            let n = stream.read(&mut req_buf).unwrap_or(0);
            let req = String::from_utf8_lossy(&req_buf[..n]);
            assert!(req.starts_with("HEAD /head "), "unexpected request: {req}");
            let resp = "HTTP/1.1 200 OK\r\nContent-Length: 4096\r\nConnection: close\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
        });

        let opts = HttpRequestOptions {
            url: &format!("http://{addr}/head"),
            method: "HEAD",
            headers: &[],
            body: None,
            user_agent: "charterm-test",
            timeout_ms: 2_000,
            connect_timeout_ms: 2_000,
            follow_redirects: false,
            max_redirs: 0,
            max_response_bytes: 0,
            restrict_http_protocols: true,
        };
        let (code, body) = request_bytes_blocking(&opts).unwrap();
        handle.join().unwrap();
        assert_eq!(code, 200);
        assert!(body.is_empty());
    }

    #[test]
    fn performs_loopback_get_and_ws_frame_accumulation() {
        let (addr, handle) = spawn_loopback_server(|mut stream| {
            let mut req_buf = [0u8; 1024];
            let _ = stream.read(&mut req_buf);
            let resp = "HTTP/1.1 200 OK\r\nContent-Length: 4\r\nConnection: close\r\n\r\npong";
            let _ = stream.write_all(resp.as_bytes());
        });

        let (code, body) =
            request_text_blocking(&format!("http://{addr}/ping"), "GET", &[], None, 3).unwrap();
        handle.join().unwrap();
        assert_eq!(code, 200);
        assert_eq!(body, "pong");

        let mut acc = ws::FrameAccumulator::default();
        assert_eq!(
            acc.push(ws::CURLWS_TEXT | ws::CURLWS_CONT, 5, b"{\"a\":"),
            ws::FrameAction::Continue
        );
        assert_eq!(acc.push(ws::CURLWS_PING, 0, b"hi"), ws::FrameAction::PingPong);
        assert_eq!(
            acc.push(ws::CURLWS_TEXT, 0, b"123}"),
            ws::FrameAction::Message("{\"a\":123}".to_string())
        );
        assert_eq!(ws::parse_close_frame(&[0x03, 0xE8, b'o', b'k']), (1000, "ok".to_string()));
    }

    #[test]
    fn collects_platform_libcurl_candidates_and_env_override() {
        let defaults = libcurl_candidates_with_override(None);
        assert!(!defaults.is_empty());
        if cfg!(target_os = "windows") {
            assert!(defaults.iter().any(|c| c == "libcurl.dll"));
        } else if cfg!(target_os = "macos") {
            assert!(defaults.iter().any(|c| c == "libcurl.4.dylib"));
        } else {
            assert!(defaults.iter().any(|c| c == "libcurl.so.4"));
        }

        let with_override = libcurl_candidates_with_override(Some("C:\\custom\\libcurl.dll"));
        assert_eq!(with_override[0], "C:\\custom\\libcurl.dll");
    }

    #[test]
    fn dyn_open_reports_error_for_missing_library() {
        let err = dyn_open("definitely_missing_charterm_lib_12345").unwrap_err();
        assert!(!err.is_empty());
    }
}
