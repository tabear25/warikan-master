CREATE TABLE `transfer_checks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` integer NOT NULL,
	`scope_key` text NOT NULL,
	`from_name` text NOT NULL,
	`to_name` text NOT NULL,
	`amount` integer NOT NULL,
	`checked_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `transfer_checks_event_id_idx` ON `transfer_checks` (`event_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `transfer_checks_unique_key` ON `transfer_checks` (`event_id`,`scope_key`,`from_name`,`to_name`,`amount`);