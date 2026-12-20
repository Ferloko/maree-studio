CREATE TABLE `inquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`info` text NOT NULL,
	`status` text NOT NULL,
	`quote` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`content` text NOT NULL,
	`created` text NOT NULL
);
