mod curl_ffi;

use curl_ffi::{
    make_close_payload, null_ptr, CurlWsFrame, FrameAccumulator, FrameAction, LibCurl,
    CURLE_AGAIN, CURLE_OK, CURLINFO_RESPONSE_CODE, CURLOPT_CAINFO, CURLOPT_CONNECTTIMEOUT,
    CURLOPT_CONNECT_ONLY, CURLOPT_ERRORBUFFER, CURLOPT_HTTPHEADER, CURLOPT_PROXY_CAINFO,
    CURLOPT_TCP_KEEPALIVE, CURLOPT_TCP_KEEPIDLE, CURLOPT_TCP_KEEPINTVL, CURLOPT_URL,
    CURLOPT_USERAGENT, CURLWS_CLOSE,
};
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;
use std::ffi::CString;
use std::io::{self, BufRead, Read, Write};
use std::os::raw::{c_long, c_void};
use std::path::Path;
use std::ptr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

#[derive(Deserialize)]
struct BridgeConfig {
    url: String,
    #[serde(default)]
    headers: HashMap<String, String>,
}

fn emit(val: serde_json::Value) {
    let mut out = io::stdout().lock();
    let _ = writeln!(out, "{}", val);
    let _ = out.flush();
}

fn resolve_ca_bundle() -> Option<String> {
    for key in ["CURL_CA_BUNDLE", "SSL_CERT_FILE", "REQUESTS_CA_BUNDLE"] {
        if let Ok(v) = std::env::var(key) {
            let trimmed = v.trim();
            if !trimmed.is_empty() && Path::new(trimmed).is_file() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn run() -> i32 {
    let mut raw_line = String::new();
    let stdin = io::stdin();
    let read_res = stdin.lock().read_line(&mut raw_line);
    if read_res.is_err() || raw_line.trim().is_empty() {
        emit(json!({ "type": "error", "message": "Missing WebSocket config on stdin" }));
        return 1;
    }

    let cfg: BridgeConfig = match serde_json::from_str(&raw_line) {
        Ok(c) => c,
        Err(e) => {
            emit(json!({ "type": "error", "message": format!("Invalid bridge config: {}", e) }));
            return 1;
        }
    };

    let curl_lib = match LibCurl::load() {
        Ok(lib) => lib,
        Err(e) => {
            emit(json!({ "type": "error", "message": e }));
            return 1;
        }
    };

    unsafe {
        let curl = (curl_lib.easy_init)();
        if curl.is_null() {
            emit(json!({ "type": "error", "message": "curl_easy_init failed" }));
            return 1;
        }

        let mut slist = null_ptr();
        let mut header_cstrings: Vec<CString> = Vec::new();
        let mut errbuf = [0u8; 256];

        let mut has_ua = false;
        for (k, v) in &cfg.headers {
            if v.is_empty() {
                continue;
            }
            if k.eq_ignore_ascii_case("user-agent") {
                has_ua = true;
            }
            let line = format!("{}: {}", k, v);
            if let Ok(cs) = CString::new(line) {
                slist = (curl_lib.slist_append)(slist, cs.as_ptr());
                header_cstrings.push(cs);
            }
        }

        let Ok(url_cs) = CString::new(cfg.url.as_str()) else {
            (curl_lib.slist_free_all)(slist);
            (curl_lib.easy_cleanup)(curl);
            emit(json!({ "type": "error", "message": "Invalid URL containing nul byte" }));
            return 1;
        };
        let ua_cs = CString::new("curl/8.23.0").unwrap();
        let ca_cs = resolve_ca_bundle().and_then(|s| CString::new(s).ok());

        (curl_lib.easy_setopt_ptr)(curl, CURLOPT_URL, url_cs.as_ptr() as *const c_void);
        if !has_ua {
            (curl_lib.easy_setopt_ptr)(curl, CURLOPT_USERAGENT, ua_cs.as_ptr() as *const c_void);
        }
        (curl_lib.easy_setopt_ptr)(curl, CURLOPT_ERRORBUFFER, errbuf.as_mut_ptr() as *const c_void);
        (curl_lib.easy_setopt_long)(curl, CURLOPT_CONNECTTIMEOUT, 10 as c_long);
        (curl_lib.easy_setopt_long)(curl, CURLOPT_CONNECT_ONLY, 2 as c_long);
        (curl_lib.easy_setopt_long)(curl, CURLOPT_TCP_KEEPALIVE, 1 as c_long);
        (curl_lib.easy_setopt_long)(curl, CURLOPT_TCP_KEEPIDLE, 30 as c_long);
        (curl_lib.easy_setopt_long)(curl, CURLOPT_TCP_KEEPINTVL, 10 as c_long);
        if let Some(ref ca) = ca_cs {
            (curl_lib.easy_setopt_ptr)(curl, CURLOPT_CAINFO, ca.as_ptr() as *const c_void);
            (curl_lib.easy_setopt_ptr)(curl, CURLOPT_PROXY_CAINFO, ca.as_ptr() as *const c_void);
        }
        if !slist.is_null() {
            (curl_lib.easy_setopt_ptr)(curl, CURLOPT_HTTPHEADER, slist as *const c_void);
        }

        let rc = (curl_lib.easy_perform)(curl);
        if rc != CURLE_OK {
            let mut status_code: c_long = 0;
            (curl_lib.easy_getinfo_long)(curl, CURLINFO_RESPONSE_CODE, &mut status_code as *mut c_long);
            let nul_pos = errbuf.iter().position(|&b| b == 0).unwrap_or(errbuf.len());
            let mut err_detail = String::from_utf8_lossy(&errbuf[..nul_pos]).trim().to_string();
            if err_detail.is_empty() {
                err_detail = curl_lib.strerror(rc);
            }
            emit(json!({
                "type": "error",
                "status": if status_code != 0 { Some(status_code) } else { None },
                "message": err_detail,
            }));
            emit(json!({ "type": "close", "code": 1006, "reason": err_detail }));
            if !slist.is_null() {
                (curl_lib.slist_free_all)(slist);
            }
            (curl_lib.easy_cleanup)(curl);
            return 1;
        }

        emit(json!({ "type": "open" }));

        let stop_flag = Arc::new(AtomicBool::new(false));
        let stop_watcher = Arc::clone(&stop_flag);
        thread::spawn(move || {
            let mut buf = [0u8; 64];
            let mut locked = io::stdin().lock();
            loop {
                match locked.read(&mut buf) {
                    Ok(0) | Err(_) => break,
                    Ok(_) => {}
                }
            }
            stop_watcher.store(true, Ordering::Release);
        });

        let mut recv_buf = vec![0u8; 65536];
        let mut rlen: usize = 0;
        let mut meta: *const CurlWsFrame = ptr::null();
        let mut acc = FrameAccumulator::default();

        while !stop_flag.load(Ordering::Acquire) {
            let rrc = (curl_lib.ws_recv)(
                curl,
                recv_buf.as_mut_ptr() as *mut _,
                recv_buf.len(),
                &mut rlen,
                &mut meta,
            );
            if rrc == CURLE_AGAIN {
                thread::sleep(Duration::from_millis(15));
                continue;
            }
            if rrc != CURLE_OK || meta.is_null() {
                let err_text = curl_lib.strerror(rrc);
                emit(json!({ "type": "close", "code": 1006, "reason": err_text }));
                break;
            }

            let frame = &*meta;
            let chunk = &recv_buf[..rlen.min(recv_buf.len())];
            match acc.push(frame.flags, frame.bytesleft as i64, chunk) {
                FrameAction::Continue | FrameAction::PingPong => {}
                FrameAction::Message(data) => {
                    emit(json!({ "type": "message", "data": data }));
                }
                FrameAction::Close(code, reason) => {
                    emit(json!({ "type": "close", "code": code, "reason": reason }));
                    break;
                }
            }
        }

        if stop_flag.load(Ordering::Acquire) {
            let mut sent: usize = 0;
            let close_payload = make_close_payload(1000);
            (curl_lib.ws_send)(
                curl,
                close_payload.as_ptr() as *const _,
                close_payload.len(),
                &mut sent,
                0,
                CURLWS_CLOSE as u32,
            );
            emit(json!({ "type": "close", "code": 1000, "reason": "charterm-idle" }));
        }

        let _ = &header_cstrings;
        if !slist.is_null() {
            (curl_lib.slist_free_all)(slist);
        }
        (curl_lib.easy_cleanup)(curl);
        0
    }
}

fn main() {
    std::process::exit(run());
}
