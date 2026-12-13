use std::collections::HashSet;
use std::ffi::{OsStr, OsString};
use std::path::Path;

fn strip_inline_comment_unquoted(raw: &str) -> &str {
    let bytes = raw.as_bytes();
    for (idx, &b) in bytes.iter().enumerate() {
        if b == b'#' && (idx == 0 || bytes[idx - 1].is_ascii_whitespace()) {
            return &raw[..idx];
        }
    }
    raw
}

fn parse_quoted_value(raw: &str, quote: char) -> Option<String> {
    let mut out = String::new();
    let mut chars = raw.chars().skip(1);
    while let Some(ch) = chars.next() {
        if ch == quote {
            return Some(out);
        }
        if quote == '"' && ch == '\\' {
            match chars.next() {
                Some('n') => out.push('\n'),
                Some('r') => out.push('\r'),
                Some('t') => out.push('\t'),
                Some('"') => out.push('"'),
                Some('\\') => out.push('\\'),
                Some(other) => {
                    out.push('\\');
                    out.push(other);
                }
                None => out.push('\\'),
            }
        } else {
            out.push(ch);
        }
    }
    None
}

fn parse_value(raw: &str) -> String {
    let trimmed_start = raw.trim_start();
    if trimmed_start.starts_with('"') {
        if let Some(v) = parse_quoted_value(trimmed_start, '"') {
            return v;
        }
    } else if trimmed_start.starts_with('\'') {
        if let Some(v) = parse_quoted_value(trimmed_start, '\'') {
            return v;
        }
    }
    strip_inline_comment_unquoted(trimmed_start).trim().to_string()
}

/// Parses `.env` / `.env.local` contents into `(key, value)` pairs.
pub fn parse_dotenv_str(content: &str) -> Vec<(String, String)> {
    let clean = content.strip_prefix('\u{FEFF}').unwrap_or(content);
    let mut pairs = Vec::new();
    for raw_line in clean.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let without_export = line
            .strip_prefix("export ")
            .or_else(|| line.strip_prefix("export\t"))
            .map(str::trim_start)
            .unwrap_or(line);
        let Some((raw_key, raw_val)) = without_export.split_once('=') else {
            continue;
        };
        let key = raw_key.trim();
        if key.is_empty() {
            continue;
        }
        pairs.push((key.to_string(), parse_value(raw_val)));
    }
    pairs
}

/// Loads `.env` then `.env.local` from `dir` into the process environment.
/// Shell variables already present before startup are preserved; `.env.local` overrides `.env`.
pub fn load_dotenv_dir(dir: &Path) -> usize {
    let pre_existing: HashSet<OsString> = std::env::vars_os().map(|(k, _)| k).collect();
    let mut loaded = 0usize;
    for filename in [".env", ".env.local"] {
        let path = dir.join(filename);
        let Ok(content) = std::fs::read_to_string(&path) else {
            continue;
        };
        for (key, value) in parse_dotenv_str(&content) {
            if !pre_existing.contains(OsStr::new(&key)) {
                std::env::set_var(&key, &value);
                loaded += 1;
            }
        }
    }
    loaded
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_handles_quotes_exports_comments_and_bom() {
        let input = "\u{FEFF}\r\n# comment\r\nexport DEEPSEEK_API_KEY=\"sk-test-123\" # inline\r\nSINGLE='raw\\nvalue' # trailing\r\nUNQUOTED=abc#keep  # drop\r\nPLAIN =  hello world \r\n";
        let pairs = parse_dotenv_str(input);
        assert_eq!(
            pairs,
            vec![
                ("DEEPSEEK_API_KEY".into(), "sk-test-123".into()),
                ("SINGLE".into(), "raw\\nvalue".into()),
                ("UNQUOTED".into(), "abc#keep".into()),
                ("PLAIN".into(), "hello world".into()),
            ]
        );
    }

    #[test]
    fn load_dotenv_dir_applies_local_override_and_respects_existing_env() {
        let dir = std::env::temp_dir().join(format!("charterm_env_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        std::fs::write(
            dir.join(".env"),
            "CHARTERM_ENV_TEST_A=from_env\nCHARTERM_ENV_TEST_B=from_env\nCHARTERM_ENV_TEST_PRESET=from_env\n",
        )
        .unwrap();
        std::fs::write(
            dir.join(".env.local"),
            "CHARTERM_ENV_TEST_B=from_local\nCHARTERM_ENV_TEST_C=only_local\n",
        )
        .unwrap();

        std::env::set_var("CHARTERM_ENV_TEST_PRESET", "from_shell");
        std::env::remove_var("CHARTERM_ENV_TEST_A");
        std::env::remove_var("CHARTERM_ENV_TEST_B");
        std::env::remove_var("CHARTERM_ENV_TEST_C");

        load_dotenv_dir(&dir);

        assert_eq!(std::env::var("CHARTERM_ENV_TEST_A").unwrap(), "from_env");
        assert_eq!(std::env::var("CHARTERM_ENV_TEST_B").unwrap(), "from_local");
        assert_eq!(std::env::var("CHARTERM_ENV_TEST_C").unwrap(), "only_local");
        assert_eq!(std::env::var("CHARTERM_ENV_TEST_PRESET").unwrap(), "from_shell");

        std::env::remove_var("CHARTERM_ENV_TEST_A");
        std::env::remove_var("CHARTERM_ENV_TEST_B");
        std::env::remove_var("CHARTERM_ENV_TEST_C");
        std::env::remove_var("CHARTERM_ENV_TEST_PRESET");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
