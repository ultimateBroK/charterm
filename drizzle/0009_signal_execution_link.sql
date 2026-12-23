ALTER TABLE `trading_signals` ADD `signal_source` text;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `execution_source` text;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `execution_venue_order_id` text;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `simulated_fill_price` real;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `actual_fill_price` real;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `slippage_points` real;
--> statement-breakpoint
ALTER TABLE `trading_signals` ADD `source_divergence_bps` real;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `signal_state_events` (
  `id` text PRIMARY KEY NOT NULL,
  `signal_id` text NOT NULL,
  `from_status` text,
  `to_status` text NOT NULL,
  `reason` text,
  `bar_time_ms` integer,
  `source` text,
  `created_at_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `signal_state_events_signal_idx`
  ON `signal_state_events` (`signal_id`, `created_at_ms`);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `trading_signals_venue_order_idx`
  ON `trading_signals` (`execution_venue_order_id`)
  WHERE `execution_venue_order_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `trading_signals`
SET `execution_source` = 'shadow',
    `simulated_fill_price` = `entry_filled_price`
WHERE `entry_filled_price` IS NOT NULL
  AND `mt5_ticket` IS NULL
  AND `execution_source` IS NULL;
