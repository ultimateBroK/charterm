-- Legacy links remain unscoped until the same entry is reverified.
ALTER TABLE trading_signals ADD COLUMN execution_account_key TEXT;
--> statement-breakpoint
ALTER TABLE trading_signals ADD COLUMN broker_realized_pnl REAL;
--> statement-breakpoint
CREATE INDEX idx_signal_pending_exit ON trading_signals(execution_source, execution_account_key)
WHERE execution_account_key IS NOT NULL AND broker_realized_pnl IS NULL;
