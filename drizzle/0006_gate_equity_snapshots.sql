CREATE TABLE IF NOT EXISTS `gate_equity_snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_uid` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`bucket_minute` integer NOT NULL,
	`total_usdt` real NOT NULL,
	`total_btc` real NOT NULL,
	`unrealized_pnl_usdt` real DEFAULT 0 NOT NULL,
	`stocks_equity_usdt` real DEFAULT 0 NOT NULL,
	`earn_usdt` real DEFAULT 0 NOT NULL,
	`spot_usdt` real DEFAULT 0 NOT NULL,
	`futures_usdt` real DEFAULT 0 NOT NULL,
	`today_pnl_usdt` real DEFAULT 0 NOT NULL,
	`cumulative_dividends_usdt` real DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `gate_equity_uid_bucket_idx` ON `gate_equity_snapshots` (`account_uid`,`bucket_minute`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `gate_equity_recorded_idx` ON `gate_equity_snapshots` (`account_uid`,`recorded_at`);
