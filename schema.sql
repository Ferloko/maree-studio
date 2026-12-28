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
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ticket_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ticket` text NOT NULL,
	`created` text NOT NULL,
	`body` text NOT NULL
);

CREATE TABLE accounts(id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, secret TEXT NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE `ticket_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ticket` text NOT NULL,
	`author` text NOT NULL,
	`reply_to` text,
	`created` text NOT NULL,
	`body` text NOT NULL,
	`photos` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `ticket_messages_thread` ON `ticket_messages` (`ticket`,`id`);
CREATE TABLE avatars (owner text primary key, photo text not null);
CREATE TABLE reviews (id text primary key, owner text unique not null, rating integer not null check(rating between 1 and 5), body text not null, created text not null);
CREATE TABLE presence (ticket text not null, author text not null, seen text not null, typing text not null, receipt integer not null, primary key(ticket,author));
CREATE TABLE reactions (ticket text not null, target text not null, author text not null, emoji text not null, primary key(ticket,target,author));
