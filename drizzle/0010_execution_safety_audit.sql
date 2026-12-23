CREATE TABLE IF NOT EXISTS `execution_audit_log` (
  `id` text PRIMARY KEY NOT NULL,
  `idempotency_key` text,
  `venue` text NOT NULL,
  `account_id` text NOT NULL,
  `symbol` text NOT NULL,
  `side` text NOT NULL,
  `order_kind` text NOT NULL,
  `quantity` real NOT NULL,
  `requested_price` real,
  `filled_price` real,
  `filled_qty` real,
  `status` text NOT NULL,
  `rail_blocked_reason` text,
  `response_json` text,
  `created_at_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `execution_audit_log_created_idx`
  ON `execution_audit_log` (`created_at_ms` DESC);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `execution_audit_log_no_update`
  BEFORE UPDATE ON `execution_audit_log`
  BEGIN
    SELECT RAISE(ABORT, 'execution_audit_log is append-only');
  END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `execution_audit_log_no_delete`
  BEFORE DELETE ON `execution_audit_log`
  BEGIN
    SELECT RAISE(ABORT, 'execution_audit_log is append-only');
  END;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `execution_idempotency_keys` (
  `key` text PRIMARY KEY NOT NULL,
  `request_hash` text NOT NULL,
  `status_code` integer NOT NULL,
  `response_json` text NOT NULL,
  `created_at_ms` integer NOT NULL,
  `expires_at_ms` integer NOT NULL
);
