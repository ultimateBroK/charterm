use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub const DEFAULT_EXNESS_DISCOVERY_URL: &str = "https://api.exness.com";
pub const ALT_EXNESS_DISCOVERY_URL: &str = "https://api.exness-api.com";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExnessCredentials {
    pub api_key: String,
    pub private_key: String,
    pub account_id: String,
    #[serde(default = "default_discovery_url")]
    pub discovery_base_url: String,
}

fn default_discovery_url() -> String {
    DEFAULT_EXNESS_DISCOVERY_URL.to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExnessSavedAccount {
    pub account_id: String,
    #[serde(default)]
    pub account_type: String,
    #[serde(default)]
    pub is_demo: bool,
    #[serde(default)]
    pub currency: String,
    #[serde(default)]
    pub leverage: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExnessConfigStatus {
    pub configured: bool,
    pub source: &'static str,
    pub account_id: String,
    pub api_key_masked: String,
    pub discovery_base_url: String,
    pub has_private_key: bool,
    #[serde(default)]
    pub saved_accounts: Vec<ExnessSavedAccount>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct StoredExnessConfig {
    api_key: Option<String>,
    private_key: Option<String>,
    account_id: Option<String>,
    discovery_base_url: Option<String>,
    #[serde(default)]
    saved_accounts: Vec<ExnessSavedAccount>,
}

pub fn mask_exness_key(key: &str) -> String {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 14 {
        return "••••".to_string();
    }
    let prefix: String = chars.iter().take(10).collect();
    let suffix: String = chars.iter().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
    format!("{prefix}…{suffix}")
}

fn normalize_url(raw: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        DEFAULT_EXNESS_DISCOVERY_URL.to_string()
    } else {
        trimmed.to_string()
    }
}

fn read_stored_config(path: &Path) -> Option<StoredExnessConfig> {
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub fn resolve_exness_config_path(root_dir: &Path) -> PathBuf {
    std::env::var("EXN_CONFIG_PATH")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| root_dir.join("data").join("exness").join("exness-server-config.json"))
}

pub fn load_exness_credentials(config_path: &Path) -> Option<(ExnessCredentials, &'static str)> {
    let stored = read_stored_config(config_path);
    let stored_complete = stored.as_ref().and_then(|s| {
        let api_key = s.api_key.as_deref()?.trim().to_string();
        let private_key = s.private_key.as_deref()?.trim().to_string();
        let account_id = s.account_id.as_deref()?.trim().to_string();
        if api_key.is_empty() || private_key.is_empty() || account_id.is_empty() {
            return None;
        }
        let discovery_base_url = s
            .discovery_base_url
            .as_deref()
            .map(normalize_url)
            .unwrap_or_else(default_discovery_url);
        Some(ExnessCredentials {
            api_key,
            private_key,
            account_id,
            discovery_base_url,
        })
    });
    if let Some(creds) = stored_complete {
        return Some((creds, "file"));
    }

    let api_key = std::env::var("EXN_API_KEY").ok()?.trim().to_string();
    let private_key = std::env::var("EXN_PRIVATE_KEY").ok()?.trim().to_string();
    let account_id = std::env::var("EXN_ACCOUNT_ID").ok()?.trim().to_string();
    if api_key.is_empty() || private_key.is_empty() || account_id.is_empty() {
        return None;
    }
    let discovery_base_url = std::env::var("EXN_DISCOVERY_BASE_URL")
        .ok()
        .map(|s| normalize_url(&s))
        .unwrap_or_else(default_discovery_url);

    Some((
        ExnessCredentials {
            api_key,
            private_key,
            account_id,
            discovery_base_url,
        },
        "env",
    ))
}

pub fn get_exness_config_status(config_path: &Path) -> ExnessConfigStatus {
    let saved_accounts = read_stored_config(config_path)
        .map(|s| s.saved_accounts)
        .unwrap_or_default();
    match load_exness_credentials(config_path) {
        Some((creds, source)) => ExnessConfigStatus {
            configured: true,
            source,
            account_id: creds.account_id,
            api_key_masked: mask_exness_key(&creds.api_key),
            discovery_base_url: creds.discovery_base_url,
            has_private_key: !creds.private_key.is_empty(),
            saved_accounts,
        },
        None => ExnessConfigStatus {
            configured: false,
            source: "none",
            account_id: String::new(),
            api_key_masked: String::new(),
            discovery_base_url: DEFAULT_EXNESS_DISCOVERY_URL.to_string(),
            has_private_key: false,
            saved_accounts,
        },
    }
}

pub fn upsert_saved_account(config_path: &Path, entry: ExnessSavedAccount) -> Result<(), String> {
    let mut stored = read_stored_config(config_path).unwrap_or_default();
    if let Some(existing) = stored
        .saved_accounts
        .iter_mut()
        .find(|a| a.account_id == entry.account_id)
    {
        *existing = entry;
    } else {
        stored.saved_accounts.push(entry);
    }
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("create exness dir: {e}"))?;
    }
    let payload = serde_json::to_string_pretty(&stored)
        .map_err(|e| format!("serialize exness config: {e}"))?;
    let tmp_path = config_path.with_extension("json.tmp");
    fs::write(&tmp_path, payload).map_err(|e| format!("write exness config: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp_path, config_path).map_err(|e| format!("rename exness config: {e}"))?;
    Ok(())
}

pub fn validate_account_id(account_id: &str) -> Result<String, String> {
    let trimmed = account_id.trim();
    if trimmed.is_empty() || !trimmed.chars().all(|c| c.is_ascii_digit()) {
        return Err("Account ID must be a positive decimal integer string".to_string());
    }
    Ok(trimmed.to_string())
}

pub fn save_exness_credentials(
    config_path: &Path,
    api_key: &str,
    private_key: Option<&str>,
    account_id: &str,
    discovery_base_url: Option<&str>,
) -> Result<ExnessCredentials, String> {
    let existing = read_stored_config(config_path).unwrap_or_default();
    let api_key = {
        let trimmed = api_key.trim();
        if trimmed.is_empty() {
            existing.api_key.unwrap_or_default()
        } else {
            trimmed.to_string()
        }
    };
    if api_key.is_empty() {
        return Err("EXN API key is required".to_string());
    }

    let private_key = match private_key.map(str::trim).filter(|s| !s.is_empty()) {
        Some(pk) => pk.to_string(),
        None => existing
            .private_key
            .or_else(|| std::env::var("EXN_PRIVATE_KEY").ok())
            .filter(|s| !s.trim().is_empty())
            .ok_or_else(|| "EXN private key is required".to_string())?,
    };

    let account_id = validate_account_id(account_id)?;
    let discovery_base_url = discovery_base_url
        .map(normalize_url)
        .or(existing.discovery_base_url)
        .unwrap_or_else(default_discovery_url);

    // Reject invalid key material before persisting.
    let _ = crate::exness::signing::ExnessSigner::from_key_text(&api_key, &private_key)?;

    let creds = ExnessCredentials {
        api_key: api_key.clone(),
        private_key: private_key.clone(),
        account_id: account_id.clone(),
        discovery_base_url: discovery_base_url.clone(),
    };

    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("create exness dir: {e}"))?;
    }
    let payload = serde_json::to_string_pretty(&StoredExnessConfig {
        api_key: Some(api_key),
        private_key: Some(private_key),
        account_id: Some(account_id),
        discovery_base_url: Some(discovery_base_url),
        saved_accounts: existing.saved_accounts,
    })
    .map_err(|e| format!("serialize exness config: {e}"))?;

    let tmp_path = config_path.with_extension("json.tmp");
    fs::write(&tmp_path, payload).map_err(|e| format!("write exness config: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp_path, config_path).map_err(|e| format!("rename exness config: {e}"))?;

    Ok(creds)
}

pub fn clear_exness_credentials(config_path: &Path) -> Result<(), String> {
    if config_path.exists() {
        fs::remove_file(config_path).map_err(|e| format!("remove exness config: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mask_key_preserves_prefix_and_suffix() {
        assert_eq!(mask_exness_key(""), "");
        assert_eq!(mask_exness_key("short"), "••••");
        assert_eq!(
            mask_exness_key("exnsk-1234567890abcdef"),
            "exnsk-1234…cdef"
        );
    }

    #[test]
    fn validate_account_id_accepts_digits_only() {
        assert_eq!(validate_account_id("30000371605").unwrap(), "30000371605");
        assert!(validate_account_id("abc").is_err());
        assert!(validate_account_id("").is_err());
    }
}
