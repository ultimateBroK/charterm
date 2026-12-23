mod engine;
mod indicators;
mod types;
mod windows;

pub use engine::{analyze_strategy_fingerprint, charterm_strategy_fingerprint_binary};
pub use types::{
    DimensionBucket, DominantStrategyIdentity, FingerprintDimensions,
    FingerprintInputPayload, FingerprintPositionInput, FingerprintTradeInput,
    OpenPositionStrategyContext, StrategyClusterSummary,
    StrategyFingerprintReport, StrategySizingDna, TradeStrategyClassification,
};
