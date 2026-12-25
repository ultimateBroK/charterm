use crate::mt5::types::Mt5McpConfig;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;

pub struct Mt5RuntimeConfigStore {
    root_dir: PathBuf,
    cached: Mutex<Option<Mt5McpConfig>>,
}

impl Mt5RuntimeConfigStore {
    pub fn new(root_dir: PathBuf) -> Self {
        Self { root_dir, cached: Mutex::new(None) }
    }

    fn canonical_path(&self) -> PathBuf {
        let canonical = self.root_dir.join("data/mt5/mt5-server-config.json");
        let legacy = self.root_dir.join(".data/mt5-server-config.json");
        if !canonical.exists() && legacy.exists() {
            if let Some(parent) = canonical.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            if let Ok(raw) = std::fs::read_to_string(&legacy) {
                let _ = std::fs::write(&canonical, raw);
            }
        }
        canonical
    }

    pub fn load(&self) -> Mt5McpConfig {
        if let Some(c) = self.cached.lock().as_ref() {
            return c.clone();
        }
        let default_ep = std::env::var("MT5_MCP_ENDPOINT")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "http://127.0.0.1:22345/mcp".to_string());
        let default_key = std::env::var("MT5_MCP_API_KEY").unwrap_or_default();

        let path = self.canonical_path();
        let cfg = std::fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<DiskMcpConfigFile>(&s).ok())
            .filter(|d| d.mcp_endpoint.as_ref().map(|e| !e.trim().is_empty()).unwrap_or(false))
            .map(|d| Mt5McpConfig {
                endpoint: d.mcp_endpoint.unwrap_or_else(|| default_ep.clone()),
                api_key: d.api_key.filter(|k| !k.is_empty()).unwrap_or_else(|| default_key.clone()),
                enabled: d.enabled,
                mt_market_data_key: d.mt_market_data_key.or_else(|| std::env::var("MT5_MARKET_DATA_KEY").ok()),
                leverage: d.leverage.or(Some(400)),
                port_keys: d.port_keys,
                telegram_config: d.telegram_config,
            })
            .unwrap_or_else(|| Mt5McpConfig {
                endpoint: default_ep,
                api_key: default_key,
                enabled: false,
                mt_market_data_key: std::env::var("MT5_MARKET_DATA_KEY").ok(),
                leverage: Some(400),
                port_keys: HashMap::new(),
                telegram_config: None,
            });

        *self.cached.lock() = Some(cfg.clone());
        cfg
    }

    pub fn save(&self, next: Mt5McpConfig) -> Result<(), String> {
        let path = self.canonical_path();
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let disk = DiskMcpConfigFile {
            enabled: next.enabled,
            mcp_endpoint: Some(next.endpoint.clone()),
            api_key: if next.api_key.is_empty() { None } else { Some(next.api_key.clone()) },
            mt_market_data_key: next.mt_market_data_key.clone(),
            leverage: next.leverage,
            port_keys: next.port_keys.clone(),
            telegram_config: next.telegram_config.clone(),
        };
        let json = serde_json::to_string_pretty(&disk).map_err(|e| e.to_string())?;
        std::fs::write(&path, json).map_err(|e| e.to_string())?;
        *self.cached.lock() = Some(next);
        Ok(())
    }

    pub fn resolve_key_for_endpoint(&self, endpoint: &str) -> String {
        let cfg = self.load();
        crate::mt5::mcp::parse_port_from_endpoint(endpoint)
            .and_then(|p| cfg.port_keys.get(&p.to_string()).cloned())
            .filter(|k| !k.is_empty())
            .unwrap_or(cfg.api_key)
    }

    pub fn clear_cache(&self) {
        *self.cached.lock() = None;
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DiskMcpConfigFile {
    #[serde(default)]
    pub enabled: bool,
    pub mcp_endpoint: Option<String>,
    pub api_key: Option<String>,
    pub mt_market_data_key: Option<String>,
    pub leverage: Option<i64>,
    #[serde(default)]
    pub port_keys: HashMap<String, String>,
    pub telegram_config: Option<serde_json::Value>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn test_runtime_config_adopts_legacy_file_and_saves() {
        let dir = std::env::temp_dir().join(format!("charterm_mt5_cfg_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join(".data")).unwrap();
        fs::write(
            dir.join(".data/mt5-server-config.json"),
            r#"{"mcpEndpoint":"http://127.0.0.1:22349/mcp","apiKey":"k9"}"#,
        )
        .unwrap();

        let store = Mt5RuntimeConfigStore::new(dir.clone());
        let cfg = store.load();
        assert_eq!(cfg.endpoint, "http://127.0.0.1:22349/mcp");
        assert_eq!(cfg.api_key, "k9");
        assert!(dir.join("data/mt5/mt5-server-config.json").exists());

        assert!(!cfg.enabled);
        let mut updated = cfg.clone();
        updated.enabled = true;
        updated.endpoint = "http://127.0.0.1:22350/mcp".into();
        store.save(updated).unwrap();
        store.clear_cache();
        assert!(store.load().enabled);
        assert_eq!(store.load().endpoint, "http://127.0.0.1:22350/mcp");
        let _ = fs::remove_dir_all(&dir);
    }
}
