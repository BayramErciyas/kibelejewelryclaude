CREATE TABLE `member_login_codes` (
	`member_id` integer PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `members` ADD `google_sub` text DEFAULT '' NOT NULL;