use ring::{digest, hmac};

pub fn sha256_hex(data: &[u8]) -> String {
    to_hex_lower(digest::digest(&digest::SHA256, data).as_ref())
}

pub fn sha512_hex(data: &[u8]) -> String {
    to_hex_lower(digest::digest(&digest::SHA512, data).as_ref())
}

pub fn hmac_sha512_hex(key: &[u8], message: &[u8]) -> String {
    let key = hmac::Key::new(hmac::HMAC_SHA512, key);
    to_hex_lower(hmac::sign(&key, message).as_ref())
}

fn to_hex_lower(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}
