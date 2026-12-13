//! Phoneme tokenization, sentence chunking, and ID framing for Kokoro-82M & Piper VITS.

use crate::espeak_ffi::PhonemeClause;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};

pub const KOKORO_SAMPLE_RATE: u32 = 24_000;
pub const KOKORO_MAX_PHONEME_LEN: usize = 510;

/// Exact 114-entry vocab from `kokoro_onnx/config.json`.
pub fn kokoro_vocab_id(ch: char) -> Option<i64> {
    let id = match ch {
        ';' => 1,
        ':' => 2,
        ',' => 3,
        '.' => 4,
        '!' => 5,
        '?' => 6,
        '—' => 9,
        '…' => 10,
        '"' => 11,
        '(' => 12,
        ')' => 13,
        '“' => 14,
        '”' => 15,
        ' ' => 16,
        '\u{0303}' => 17,
        'ʣ' => 18,
        'ʥ' => 19,
        'ʦ' => 20,
        'ʨ' => 21,
        'ᵝ' => 22,
        'ꭧ' => 23,
        'A' => 24,
        'I' => 25,
        'O' => 31,
        'Q' => 33,
        'S' => 35,
        'T' => 36,
        'W' => 39,
        'Y' => 41,
        'ᵊ' => 42,
        'a' => 43,
        'b' => 44,
        'c' => 45,
        'd' => 46,
        'e' => 47,
        'f' => 48,
        'h' => 50,
        'i' => 51,
        'j' => 52,
        'k' => 53,
        'l' => 54,
        'm' => 55,
        'n' => 56,
        'o' => 57,
        'p' => 58,
        'q' => 59,
        'r' => 60,
        's' => 61,
        't' => 62,
        'u' => 63,
        'v' => 64,
        'w' => 65,
        'x' => 66,
        'y' => 67,
        'z' => 68,
        'ɑ' => 69,
        'ɐ' => 70,
        'ɒ' => 71,
        'æ' => 72,
        'β' => 75,
        'ɔ' => 76,
        'ɕ' => 77,
        'ç' => 78,
        'ɖ' => 80,
        'ð' => 81,
        'ʤ' => 82,
        'ə' => 83,
        'ɚ' => 85,
        'ɛ' => 86,
        'ɜ' => 87,
        'ɟ' => 90,
        'ɡ' => 92,
        'ɥ' => 99,
        'ɨ' => 101,
        'ɪ' => 102,
        'ʝ' => 103,
        'ɯ' => 110,
        'ɰ' => 111,
        'ŋ' => 112,
        'ɳ' => 113,
        'ɲ' => 114,
        'ɴ' => 115,
        'ø' => 116,
        'ɸ' => 118,
        'θ' => 119,
        'œ' => 120,
        'ɹ' => 123,
        'ɾ' => 125,
        'ɻ' => 126,
        'ʁ' => 128,
        'ɽ' => 129,
        'ʂ' => 130,
        'ʃ' => 131,
        'ʈ' => 132,
        'ʧ' => 133,
        'ʊ' => 135,
        'ʋ' => 136,
        'ʌ' => 138,
        'ɣ' => 139,
        'ɤ' => 140,
        'χ' => 142,
        'ʎ' => 143,
        'ʒ' => 147,
        'ʔ' => 148,
        'ˈ' => 156,
        'ˌ' => 157,
        'ː' => 158,
        'ʰ' => 162,
        'ʲ' => 164,
        '↓' => 169,
        '→' => 171,
        '↗' => 172,
        '↘' => 173,
        'ᵻ' => 177,
        _ => return None,
    };
    Some(id)
}

pub fn format_kokoro_phonemes(clauses: &[PhonemeClause]) -> String {
    let mut raw = String::new();
    for (idx, cl) in clauses.iter().enumerate() {
        let cleaned = strip_parenthesized_lang_tags(&cl.phonemes);
        let piece = cleaned.trim();
        if piece.is_empty() && cl.terminator.is_empty() {
            continue;
        }
        if idx > 0 && !raw.is_empty() && !raw.ends_with(' ') {
            raw.push(' ');
        }
        raw.push_str(piece);
        raw.push_str(&cl.terminator);
    }

    let collapsed = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed
        .chars()
        .filter(|&c| kokoro_vocab_id(c).is_some())
        .collect::<String>()
        .trim()
        .to_string()
}

pub fn tokenize_kokoro(phonemes: &str) -> Vec<i64> {
    phonemes
        .chars()
        .filter_map(kokoro_vocab_id)
        .take(KOKORO_MAX_PHONEME_LEN)
        .collect()
}

/// Split phonemes into evenly sized batches of at most `max_len` chars.
pub fn split_kokoro_phonemes(phonemes: &str, max_len: usize) -> Vec<String> {
    let atoms = kokoro_atoms(phonemes.trim(), max_len);
    if atoms.is_empty() {
        return Vec::new();
    }
    let lengths: Vec<usize> = atoms.iter().map(|a| a.chars().count()).collect();
    let fewest = pack_atoms(&lengths, max_len).len();
    let mut low = lengths.iter().copied().max().unwrap_or(1);
    let mut high = max_len.max(low);

    while low < high {
        let mid = (low + high) / 2;
        if pack_atoms(&lengths, mid).len() <= fewest {
            high = mid;
        } else {
            low = mid + 1;
        }
    }

    pack_atoms(&lengths, low)
        .into_iter()
        .map(|(s, e)| atoms[s..e].join(" "))
        .collect()
}

fn kokoro_atoms(phonemes: &str, max_len: usize) -> Vec<String> {
    let mut out = Vec::new();
    for word in phonemes.split_whitespace() {
        let char_count = word.chars().count();
        if char_count <= max_len {
            out.push(word.to_string());
        } else {
            let mut cur = String::new();
            let mut cnt = 0usize;
            for ch in word.chars() {
                cur.push(ch);
                cnt += 1;
                if cnt >= max_len {
                    out.push(std::mem::take(&mut cur));
                    cnt = 0;
                }
            }
            if !cur.is_empty() {
                out.push(cur);
            }
        }
    }
    out
}

fn pack_atoms(lengths: &[usize], limit: usize) -> Vec<(usize, usize)> {
    let mut ranges = Vec::new();
    let mut start = 0usize;
    let mut cur_len = 0usize;
    for (i, &len) in lengths.iter().enumerate() {
        let add = if i == start { len } else { len + 1 };
        if i > start && cur_len + add > limit {
            ranges.push((start, i));
            start = i;
            cur_len = len;
        } else {
            cur_len += add;
        }
    }
    if start < lengths.len() {
        ranges.push((start, lengths.len()));
    }
    ranges
}

pub fn kokoro_pause_after(phonemes: &str, sentence_pause: f32, clause_pause: f32) -> f32 {
    match phonemes.trim_end().chars().next_back() {
        Some('.' | '!' | '?' | '…') => sentence_pause,
        Some(',' | ':' | ';' | '—') => clause_pause,
        _ => 0.0,
    }
}

#[derive(Debug, Deserialize)]
pub struct PiperAudioConfig {
    pub sample_rate: u32,
}

#[derive(Debug, Deserialize)]
pub struct PiperEspeakConfig {
    pub voice: String,
}

#[derive(Debug, Deserialize)]
pub struct PiperInferenceConfig {
    pub noise_scale: f32,
    pub length_scale: f32,
    pub noise_w: f32,
}

#[derive(Debug, Deserialize)]
pub struct PiperModelConfig {
    pub audio: PiperAudioConfig,
    pub espeak: PiperEspeakConfig,
    pub inference: PiperInferenceConfig,
    pub phoneme_id_map: HashMap<String, Vec<i64>>,
    #[serde(default)]
    pub vowel_clusters: Vec<Vec<String>>,
}

impl PiperModelConfig {
    pub fn from_json_bytes(raw: &[u8]) -> Result<Self, String> {
        serde_json::from_slice(raw).map_err(|e| format!("Invalid Piper JSON config: {e}"))
    }

    pub fn encode_clauses(&self, clauses: &[PhonemeClause]) -> Vec<Vec<i64>> {
        let clusters: HashSet<Vec<String>> = self.vowel_clusters.iter().cloned().collect();
        let max_cluster_len = clusters.iter().map(|c| c.len()).max().unwrap_or(0);

        let mut sentences = Vec::new();
        let mut current: Vec<String> = Vec::new();

        for cl in clauses {
            let mut s = strip_parenthesized_lang_tags(&cl.phonemes);
            s.push_str(&cl.terminator);
            if matches!(cl.terminator.as_str(), "," | ":" | ";") {
                s.push(' ');
            }

            for ch in s.chars() {
                push_nfd_ipa(ch, &mut current);
            }

            if cl.end_of_sentence && !current.is_empty() {
                let merged = merge_vowel_clusters(&current, &clusters, max_cluster_len);
                sentences.push(self.phonemes_to_ids(&merged));
                current.clear();
            }
        }

        if !current.is_empty() {
            let merged = merge_vowel_clusters(&current, &clusters, max_cluster_len);
            sentences.push(self.phonemes_to_ids(&merged));
        }

        sentences
    }

    fn phonemes_to_ids(&self, phonemes: &[String]) -> Vec<i64> {
        let bos = self.phoneme_id_map.get("^").map(|v| v.as_slice()).unwrap_or(&[1]);
        let pad = self.phoneme_id_map.get("_").map(|v| v.as_slice()).unwrap_or(&[0]);
        let eos = self.phoneme_id_map.get("$").map(|v| v.as_slice()).unwrap_or(&[2]);

        let mut ids = Vec::with_capacity(phonemes.len() * 2 + 4);
        ids.extend_from_slice(bos);
        ids.extend_from_slice(pad);

        for ph in phonemes {
            if let Some(mapped) = self.phoneme_id_map.get(ph.as_str()) {
                ids.extend_from_slice(mapped);
                ids.extend_from_slice(pad);
            }
        }

        ids.extend_from_slice(eos);
        ids
    }
}

fn strip_parenthesized_lang_tags(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let chars: Vec<char> = s.chars().collect();
    let mut i = 0usize;
    while i < chars.len() {
        if chars[i] == '(' {
            if let Some(rel_end) = chars[i + 1..].iter().position(|&c| c == ')') {
                if rel_end > 0 {
                    i += rel_end + 2;
                    continue;
                }
            }
        }
        out.push(chars[i]);
        i += 1;
    }
    out
}

fn merge_vowel_clusters(
    phones: &[String],
    clusters: &HashSet<Vec<String>>,
    max_len: usize,
) -> Vec<String> {
    if clusters.is_empty() || max_len < 2 {
        return phones.to_vec();
    }
    let mut out = Vec::with_capacity(phones.len());
    let mut i = 0usize;
    while i < phones.len() {
        let mut matched: Option<usize> = None;
        let bound = max_len.min(phones.len() - i);
        for n in (2..=bound).rev() {
            let cand = phones[i..i + n].to_vec();
            if clusters.contains(&cand) {
                matched = Some(n);
                break;
            }
        }
        if let Some(len) = matched {
            out.push(phones[i..i + len].concat());
            i += len;
        } else {
            out.push(phones[i].clone());
            i += 1;
        }
    }
    out
}

/// Canonical NFD decomposition for precomposed characters that can appear in IPA/espeak output.
fn push_nfd_ipa(ch: char, out: &mut Vec<String>) {
    match ch {
        'ç' => {
            out.push("c".to_string());
            out.push("\u{0327}".to_string());
        }
        'ã' => {
            out.push("a".to_string());
            out.push("\u{0303}".to_string());
        }
        'ẽ' => {
            out.push("e".to_string());
            out.push("\u{0303}".to_string());
        }
        'ĩ' => {
            out.push("i".to_string());
            out.push("\u{0303}".to_string());
        }
        'õ' => {
            out.push("o".to_string());
            out.push("\u{0303}".to_string());
        }
        'ũ' => {
            out.push("u".to_string());
            out.push("\u{0303}".to_string());
        }
        'å' => {
            out.push("a".to_string());
            out.push("\u{030a}".to_string());
        }
        'ů' => {
            out.push("u".to_string());
            out.push("\u{030a}".to_string());
        }
        _ => out.push(ch.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_and_tokenizes_kokoro_within_limit() {
        let clauses = vec![
            PhonemeClause {
                phonemes: "həlˈoʊ".to_string(),
                terminator: ",".to_string(),
                end_of_sentence: false,
            },
            PhonemeClause {
                phonemes: "wˈɜːld".to_string(),
                terminator: "!".to_string(),
                end_of_sentence: true,
            },
        ];
        let ph = format_kokoro_phonemes(&clauses);
        assert_eq!(ph, "həlˈoʊ, wˈɜːld!");
        let tokens = tokenize_kokoro(&ph);
        assert!(!tokens.is_empty());
        assert!(tokens.len() <= KOKORO_MAX_PHONEME_LEN);

        let long_word = "ˈa ".repeat(260);
        let chunks = split_kokoro_phonemes(&long_word, 510);
        assert_eq!(chunks.len(), 2);
        assert!(chunks.iter().all(|c| c.chars().count() <= 510));
    }

    #[test]
    fn encodes_piper_nfd_clusters_and_bos_pad_eos() {
        let cfg_json = r#"{
          "audio": { "sample_rate": 22050 },
          "espeak": { "voice": "vi" },
          "inference": { "noise_scale": 0.5, "length_scale": 1.0, "noise_w": 0.333 },
          "vowel_clusters": [["a", "ɪ"]],
          "phoneme_id_map": {
            "_": [0], "^": [1], "$": [2], " ": [3], ",": [8], "!": [10],
            "l": [20], "a": [14], "ɪ": [61], "c": [16], "\u0327": [140], "aɪ": [161]
          }
        }"#
        .as_bytes();
        let cfg = PiperModelConfig::from_json_bytes(cfg_json).expect("piper cfg");
        let clauses = vec![
            PhonemeClause {
                phonemes: "(en)l(vi)aɪ".to_string(),
                terminator: ",".to_string(),
                end_of_sentence: false,
            },
            PhonemeClause {
                phonemes: "ç".to_string(),
                terminator: "!".to_string(),
                end_of_sentence: true,
            },
        ];
        let sentences = cfg.encode_clauses(&clauses);
        assert_eq!(sentences.len(), 1);
        assert_eq!(sentences[0].first().copied(), Some(1)); // BOS
        assert_eq!(sentences[0].last().copied(), Some(2)); // EOS
        assert!(sentences[0].contains(&161)); // merged diphthong aɪ
        assert!(sentences[0].contains(&140)); // NFD decomposed ç -> c + \u0327
        assert!(!sentences[0].contains(&1610)); // sanity
    }
}
