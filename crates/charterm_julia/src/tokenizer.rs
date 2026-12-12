//! Fast HuggingFace `tokenizer.json` BPE + Metaspace + AddedTokens encoder.
//! Matches `models/julia-1/tokenizer/tokenizer.json` (`AutoTokenizer`) 100% token-for-token.

use std::collections::HashMap;
use std::fs::File;
use std::io::BufReader;
use std::path::Path;

use serde::Deserialize;

pub const EOS_TOKEN_ID: u32 = 1;
pub const BOS_TOKEN_ID: u32 = 2;
pub const UNK_TOKEN_ID: u32 = 3;
pub const MASK_TOKEN_ID: u32 = 4;

#[derive(Deserialize)]
struct AddedTokenJson {
    id: u32,
    content: String,
}

#[derive(Deserialize)]
struct ModelJson {
    vocab: HashMap<String, u32>,
    merges: Vec<[String; 2]>,
}

#[derive(Deserialize)]
struct TokenizerJson {
    #[serde(default)]
    added_tokens: Vec<AddedTokenJson>,
    model: ModelJson,
}

#[derive(Deserialize)]
struct TokenizerConfigJson {
    #[serde(default)]
    mask_token: Option<String>,
}

pub struct BpeTokenizer {
    vocab: HashMap<String, u32>,
    merges: HashMap<u64, u64>, // ((left << 32) | right) -> ((rank << 32) | merged_id)
    byte_tokens: [u32; 256],
    added_tokens: Vec<(String, u32)>,
    added_first_byte: [bool; 256],
    pub cls_id: u32,
    pub sep_id: u32,
    pub mask_id: u32,
    pub mask_str: String,
}

impl BpeTokenizer {
    pub fn load(tokenizer_dir: &Path) -> Result<Self, String> {
        let tok_path = tokenizer_dir.join("tokenizer.json");
        let file = File::open(&tok_path)
            .map_err(|e| format!("Failed to open {}: {e}", tok_path.display()))?;
        let parsed: TokenizerJson = serde_json::from_reader(BufReader::new(file))
            .map_err(|e| format!("Failed to parse {}: {e}", tok_path.display()))?;

        let cfg_path = tokenizer_dir.join("tokenizer_config.json");
        let mask_str = if cfg_path.exists() {
            let raw = std::fs::read_to_string(&cfg_path).unwrap_or_default();
            serde_json::from_str::<TokenizerConfigJson>(&raw)
                .ok()
                .and_then(|c| c.mask_token)
                .unwrap_or_else(|| "<mask>".to_string())
        } else {
            "<mask>".to_string()
        };

        let vocab = parsed.model.vocab;
        let mut merges = HashMap::with_capacity(parsed.model.merges.len());
        let mut merged_buf = String::with_capacity(64);
        for (rank, [left, right]) in parsed.model.merges.iter().enumerate() {
            let Some(&lid) = vocab.get(left.as_str()) else {
                continue;
            };
            let Some(&rid) = vocab.get(right.as_str()) else {
                continue;
            };
            merged_buf.clear();
            merged_buf.push_str(left);
            merged_buf.push_str(right);
            let Some(&mid) = vocab.get(merged_buf.as_str()) else {
                continue;
            };
            let key = ((lid as u64) << 32) | (rid as u64);
            let val = ((rank as u64) << 32) | (mid as u64);
            merges.insert(key, val);
        }

        let mut byte_tokens = [UNK_TOKEN_ID; 256];
        for b in 0..=255u8 {
            let label = format!("<0x{:02X}>", b);
            if let Some(&id) = vocab.get(&label) {
                byte_tokens[b as usize] = id;
            }
        }

        // Longest-first added_tokens matching HuggingFace added_tokens trie matcher
        let mut added_tokens: Vec<(String, u32)> = parsed
            .added_tokens
            .into_iter()
            .filter(|t| !t.content.is_empty())
            .map(|t| (t.content, t.id))
            .collect();
        added_tokens.sort_by(|a, b| b.0.len().cmp(&a.0.len()).then_with(|| a.1.cmp(&b.1)));

        let mut added_first_byte = [false; 256];
        for (s, _) in &added_tokens {
            if let Some(&b) = s.as_bytes().first() {
                added_first_byte[b as usize] = true;
            }
        }

        let eos_id = vocab.get("<eos>").copied().unwrap_or(EOS_TOKEN_ID);
        let bos_id = vocab.get("<bos>").copied().unwrap_or(BOS_TOKEN_ID);
        let mask_id = vocab.get(&mask_str).copied().unwrap_or(MASK_TOKEN_ID);

        Ok(Self {
            vocab,
            merges,
            byte_tokens,
            added_tokens,
            added_first_byte,
            cls_id: bos_id, // tokenizer_config.json specifies cls_token="<bos>" (2), sep_token="<eos>" (1)
            sep_id: eos_id,
            mask_id,
            mask_str,
        })
    }

    pub fn clean_mask(&self, text: &str) -> String {
        text.replace(&self.mask_str, " ")
    }

    pub fn encode_no_special(&self, text: &str) -> Vec<u32> {
        if text.is_empty() {
            return Vec::new();
        }
        let mut out = Vec::with_capacity(text.len() / 3 + 4);
        let bytes = text.as_bytes();
        let mut i = 0usize;
        let mut seg_start = 0usize;

        while i < bytes.len() {
            let b = bytes[i];
            if self.added_first_byte[b as usize] {
                let tail = &text[i..];
                if let Some((tok_str, tok_id)) = self.added_tokens.iter().find(|(s, _)| tail.starts_with(s.as_str())) {
                    if i > seg_start {
                        self.encode_normal_segment(&text[seg_start..i], &mut out);
                    }
                    out.push(*tok_id);
                    i += tok_str.len();
                    seg_start = i;
                    continue;
                }
            }
            // Advance by UTF-8 char boundary
            let ch_len = text[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            i += ch_len;
        }

        if seg_start < bytes.len() {
            self.encode_normal_segment(&text[seg_start..], &mut out);
        }
        out
    }

    fn encode_normal_segment(&self, seg: &str, out: &mut Vec<u32>) {
        if seg.is_empty() {
            return;
        }
        // Normalizer: Replace(" ", "▁")
        let replaced = seg.replace(' ', "\u{2581}");
        // Metaspace(prepend_scheme="always", split=true)
        let prefixed = if replaced.starts_with('\u{2581}') {
            replaced
        } else {
            let mut s = String::with_capacity(replaced.len() + 3);
            s.push('\u{2581}');
            s.push_str(&replaced);
            s
        };

        // Split before each '▁' after index 0
        let mut chunk_start = 0usize;
        for (idx, ch) in prefixed.char_indices() {
            if idx > 0 && ch == '\u{2581}' {
                self.encode_bpe_word(&prefixed[chunk_start..idx], out);
                chunk_start = idx;
            }
        }
        if chunk_start < prefixed.len() {
            self.encode_bpe_word(&prefixed[chunk_start..], out);
        }
    }

    fn encode_bpe_word(&self, word: &str, out: &mut Vec<u32>) {
        if word.is_empty() {
            return;
        }

        let mut symbols: Vec<u32> = Vec::with_capacity(word.len());
        let mut ch_buf = [0u8; 4];
        for ch in word.chars() {
            let s = ch.encode_utf8(&mut ch_buf);
            if let Some(&id) = self.vocab.get(s) {
                symbols.push(id);
            } else {
                for &byte in s.as_bytes() {
                    symbols.push(self.byte_tokens[byte as usize]);
                }
            }
        }

        while symbols.len() >= 2 {
            let mut best_rank = u32::MAX;
            let mut best_left = 0u32;
            let mut best_right = 0u32;
            let mut best_merged = 0u32;

            for w in symbols.windows(2) {
                let key = ((w[0] as u64) << 32) | (w[1] as u64);
                if let Some(&val) = self.merges.get(&key) {
                    let rank = (val >> 32) as u32;
                    if rank < best_rank {
                        best_rank = rank;
                        best_left = w[0];
                        best_right = w[1];
                        best_merged = val as u32;
                    }
                }
            }

            if best_rank == u32::MAX {
                break;
            }

            let mut next_syms = Vec::with_capacity(symbols.len());
            let mut idx = 0usize;
            while idx < symbols.len() {
                if idx + 1 < symbols.len()
                    && symbols[idx] == best_left
                    && symbols[idx + 1] == best_right
                {
                    next_syms.push(best_merged);
                    idx += 2;
                } else {
                    next_syms.push(symbols[idx]);
                    idx += 1;
                }
            }
            symbols = next_syms;
        }

        out.extend_from_slice(&symbols);
    }
}
