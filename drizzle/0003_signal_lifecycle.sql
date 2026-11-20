ALTER TABLE `trading_signals` ADD COLUMN `setup_name_en` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `active_stop_loss` real;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `account_balance` real DEFAULT 10000 NOT NULL;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `entry_filled_at` integer;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `entry_filled_price` real;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `tp1_hit_at` integer;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `invalidation_reason` text;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `bars_elapsed` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD COLUMN `max_pending_bars` integer DEFAULT 10 NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `trading_signals_symbol_tf_status_idx` ON `trading_signals` (`symbol`, `timeframe`, `status`);
