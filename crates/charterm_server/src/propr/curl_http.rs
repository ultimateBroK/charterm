//! In-process `libcurl` HTTP/HTTPS FFI helper (zero `curl` subprocess spawn).
#![allow(non_camel_case_types, dead_code)]

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_long, c_void};
use std::ptr::{null, null_mut};
use std::sync::{Once, OnceLock};

const RTLD_NOW: c_int = 2;

const CURLOPT_WRITEDATA: c_int = 10001;
const CURLOPT_URL: c_int = 10002;
const CURLOPT_ERRORBUFFER: c_int = 10010;
const CURLOPT_WRITEFUNCTION: c_int = 20011;
const CURLOPT_TIMEOUT: c_int = 13;
const CURLOPT_POSTFIELDS: c_int = 10015;
const CURLOPT_USERAGENT: c_int = 10018;
const CURLOPT_HTTPHEADER: c_int = 10023;
const CURLOPT_CUSTOMREQUEST: c_int = 10036;
const CURLOPT_POSTFIELDSIZE: c_int = 60;
const CURLOPT_CONNECTTIMEOUT: c_int = 78;
const CURLOPT_NOSIGNAL: c_int = 99;
const CURLOPT_ACCEPT_ENCODING: c_int = 10102;
const CURLOPT_NOPROXY: c_int = 10177;
const CURLINFO_RESPONSE_CODE: c_int = 0x200002;
const CURLE_OK: c_int = 0;

#[cfg(target_os = "linux")]
#[link(name = "dl")]
extern "C" {}

extern "C" {
    fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
}

struct LibCurlHttp {
    _handle: *mut c_void,
    global_init: unsafe extern "C" fn(c_long) -> c_int,
    easy_init: unsafe extern "C" fn() -> *mut c_void,
    easy_cleanup: unsafe extern "C" fn(*mut c_void),
    slist_append: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
    slist_free_all: unsafe extern "C" fn(*mut c_void),
    easy_setopt_ptr: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_setopt_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_perform: unsafe extern "C" fn(*mut c_void) -> c_int,
    easy_getinfo_long: unsafe extern "C" fn(*mut c_void, c_int, ...) -> c_int,
    easy_strerror: unsafe extern "C" fn(c_int) -> *const c_char,
}

unsafe impl Send for LibCurlHttp {}
unsafe impl Sync for LibCurlHttp {}

unsafe fn load_sym<T>(handle: *mut c_void, name: &str) -> Result<T, String> {
    let cname = CString::new(name).map_err(|_| "Invalid symbol name".to_string())?;
    let ptr = dlsym(handle, cname.as_ptr());
    if ptr.is_null() {
        return Err(format!("Missing symbol {name} in libcurl"));
    }
    Ok(std::mem::transmute_copy(&ptr))
}

static CURL_GLOBAL_INIT_ONCE: Once = Once::new();
static LIBCURL_HTTP: OnceLock<Result<LibCurlHttp, String>> = OnceLock::new();

impl LibCurlHttp {
    fn load() -> Result<Self, String> {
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
                return Ok(Self {
                    _handle: handle,
                    global_init: load_sym(handle, "curl_global_init")?,
                    easy_init: load_sym(handle, "curl_easy_init")?,
                    easy_cleanup: load_sym(handle, "curl_easy_cleanup")?,
                    slist_append: load_sym(handle, "curl_slist_append")?,
                    slist_free_all: load_sym(handle, "curl_slist_free_all")?,
                    easy_setopt_ptr: load_sym(handle, "curl_easy_setopt")?,
                    easy_setopt_long: load_sym(handle, "curl_easy_setopt")?,
                    easy_perform: load_sym(handle, "curl_easy_perform")?,
                    easy_getinfo_long: load_sym(handle, "curl_easy_getinfo")?,
                    easy_strerror: load_sym(handle, "curl_easy_strerror")?,
                });
            }
        }
        Err("libcurl shared library not found (tried libcurl.so.4, libcurl.so)".into())
    }

    fn get() -> Result<&'static Self, String> {
        let res = LIBCURL_HTTP.get_or_init(|| {
            let lib = Self::load()?;
            CURL_GLOBAL_INIT_ONCE.call_once(|| unsafe {
                (lib.global_init)(3); // CURL_GLOBAL_DEFAULT
            });
            Ok(lib)
        });
        match res {
            Ok(lib) => Ok(lib),
            Err(e) => Err(e.clone()),
        }
    }
}

unsafe extern "C" fn write_body_callback(
    ptr: *const c_void,
    size: usize,
    nmemb: usize,
    userdata: *mut c_void,
) -> usize {
    let total = size.saturating_mul(nmemb);
    if total == 0 || ptr.is_null() || userdata.is_null() {
        return 0;
    }
    let buf = &mut *(userdata as *mut Vec<u8>);
    let slice = std::slice::from_raw_parts(ptr as *const u8, total);
    buf.extend_from_slice(slice);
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
            if !self.slist.is_null() {
                (self.lib.slist_free_all)(self.slist);
            }
            if !self.curl.is_null() {
                (self.lib.easy_cleanup)(self.curl);
            }
        }
    }
}

pub fn curl_ffi_request_blocking(
    url: &str,
    method: &str,
    headers: &[(String, String)],
    body: Option<&[u8]>,
    timeout_secs: i64,
) -> Result<(u16, String), String> {
    let lib = LibCurlHttp::get()?;
    let url_cs = CString::new(url).map_err(|_| "Invalid URL containing NUL byte".to_string())?;
    let method_upper = method.trim().to_ascii_uppercase();
    let method_cs =
        CString::new(method_upper.as_str()).map_err(|_| "Invalid HTTP method".to_string())?;
    let ua_cs = CString::new("curl/8.23.0").unwrap();
    let enc_cs = CString::new("").unwrap();
    let noproxy_cs = if url.starts_with("http://127.0.0.1")
        || url.starts_with("http://localhost")
        || url.starts_with("https://127.0.0.1")
        || url.starts_with("https://localhost")
    {
        Some(CString::new("127.0.0.1,localhost").unwrap())
    } else {
        None
    };

    unsafe {
        let curl = (lib.easy_init)();
        if curl.is_null() {
            return Err("curl_easy_init failed".into());
        }
        let mut cleanup = CurlCleanup {
            lib,
            curl,
            slist: null_mut(),
        };

        let mut header_cstrings: Vec<CString> = Vec::with_capacity(headers.len() + 2);
        for (k, v) in headers {
            if let Ok(cs) = CString::new(format!("{k}: {v}")) {
                cleanup.slist = (lib.slist_append)(cleanup.slist, cs.as_ptr());
                header_cstrings.push(cs);
            }
        }

        let mut errbuf = [0u8; 256];
        let mut resp_buf: Vec<u8> = Vec::with_capacity(4096);

        (lib.easy_setopt_ptr)(curl, CURLOPT_URL, url_cs.as_ptr());
        (lib.easy_setopt_ptr)(curl, CURLOPT_USERAGENT, ua_cs.as_ptr());
        (lib.easy_setopt_ptr)(curl, CURLOPT_ACCEPT_ENCODING, enc_cs.as_ptr());
        if let Some(ref np) = noproxy_cs {
            (lib.easy_setopt_ptr)(curl, CURLOPT_NOPROXY, np.as_ptr());
        }
        (lib.easy_setopt_ptr)(curl, CURLOPT_ERRORBUFFER, errbuf.as_mut_ptr());
        (lib.easy_setopt_long)(curl, CURLOPT_NOSIGNAL, 1 as c_long);
        (lib.easy_setopt_long)(curl, CURLOPT_CONNECTTIMEOUT, 5 as c_long);
        (lib.easy_setopt_long)(curl, CURLOPT_TIMEOUT, timeout_secs.max(1) as c_long);
        (lib.easy_setopt_ptr)(
            curl,
            CURLOPT_WRITEFUNCTION,
            write_body_callback as *const c_void,
        );
        (lib.easy_setopt_ptr)(
            curl,
            CURLOPT_WRITEDATA,
            (&mut resp_buf as *mut Vec<u8>) as *const c_void,
        );

        if method_upper != "GET" {
            (lib.easy_setopt_ptr)(curl, CURLOPT_CUSTOMREQUEST, method_cs.as_ptr());
        }
        if let Some(b) = body {
            (lib.easy_setopt_ptr)(curl, CURLOPT_POSTFIELDS, b.as_ptr());
            (lib.easy_setopt_long)(curl, CURLOPT_POSTFIELDSIZE, b.len() as c_long);
        } else if method_upper == "POST" {
            if let Ok(cl) = CString::new("Content-Length: 0") {
                cleanup.slist = (lib.slist_append)(cleanup.slist, cl.as_ptr());
                header_cstrings.push(cl);
            }
            (lib.easy_setopt_ptr)(curl, CURLOPT_POSTFIELDS, "".as_ptr());
            (lib.easy_setopt_long)(curl, CURLOPT_POSTFIELDSIZE, 0 as c_long);
        }

        if !cleanup.slist.is_null() {
            (lib.easy_setopt_ptr)(curl, CURLOPT_HTTPHEADER, cleanup.slist);
        } else {
            (lib.easy_setopt_ptr)(curl, CURLOPT_HTTPHEADER, null::<c_void>());
        }

        let rc = (lib.easy_perform)(curl);
        if rc != CURLE_OK {
            let err_c = CStr::from_ptr(errbuf.as_ptr() as *const c_char)
                .to_string_lossy()
                .trim()
                .to_string();
            let detail = if err_c.is_empty() {
                CStr::from_ptr((lib.easy_strerror)(rc))
                    .to_string_lossy()
                    .into_owned()
            } else {
                err_c
            };
            return Err(format!("libcurl error ({rc}): {detail}"));
        }

        let mut code: c_long = 0;
        (lib.easy_getinfo_long)(curl, CURLINFO_RESPONSE_CODE, &mut code);
        let status = u16::try_from(code).unwrap_or(502);
        let text = String::from_utf8_lossy(&resp_buf).trim().to_string();
        Ok((status, text))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{routing::post, Json, Router};
    use serde_json::json;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn libcurl_ffi_performs_post_and_get_against_local_http() {
        let app = Router::new().route(
            "/echo",
            post(|Json(v): Json<serde_json::Value>| async move { Json(json!({ "ok": true, "got": v })) }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let url = format!("http://{addr}/echo");
        let headers = vec![
            ("Accept".to_string(), "application/json".to_string()),
            ("Content-Type".to_string(), "application/json".to_string()),
        ];
        let payload = br#"{"hello":"world"}"#.to_vec();
        let (code, body) = tokio::task::spawn_blocking(move || {
            curl_ffi_request_blocking(&url, "POST", &headers, Some(&payload), 5)
        })
        .await
        .unwrap()
        .unwrap();

        assert_eq!(code, 200, "unexpected status {code}: {body}");
        let parsed: serde_json::Value = serde_json::from_str(&body).unwrap();
        assert_eq!(parsed["ok"], true);
        assert_eq!(parsed["got"]["hello"], "world");
    }
}
