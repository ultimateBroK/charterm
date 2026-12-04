CREATE TABLE IF NOT EXISTS `algo_strategies` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`symbol` text NOT NULL,
	`timeframe` text NOT NULL,
	`htf_timeframe` text DEFAULT 'h1' NOT NULL,
	`spec_json` text NOT NULL,
	`metrics_json` text,
	`pinned_to_terminal` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `algo_strategies_symbol_idx` ON `algo_strategies` (`symbol`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `algo_strategies_pinned_idx` ON `algo_strategies` (`pinned_to_terminal`);