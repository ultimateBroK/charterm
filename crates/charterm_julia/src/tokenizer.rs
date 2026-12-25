//! Pure-Rust Qwen3.5 ByteLevel BPE + NFC + AddedTokens tokenizer.
//! Matches `models/julia-2-flash/tokenizer/tokenizer.json` (`tokenizers` fast tokenizer)
//! with exact regex pre-tokenization:
//!   `(?i:'s|'t|'re|'ve|'m|'ll|'d)|[^\r\n\p{L}\p{N}]?[\p{L}\p{M}]+|\p{N}| ?[^\s\p{L}\p{M}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+`

use std::collections::HashMap;
use std::fs::File;
use std::io::BufReader;
use std::path::Path;

use icu_normalizer::ComposingNormalizerBorrowed;
use icu_properties::props::GeneralCategory;
use icu_properties::CodePointMapData;
use serde::Deserialize;

#[derive(Deserialize)]
struct AddedTokenJson {
    id: u32,
    content: String,
}

#[derive(Deserialize)]
struct ModelJson {
    vocab: HashMap<String, u32>,
    merges: Vec<MergeEntry>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum MergeEntry {
    Pair([String; 2]),
    Joined(String),
}

#[derive(Deserialize)]
struct TokenizerJson {
    #[serde(default)]
    added_tokens: Vec<AddedTokenJson>,
    model: ModelJson,
}

pub struct BpeTokenizer {
    vocab: HashMap<String, u32>,
    merges: HashMap<u64, u64>, // ((left << 32) | right) -> ((rank << 32) | merged_id)
    byte_to_unicode: [char; 256],
    added_tokens: Vec<(String, u32)>,
    added_first_byte: [bool; 256],
    gc: icu_properties::CodePointMapDataBorrowed<'static, GeneralCategory>,
    nfc: ComposingNormalizerBorrowed<'static>,
}

/// Standard GPT-2 / Qwen ByteLevel mapping from byte (0..256) to printable Unicode char.
fn build_byte_to_unicode() -> [char; 256] {
    let mut is_direct = [false; 256];
    for b in b'!'..=b'~' {
        is_direct[b as usize] = true;
    }
    for b in 0xA1u8..=0xACu8 {
        is_direct[b as usize] = true;
    }
    for b in 0xAEu8..=0xFFu8 {
        is_direct[b as usize] = true;
    }
    let mut table = ['\0'; 256];
    let mut extra = 256u32;
    for b in 0..256usize {
        if is_direct[b] {
            table[b] = char::from_u32(b as u32).unwrap();
        } else {
            table[b] = char::from_u32(extra).unwrap();
            extra += 1;
        }
    }
    table
}

impl BpeTokenizer {
    pub fn load(tokenizer_dir: &Path) -> Result<Self, String> {
        let tok_path = tokenizer_dir.join("tokenizer.json");
        let file = File::open(&tok_path)
            .map_err(|e| format!("Failed to open {}: {e}", tok_path.display()))?;
        let parsed: TokenizerJson = serde_json::from_reader(BufReader::new(file))
            .map_err(|e| format!("Failed to parse {}: {e}", tok_path.display()))?;

        let vocab = parsed.model.vocab;
        let mut merges = HashMap::with_capacity(parsed.model.merges.len());
        let mut merged_buf = String::with_capacity(64);
        for (rank, entry) in parsed.model.merges.iter().enumerate() {
            let (left, right): (&str, &str) = match entry {
                MergeEntry::Pair([l, r]) => (l.as_str(), r.as_str()),
                MergeEntry::Joined(s) => match s.split_once(' ') {
                    Some((l, r)) => (l, r),
                    None => continue,
                },
            };
            let Some(&lid) = vocab.get(left) else {
                continue;
            };
            let Some(&rid) = vocab.get(right) else {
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

        Ok(Self {
            vocab,
            merges,
            byte_to_unicode: build_byte_to_unicode(),
            added_tokens,
            added_first_byte,
            gc: CodePointMapData::<GeneralCategory>::new(),
            nfc: ComposingNormalizerBorrowed::new_nfc(),
        })
    }

    #[inline]
    fn is_letter(&self, ch: char) -> bool {
        matches!(
            self.gc.get(ch),
            GeneralCategory::UppercaseLetter
                | GeneralCategory::LowercaseLetter
                | GeneralCategory::TitlecaseLetter
                | GeneralCategory::ModifierLetter
                | GeneralCategory::OtherLetter
        )
    }

    #[inline]
    fn is_mark(&self, ch: char) -> bool {
        matches!(
            self.gc.get(ch),
            GeneralCategory::NonspacingMark
                | GeneralCategory::SpacingMark
                | GeneralCategory::EnclosingMark
        )
    }

    #[inline]
    fn is_number(&self, ch: char) -> bool {
        matches!(
            self.gc.get(ch),
            GeneralCategory::DecimalNumber
                | GeneralCategory::LetterNumber
                | GeneralCategory::OtherNumber
        )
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
                if let Some((tok_str, tok_id)) = self
                    .added_tokens
                    .iter()
                    .find(|(s, _)| tail.starts_with(s.as_str()))
                {
                    if i > seg_start {
                        self.encode_normal_segment(&text[seg_start..i], &mut out);
                    }
                    out.push(*tok_id);
                    i += tok_str.len();
                    seg_start = i;
                    continue;
                }
            }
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
        let norm = self.nfc.normalize(seg);
        let s = norm.as_ref();
        let mut i = 0usize;
        while i < s.len() {
            let end = self.match_piece_end(s, i);
            debug_assert!(end > i);
            self.encode_byte_level_bpe(&s[i..end], out);
            i = end;
        }
    }

    /// Exact hand-written matcher for:
    /// `(?i:'s|'t|'re|'ve|'m|'ll|'d)|[^\r\n\p{L}\p{N}]?[\p{L}\p{M}]+|\p{N}| ?[^\s\p{L}\p{M}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+`
    fn match_piece_end(&self, s: &str, start: usize) -> usize {
        let rest = &s[start..];
        let b = rest.as_bytes();

        // 1. (?i:'s|'t|'re|'ve|'m|'ll|'d)
        if b[0] == b'\'' && b.len() >= 2 {
            let c1 = b[1].to_ascii_lowercase();
            if c1 == b's' || c1 == b't' || c1 == b'm' || c1 == b'd' {
                return start + 2;
            }
            if b.len() >= 3 {
                let c2 = b[2].to_ascii_lowercase();
                if (c1 == b'r' && c2 == b'e')
                    || (c1 == b'v' && c2 == b'e')
                    || (c1 == b'l' && c2 == b'l')
                {
                    return start + 3;
                }
            }
        }

        let mut chars = rest.char_indices();
        let (_, ch0) = chars.next().unwrap();
        let c0_len = ch0.len_utf8();

        // 2. [^\r\n\p{L}\p{N}]?[\p{L}\p{M}]+
        if self.is_letter(ch0) || self.is_mark(ch0) {
            let mut end = c0_len;
            for (idx, ch) in chars {
                if self.is_letter(ch) || self.is_mark(ch) {
                    end = idx + ch.len_utf8();
                } else {
                    break;
                }
            }
            return start + end;
        }
        if ch0 != '\r' && ch0 != '\n' && !self.is_number(ch0) {
            if let Some((idx1, ch1)) = chars.next() {
                if self.is_letter(ch1) || self.is_mark(ch1) {
                    let mut end = idx1 + ch1.len_utf8();
                    for (idx, ch) in chars {
                        if self.is_letter(ch) || self.is_mark(ch) {
                            end = idx + ch.len_utf8();
                        } else {
                            break;
                        }
                    }
                    return start + end;
                }
            }
        }

        // 3. \p{N}
        if self.is_number(ch0) {
            return start + c0_len;
        }

        // 4.  ?[^\s\p{L}\p{M}\p{N}]+[\r\n]*
        let is_punct_other = |c: char| -> bool {
            !c.is_whitespace() && !self.is_letter(c) && !self.is_mark(c) && !self.is_number(c)
        };
        if is_punct_other(ch0) {
            let mut end = c0_len;
            let mut it = rest[c0_len..].char_indices();
            while let Some((off, ch)) = it.next() {
                if is_punct_other(ch) {
                    end = c0_len + off + ch.len_utf8();
                } else {
                    // consume trailing [\r\n]*
                    let mut p = c0_len + off;
                    while p < rest.len() && matches!(rest.as_bytes()[p], b'\r' | b'\n') {
                        p += 1;
                    }
                    return start + p;
                }
            }
            return start + end;
        }
        if ch0 == ' ' {
            if let Some(ch1) = rest[1..].chars().next() {
                if is_punct_other(ch1) {
                    let mut end = 1 + ch1.len_utf8();
                    let tail_start = end;
                    for (off, ch) in rest[tail_start..].char_indices() {
                        if is_punct_other(ch) {
                            end = tail_start + off + ch.len_utf8();
                        } else {
                            let mut p = tail_start + off;
                            while p < rest.len() && matches!(rest.as_bytes()[p], b'\r' | b'\n') {
                                p += 1;
                            }
                            return start + p;
                        }
                    }
                    return start + end;
                }
            }
        }

        // 5. \s*[\r\n]+ | \s+(?!\S) | \s+
        if ch0.is_whitespace() {
            let mut ws_end = c0_len;
            let mut last_nl_end = if matches!(ch0, '\r' | '\n') {
                c0_len
            } else {
                0
            };
            let mut prev_ws_start = 0usize;
            let mut cur_ws_start = 0usize;
            let mut hit_non_ws = false;

            for (idx, ch) in rest[c0_len..].char_indices() {
                let abs = c0_len + idx;
                if ch.is_whitespace() {
                    if matches!(ch, '\r' | '\n') {
                        last_nl_end = abs + ch.len_utf8();
                    }
                    prev_ws_start = cur_ws_start;
                    cur_ws_start = abs;
                    ws_end = abs + ch.len_utf8();
                } else {
                    hit_non_ws = true;
                    break;
                }
            }

            if last_nl_end > 0 {
                // \s*[\r\n]+
                return start + last_nl_end;
            }
            if hit_non_ws && ws_end > c0_len {
                // \s+(?!\S) -> leave the last whitespace char for the next match (e.g. ` ` before punct/word)
                let _ = prev_ws_start;
                return start + cur_ws_start;
            }
            return start + ws_end;
        }

        start + c0_len
    }

    fn encode_byte_level_bpe(&self, piece: &str, out: &mut Vec<u32>) {
        if piece.is_empty() {
            return;
        }
        // Map each raw UTF-8 byte through GPT-2 byte_to_unicode table into single-char symbol IDs
        let mut symbols: Vec<u32> = Vec::with_capacity(piece.len());
        let mut ch_buf = [0u8; 4];
        for &byte in piece.as_bytes() {
            let mapped = self.byte_to_unicode[byte as usize];
            let s = mapped.encode_utf8(&mut ch_buf);
            if let Some(&id) = self.vocab.get(s) {
                symbols.push(id);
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
