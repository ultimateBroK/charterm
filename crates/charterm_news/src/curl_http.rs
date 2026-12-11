use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_long, c_longlong, c_void};
use std::path::Path;
use std::sync::Once;

const CURL_GLOBAL_DEFAULT: c_long = 3;

const CURLOPT_WRITEDATA: c_int = 10001;
const CURLOPT_URL: c_int = 10002;
const CURLOPT_ERRORBUFFER: c_int = 10010;
const CURLOPT_USERAGENT: c_int = 10018;
const CURLOPT_HTTPHEADER: c_int = 10023;
const CURLOPT_FOLLOWLOCATION: c_int = 52;
const CURLOPT_CAINFO: c_int = 10065;
const CURLOPT_MAXREDIRS: c_int = 68;
const CURLOPT_NOSIGNAL: c_int = 99;
const CURLOPT_ACCEPT_ENCODING: c_int = 10102;
const CURLOPT_TIMEOUT_MS: c_int = 155;
const CURLOPT_CONNECTTIMEOUT_MS: c_int = 156;
const CURLOPT_PROTOCOLS: c_int = 181;
const CURLOPT_REDIR_PROTOCOLS: c_int = 182;
const CURLOPT_NOPROXY: c_int = 10177;
const CURLOPT_PROTOCOLS_STR: c_int = 10318;
const CURLOPT_REDIR_PROTOCOLS_STR: c_int = 10319;
const CURLOPT_WRITEFUNCTION: c_int = 20011;
const CURLOPT_MAXFILESIZE_LARGE: c_int = 30117;

const CURLPROTO_HTTP_AND_HTTPS: c_long = 1 | 2;
const CURLINFO_RESPONSE_CODE: c_int = 0x200002;
const CURLE_OK: c_int = 0;

const MAX_RESPONSE_BYTES: usize = 4 * 1024 * 1024;
const ERROR_BUF_LEN: usize = 256;

const DEFAULT_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

#[cfg(target_os = "linux")]
#[link(name = "dl")]
extern "C" {}

extern "C" {
    fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
    fn dlclose(handle: *mut c_void) -> c_int;
}

const RTLD_NOW: c_int = 2;

static CURL_INIT_ONCE: Once = Once::new();

pub struct CurlClient {
    _handle: *mut c_void,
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

// `libcurl` global init executes once on the loading thread and each `get()` creates an isolated easy handle.
unsafe impl Send for CurlClient {}
unsafe impl Sync for CurlClient {}

unsafe fn load_sym<T>(handle: *mut c_void, name: &str) -> Result<T, String> {
    let cname = CString::new(name).map_err(|_| "Invalid symbol name".to_string())?;
    let ptr = dlsym(handle, cname.as_ptr());
    if ptr.is_null() {
        return Err(format!("Missing symbol {} in libcurl", name));
    }
    Ok(std::mem::transmute_copy(&ptr))
}

fn find_ca_bundle() -> Option<CString> {
    for env_key in ["CURL_CA_BUNDLE", "SSL_CERT_FILE", "REQUESTS_CA_BUNDLE"] {
        if let Ok(val) = std::env::var(env_key) {
            if !val.trim().is_empty() && Path::new(&val).is_file() {
                if let Ok(cs) = CString::new(val) {
                    return Some(cs);
                }
            }
        }
    }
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
    None
}

fn build_noproxy_cstr() -> Option<CString> {
    let mut list = std::env::var("NO_PROXY")
        .or_else(|_| std::env::var("no_proxy"))
        .unwrap_or_default();
    if list.trim() == "*" {
        return CString::new("*").ok();
    }
    for host in ["127.0.0.1", "localhost", "::1"] {
        if !list.split(',').any(|p| p.trim().eq_ignore_ascii_case(host)) {
            if !list.trim().is_empty() {
                list.push(',');
            }
            list.push_str(host);
        }
    }
    CString::new(list).ok()
}

unsafe extern "C" fn write_callback(
    ptr: *const u8,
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
    let buf = &mut *(userdata as *mut Vec<u8>);
    if buf.len().saturating_add(total) > MAX_RESPONSE_BYTES {
        return 0;
    }
    let chunk = std::slice::from_raw_parts(ptr, total);
    buf.extend_from_slice(chunk);
    total
}

struct EasyGuard<'a> {
    curl: &'a CurlClient,
    easy: *mut c_void,
}

impl Drop for EasyGuard<'_> {
    fn drop(&mut self) {
        if !self.easy.is_null() {
            unsafe { (self.curl.easy_cleanup)(self.easy) };
        }
    }
}

struct SlistGuard<'a> {
    curl: &'a CurlClient,
    slist: *mut c_void,
}

impl Drop for SlistGuard<'_> {
    fn drop(&mut self) {
        if !self.slist.is_null() {
            unsafe { (self.curl.slist_free_all)(self.slist) };
        }
    }
}

impl CurlClient {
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
                let Ok(global_init) = load_sym::<unsafe extern "C" fn(c_long) -> c_int>(
                    handle,
                    "curl_global_init",
                ) else {
                    dlclose(handle);
                    continue;
                };
                let Ok(easy_init) = load_sym(handle, "curl_easy_init") else {
                    dlclose(handle);
                    continue;
                };
                let mut init_rc = CURLE_OK;
                CURL_INIT_ONCE.call_once(|| {
                    init_rc = global_init(CURL_GLOBAL_DEFAULT);
                });
                if init_rc != CURLE_OK {
                    dlclose(handle);
                    return Err(format!("curl_global_init failed with code {}", init_rc));
                }

                let load_all = (|| -> Result<Self, String> {
                    Ok(Self {
                        _handle: handle,
                        easy_init,
                        easy_cleanup: load_sym(handle, "curl_easy_cleanup")?,
                        slist_append: load_sym(handle, "curl_slist_append")?,
                        slist_free_all: load_sym(handle, "curl_slist_free_all")?,
                        easy_setopt_ptr: load_sym(handle, "curl_easy_setopt")?,
                        easy_setopt_long: load_sym(handle, "curl_easy_setopt")?,
                        easy_setopt_i64: load_sym(handle, "curl_easy_setopt")?,
                        easy_perform: load_sym(handle, "curl_easy_perform")?,
                        easy_getinfo_long: load_sym(handle, "curl_easy_getinfo")?,
                        easy_strerror: load_sym(handle, "curl_easy_strerror")?,
                        ca_bundle: find_ca_bundle(),
                        no_proxy: build_noproxy_cstr(),
                    })
                })();

                match load_all {
                    Ok(client) => return Ok(client),
                    Err(_) => {
                        dlclose(handle);
                        continue;
                    }
                }
            }
        }
        Err("libcurl shared library not found".to_string())
    }

    pub fn get(&self, url: &str, timeout_ms: i64) -> Result<(u16, Vec<u8>), String> {
        if !url.starts_with("http://") && !url.starts_with("https://") {
            return Err("Only http:// and https:// URLs are permitted".to_string());
        }
        let c_url = CString::new(url).map_err(|_| "Invalid URL containing NUL".to_string())?;
        let c_ua = CString::new(DEFAULT_UA).map_err(|_| "Invalid UA".to_string())?;
        let c_enc = CString::new("").map_err(|_| "Invalid encoding".to_string())?;
        let c_protos = CString::new("http,https").map_err(|_| "Invalid protocols".to_string())?;
        let c_accept = CString::new(
            "Accept: application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
        )
        .map_err(|_| "Invalid accept header".to_string())?;

        unsafe {
            // Declare slist, body, and err_buf BEFORE easy_guard so easy_cleanup ALWAYS runs before buffers drop.
            let mut body: Vec<u8> = Vec::with_capacity(8192);
            let mut err_buf = [0u8; ERROR_BUF_LEN];
            let mut slist = std::ptr::null_mut();
            slist = (self.slist_append)(slist, c_accept.as_ptr());
            let _slist_guard = SlistGuard { curl: self, slist };

            let easy_raw = (self.easy_init)();
            if easy_raw.is_null() {
                return Err("curl_easy_init returned null".to_string());
            }
            let easy_guard = EasyGuard {
                curl: self,
                easy: easy_raw,
            };

            let safe_timeout = timeout_ms.clamp(500, 60_000) as c_long;
            let safe_connect = timeout_ms.clamp(500, 4_000) as c_long;

            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_URL, c_url.as_ptr());
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_USERAGENT, c_ua.as_ptr());
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_ACCEPT_ENCODING, c_enc.as_ptr());
            if !slist.is_null() {
                (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_HTTPHEADER, slist);
            }
            if let Some(ref ca) = self.ca_bundle {
                (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_CAINFO, ca.as_ptr());
            }
            if let Some(ref np) = self.no_proxy {
                (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_NOPROXY, np.as_ptr());
            }
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_ERRORBUFFER, err_buf.as_mut_ptr());
            (self.easy_setopt_long)(easy_guard.easy, CURLOPT_NOSIGNAL, 1 as c_long);
            (self.easy_setopt_long)(easy_guard.easy, CURLOPT_FOLLOWLOCATION, 1 as c_long);
            (self.easy_setopt_long)(easy_guard.easy, CURLOPT_MAXREDIRS, 5 as c_long);
            (self.easy_setopt_long)(
                easy_guard.easy,
                CURLOPT_PROTOCOLS,
                CURLPROTO_HTTP_AND_HTTPS,
            );
            (self.easy_setopt_long)(
                easy_guard.easy,
                CURLOPT_REDIR_PROTOCOLS,
                CURLPROTO_HTTP_AND_HTTPS,
            );
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_PROTOCOLS_STR, c_protos.as_ptr());
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_REDIR_PROTOCOLS_STR, c_protos.as_ptr());
            (self.easy_setopt_long)(easy_guard.easy, CURLOPT_TIMEOUT_MS, safe_timeout);
            (self.easy_setopt_long)(easy_guard.easy, CURLOPT_CONNECTTIMEOUT_MS, safe_connect);
            (self.easy_setopt_i64)(
                easy_guard.easy,
                CURLOPT_MAXFILESIZE_LARGE,
                MAX_RESPONSE_BYTES as c_longlong,
            );
            let write_fn_ptr = write_callback as *const () as *mut c_void;
            (self.easy_setopt_ptr)(easy_guard.easy, CURLOPT_WRITEFUNCTION, write_fn_ptr);
            (self.easy_setopt_ptr)(
                easy_guard.easy,
                CURLOPT_WRITEDATA,
                (&mut body as *mut Vec<u8>) as *mut c_void,
            );

            let rc = (self.easy_perform)(easy_guard.easy);
            let mut status_code: c_long = 0;
            let _ = (self.easy_getinfo_long)(
                easy_guard.easy,
                CURLINFO_RESPONSE_CODE,
                &mut status_code as *mut c_long,
            );
            drop(easy_guard);

            if rc != CURLE_OK {
                let nul_pos = err_buf.iter().position(|&b| b == 0).unwrap_or(err_buf.len());
                let err_detail = String::from_utf8_lossy(&err_buf[..nul_pos])
                    .trim()
                    .to_string();
                let msg = if !err_detail.is_empty() {
                    err_detail
                } else {
                    let p = (self.easy_strerror)(rc);
                    if p.is_null() {
                        format!("curl error {}", rc)
                    } else {
                        CStr::from_ptr(p).to_string_lossy().into_owned()
                    }
                };
                return Err(msg);
            }

            let code_u16 = u16::try_from(status_code.clamp(0, u16::MAX as c_long)).unwrap_or(0);
            Ok((code_u16, body))
        }
    }
}
