ALTER TABLE `trading_signals` ADD COLUMN `source` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS `trading_signals_symbol_tf_bar_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `trading_signals_symbol_tf_bar_idx` ON `trading_signals` (`symbol`, `timeframe`, `confirmed_bar_time`, `source`, `setup`);
