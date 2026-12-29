CREATE TABLE `history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`question` text NOT NULL,
	`result` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `history_owner` ON `history` (`owner`,`id`);