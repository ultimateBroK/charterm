#[test]
fn build_pa_config_matches_asset_class_defaults() {
    let eth_cfg = charterm_server::market::pa_config::build_pa_config(
        "ETHUSD",
        "m15",
        "h4",
        10_000.0,
        0.5,
        charterm_core::price_action::ExecModel::Confirmation,
        false,
    );
    assert!((eth_cfg.spread_points - 0.5).abs() < 1e-6);
    assert!((eth_cfg.early_be_r - 1.2).abs() < 1e-6);
    assert_eq!(eth_cfg.min_window_size, 20);
    assert_eq!(eth_cfg.ltf_swing_len, 5);
}
