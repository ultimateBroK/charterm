#[allow(unused_imports)]
pub use charterm_curl::ws::{
    make_close_payload, null_ptr, parse_close_frame, CurlWsFrame, FrameAccumulator, FrameAction,
    LibCurl, CURLE_AGAIN, CURLE_OK, CURLINFO_RESPONSE_CODE, CURLOPT_CAINFO,
    CURLOPT_CONNECTTIMEOUT, CURLOPT_CONNECT_ONLY, CURLOPT_ERRORBUFFER, CURLOPT_HTTPHEADER,
    CURLOPT_PROXY_CAINFO, CURLOPT_TCP_KEEPALIVE, CURLOPT_TCP_KEEPIDLE, CURLOPT_TCP_KEEPINTVL,
    CURLOPT_URL, CURLOPT_USERAGENT, CURLWS_CLOSE, CURLWS_CONT, CURLWS_PING, CURLWS_PONG,
    CURLWS_TEXT,
};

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
}
