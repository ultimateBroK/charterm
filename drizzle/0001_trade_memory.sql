CREATE TABLE `trade_memories` (
	`id` text PRIMARY KEY NOT NULL,
	`symbol` text NOT NULL,
	`timeframe` text NOT NULL,
	`direction` text NOT NULL,
	`entry_price` real NOT NULL,
	`stop_loss` real NOT NULL,
	`take_profit` real NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`pnl_pips` real,
	`pnl_rr` real,
	`session` text,
	`pattern` text,
	`setup_reason` text,
	`outcome_reason` text,
	`lesson` text,
	`created_at` text NOT NULL,
	`evaluated_at` text
);
