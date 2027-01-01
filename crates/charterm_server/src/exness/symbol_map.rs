/// Bidirectional symbol mapping between Charterm canonical symbols and Exness instrument names.
/// Verified against live Exness Pro #30000371605 `/instruments?tradable_only=true`.

const ALIASES: &[(&str, &str)] = &[
    ("NAS100", "USTEC"),
    ("NDX", "USTEC"),
    ("US100", "USTEC"),
    ("USTEC", "USTEC"),
    ("USTECX100", "USTEC_x100"),
    ("SPX500", "US500"),
    ("SP500", "US500"),
    ("US500", "US500"),
    ("US500X100", "US500_x100"),
    ("DJI", "US30"),
    ("WS30", "US30"),
    ("US30", "US30"),
    ("US30X10", "US30_x10"),
    ("WTI", "USOIL"),
    ("XTIUSD", "USOIL"),
    ("USOIL", "USOIL"),
    ("BRENT", "UKOIL"),
    ("XBRUSD", "UKOIL"),
    ("UKOIL", "UKOIL"),
    ("GER40", "DE30"),
    ("DAX", "DE30"),
    ("DE30", "DE30"),
    ("GOLD", "XAUUSD"),
    ("SILVER", "XAGUSD"),
];

pub fn exness_symbol_for(symbol: &str) -> String {
    let clean = symbol
        .trim()
        .to_ascii_uppercase()
        .replace(['/', '-', '_', ' '], "");
    for (canonical, exness) in ALIASES {
        if clean == *canonical {
            return (*exness).to_string();
        }
    }
    clean
}

pub fn canonical_from_exness(exness_symbol: &str) -> String {
    let clean = exness_symbol.trim().to_ascii_uppercase();
    match clean.as_str() {
        "USTEC" => "NAS100".to_string(),
        "US500" => "SPX500".to_string(),
        "USOIL" => "WTI".to_string(),
        "UKOIL" => "BRENT".to_string(),
        "DE30" => "GER40".to_string(),
        "US30_X10" => "US30_x10".to_string(),
        "US500_X100" => "US500_x100".to_string(),
        "USTEC_X100" => "USTEC_x100".to_string(),
        _ => clean,
    }
}

pub fn is_known_exness_alias(symbol: &str) -> bool {
    let clean = symbol
        .trim()
        .to_ascii_uppercase()
        .replace(['/', '-', '_', ' '], "");
    ALIASES.iter().any(|(c, _)| clean == *c)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_indices_and_commodities_both_ways() {
        assert_eq!(exness_symbol_for("NAS100"), "USTEC");
        assert_eq!(exness_symbol_for("SPX500"), "US500");
        assert_eq!(exness_symbol_for("WTI"), "USOIL");
        assert_eq!(exness_symbol_for("XAU/USD"), "XAUUSD");
        assert_eq!(exness_symbol_for("US30_x10"), "US30_x10");
        assert_eq!(exness_symbol_for("US500_x100"), "US500_x100");
        assert_eq!(exness_symbol_for("USTEC_x100"), "USTEC_x100");
        assert_eq!(canonical_from_exness("USTEC"), "NAS100");
        assert_eq!(canonical_from_exness("US500"), "SPX500");
        assert_eq!(canonical_from_exness("US30_x10"), "US30_x10");
        assert_eq!(canonical_from_exness("US500_x100"), "US500_x100");
        assert_eq!(canonical_from_exness("USTEC_x100"), "USTEC_x100");
        assert_eq!(canonical_from_exness("XAUUSD"), "XAUUSD");
    }
}
