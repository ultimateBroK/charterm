use charterm_curl::{request_bytes_blocking, HttpRequestOptions, LibCurlHttp};

const MAX_RESPONSE_BYTES: usize = 4 * 1024 * 1024;
const DEFAULT_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

pub struct CurlClient {
    headers: Vec<(String, String)>,
}

impl CurlClient {
    pub fn load() -> Result<Self, String> {
        let _ = LibCurlHttp::get()?;
        Ok(Self {
            headers: vec![(
                "Accept".to_string(),
                "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8".to_string(),
            )],
        })
    }

    pub fn get(&self, url: &str, timeout_ms: i64) -> Result<(u16, Vec<u8>), String> {
        let opts = HttpRequestOptions {
            url,
            method: "GET",
            headers: &self.headers,
            body: None,
            user_agent: DEFAULT_UA,
            timeout_ms: timeout_ms.clamp(500, 60_000),
            connect_timeout_ms: timeout_ms.clamp(500, 4_000),
            follow_redirects: true,
            max_redirs: 5,
            max_response_bytes: MAX_RESPONSE_BYTES,
            restrict_http_protocols: true,
        };
        request_bytes_blocking(&opts)
    }
}
