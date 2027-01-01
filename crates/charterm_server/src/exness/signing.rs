use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use chrono::Utc;
use ring::digest::{digest, SHA256};
use ring::signature::{Ed25519KeyPair, KeyPair};
use serde::Serialize;

/// RFC 8410 Ed25519 PKCS#8 v1 PrivateKeyInfo prefix for a raw 32-byte seed.
const ED25519_PKCS8_V1_PREFIX: [u8; 16] = [
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
];

pub const EMPTY_BODY_SHA256_B64URL: &str = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";

#[derive(Debug, Clone)]
pub struct ExnessSignedHeaders {
    pub api_key: String,
    pub idempotency_key: String,
    pub timestamp: String,
    pub sign_version: &'static str,
    pub data: String,
    pub sign: String,
}

#[derive(Serialize)]
struct ExnDataPayload<'a> {
    api_key: &'a str,
    idempotency_key: &'a str,
    timestamp: i64,
    sign_version: u8,
    method: &'a str,
    path: &'a str,
    body_hash: String,
}

pub struct ExnessSigner {
    api_key: String,
    key_pair: Ed25519KeyPair,
}

impl std::fmt::Debug for ExnessSigner {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("ExnessSigner")
            .field("api_key_masked", &crate::exness::config::mask_exness_key(&self.api_key))
            .finish()
    }
}

impl ExnessSigner {
    pub fn from_key_text(api_key: &str, private_key_text: &str) -> Result<Self, String> {
        let api_key = api_key.trim().to_string();
        if api_key.is_empty() {
            return Err("Exness API key cannot be empty".to_string());
        }
        let pk = private_key_text.trim();
        if pk.is_empty() {
            return Err("Exness private key cannot be empty".to_string());
        }

        let key_pair = if pk.contains("BEGIN PRIVATE KEY") {
            let der = decode_pem_block(pk)?;
            Ed25519KeyPair::from_pkcs8_maybe_unchecked(&der)
                .map_err(|e| format!("Invalid Ed25519 PKCS#8 PEM key: {e}"))?
        } else {
            let raw = decode_hex(pk)?;
            if raw.len() == 64 || raw.len() == 32 {
                let mut pkcs8 = Vec::with_capacity(48);
                pkcs8.extend_from_slice(&ED25519_PKCS8_V1_PREFIX);
                pkcs8.extend_from_slice(&raw[..32]);
                let kp = Ed25519KeyPair::from_pkcs8_maybe_unchecked(&pkcs8)
                    .map_err(|e| format!("Invalid Ed25519 hex seed: {e}"))?;
                if raw.len() == 64 && kp.public_key().as_ref() != &raw[32..64] {
                    return Err("Exness 64-byte hex key public part does not match seed".to_string());
                }
                kp
            } else {
                return Err(format!(
                    "Unsupported Exness private key length: expected 64 or 128 hex chars (or PKCS#8 PEM), got {} bytes",
                    raw.len()
                ));
            }
        };

        Ok(Self { api_key, key_pair })
    }

    pub fn api_key(&self) -> &str {
        &self.api_key
    }

    pub fn public_key_bytes(&self) -> &[u8] {
        self.key_pair.public_key().as_ref()
    }

    pub fn sign_request(
        &self,
        method: &str,
        path_with_query: &str,
        body: &[u8],
        idempotency_key: &str,
    ) -> ExnessSignedHeaders {
        self.sign_request_at(
            method,
            path_with_query,
            body,
            idempotency_key,
            Utc::now().timestamp_millis(),
        )
    }

    pub fn sign_request_at(
        &self,
        method: &str,
        path_with_query: &str,
        body: &[u8],
        idempotency_key: &str,
        timestamp_ms: i64,
    ) -> ExnessSignedHeaders {
        let method_upper = method.to_ascii_uppercase();
        let body_hash = if body.is_empty() {
            EMPTY_BODY_SHA256_B64URL.to_string()
        } else {
            URL_SAFE_NO_PAD.encode(digest(&SHA256, body).as_ref())
        };

        let payload = ExnDataPayload {
            api_key: &self.api_key,
            idempotency_key,
            timestamp: timestamp_ms,
            sign_version: 1,
            method: &method_upper,
            path: path_with_query,
            body_hash,
        };
        let payload_bytes = serde_json::to_vec(&payload).expect("serialize EXN-DATA payload");
        let data = URL_SAFE_NO_PAD.encode(&payload_bytes);
        // Exness verifies Ed25519 signature over the decoded JSON bytes, not the base64url string.
        let sig = self.key_pair.sign(&payload_bytes);
        let sign = URL_SAFE_NO_PAD.encode(sig.as_ref());

        ExnessSignedHeaders {
            api_key: self.api_key.clone(),
            idempotency_key: idempotency_key.to_string(),
            timestamp: timestamp_ms.to_string(),
            sign_version: "1",
            data,
            sign,
        }
    }
}

fn decode_hex(s: &str) -> Result<Vec<u8>, String> {
    let clean: String = s.chars().filter(|c| !c.is_whitespace()).collect();
    if clean.len() % 2 != 0 {
        return Err("Invalid hex private key: odd length".to_string());
    }
    let mut out = Vec::with_capacity(clean.len() / 2);
    let bytes = clean.as_bytes();
    for i in (0..bytes.len()).step_by(2) {
        let pair = std::str::from_utf8(&bytes[i..i + 2]).map_err(|_| "Invalid hex encoding")?;
        let val = u8::from_str_radix(pair, 16)
            .map_err(|_| format!("Invalid hex byte at position {i}"))?;
        out.push(val);
    }
    Ok(out)
}

fn decode_pem_block(pem: &str) -> Result<Vec<u8>, String> {
    let b64: String = pem
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with("-----"))
        .collect();
    STANDARD
        .decode(b64)
        .map_err(|e| format!("Invalid PEM base64: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use ring::rand::SystemRandom;
    use ring::signature::{UnparsedPublicKey, ED25519};

    #[test]
    fn signs_decoded_payload_and_verifies_empty_body_hash() {
        let rng = SystemRandom::new();
        let pkcs8 = Ed25519KeyPair::generate_pkcs8(&rng).unwrap();
        let kp = Ed25519KeyPair::from_pkcs8(pkcs8.as_ref()).unwrap();
        let pem = format!(
            "-----BEGIN PRIVATE KEY-----\n{}\n-----END PRIVATE KEY-----\n",
            STANDARD.encode(pkcs8.as_ref())
        );

        let signer = ExnessSigner::from_key_text("exnsk-test", &pem).unwrap();
        let headers = signer.sign_request_at(
            "GET",
            "/v1/trading/access-point?account_id=123456",
            b"",
            "",
            1_773_656_070_123,
        );
        assert_eq!(headers.api_key, "exnsk-test");
        assert_eq!(headers.idempotency_key, "");
        assert_eq!(headers.sign_version, "1");
        assert!(!headers.data.contains('='));
        assert!(!headers.sign.contains('='));

        let decoded = URL_SAFE_NO_PAD.decode(&headers.data).unwrap();
        let json: serde_json::Value = serde_json::from_slice(&decoded).unwrap();
        assert_eq!(json["body_hash"], EMPTY_BODY_SHA256_B64URL);
        assert_eq!(json["method"], "GET");
        assert_eq!(json["path"], "/v1/trading/access-point?account_id=123456");

        let sig = URL_SAFE_NO_PAD.decode(&headers.sign).unwrap();
        UnparsedPublicKey::new(&ED25519, kp.public_key().as_ref())
            .verify(&decoded, &sig)
            .expect("signature must verify over decoded EXN-DATA bytes");
    }

    #[test]
    fn supports_64_byte_seed_plus_pub_hex_format() {
        // RFC 8032 test vector 1 seed
        let seed_hex = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
        let pub_hex = "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
        let full = format!("{seed_hex}{pub_hex}");
        let signer = ExnessSigner::from_key_text("exnsk-vec", &full).unwrap();
        let headers = signer.sign_request_at("POST", "/v1/trading/accounts/1/positions", b"{}", "ord-12345", 100);
        let decoded = URL_SAFE_NO_PAD.decode(&headers.data).unwrap();
        let sig = URL_SAFE_NO_PAD.decode(&headers.sign).unwrap();
        UnparsedPublicKey::new(&ED25519, signer.public_key_bytes())
            .verify(&decoded, &sig)
            .expect("hex key signature must verify");
    }

    #[test]
    fn rejects_mismatched_64_byte_hex_pubkey() {
        let seed_hex = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
        let bad_pub = "00".repeat(32);
        let res = ExnessSigner::from_key_text("exnsk-bad", &format!("{seed_hex}{bad_pub}"));
        assert!(res.is_err());
    }
}
