CREATE TABLE `assets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`draft_id` text,
	`kind` text NOT NULL,
	`path` text NOT NULL,
	`rights_confirmed` integer DEFAULT false NOT NULL,
	`rights_note` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`draft_id`) REFERENCES `drafts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text NOT NULL,
	`user_id` text,
	`action` text NOT NULL,
	`detail` text
);
--> statement-breakpoint
CREATE TABLE `claims` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`story_id` text NOT NULL,
	`text` text NOT NULL,
	`url` text,
	`evidence` text,
	`status` text DEFAULT 'unverified' NOT NULL,
	FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `company_updates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`market` text,
	`dated_on` text NOT NULL,
	`entered_by` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `draft_revisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`draft_id` text NOT NULL,
	`caption` text NOT NULL,
	`editor_id` text,
	`note` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`draft_id`) REFERENCES `drafts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`story_id` text,
	`working_title` text NOT NULL,
	`pillar` text,
	`audience` text,
	`market` text,
	`objective` text,
	`format` text,
	`source_publisher` text,
	`source_url` text,
	`source_published_at` text,
	`verification_notes` text,
	`key_facts` text,
	`caveats` text,
	`caption` text DEFAULT '' NOT NULL,
	`hashtags` text DEFAULT '[]' NOT NULL,
	`creative_direction` text,
	`creative_file` text,
	`alt_text` text,
	`cta` text,
	`writer_id` text,
	`designer_id` text,
	`reviewer_id` text,
	`approver_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`planned_date` text,
	`actual_date` text,
	`live_url` text,
	`approved_hash` text,
	`corrections_or_reason` text,
	`score_json` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `edition_stories` (
	`edition_date` text NOT NULL,
	`story_id` text NOT NULL,
	`rank` integer NOT NULL,
	PRIMARY KEY(`edition_date`, `story_id`),
	FOREIGN KEY (`edition_date`) REFERENCES `editions`(`date`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `editions` (
	`date` text PRIMARY KEY NOT NULL,
	`variant` integer NOT NULL,
	`timezone` text NOT NULL,
	`demo` integer DEFAULT false NOT NULL,
	`notes_json` text DEFAULT '[]' NOT NULL,
	`rejected_json` text DEFAULT '[]' NOT NULL,
	`run_id` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `metrics` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`draft_id` text NOT NULL,
	`impressions` integer,
	`reactions` integer,
	`comments` integer,
	`reposts` integer,
	`link_clicks` integer,
	`enquiries` integer,
	`recorded_at` text NOT NULL,
	`recorded_by` text,
	FOREIGN KEY (`draft_id`) REFERENCES `drafts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `queries` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`pillar` text,
	`market` text,
	`q` text NOT NULL,
	`sections_json` text DEFAULT '[]' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`draft_id` text NOT NULL,
	`reviewer_id` text,
	`decision` text NOT NULL,
	`checklist_json` text DEFAULT '{}' NOT NULL,
	`comment` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`draft_id`) REFERENCES `drafts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `runs` (
	`id` text PRIMARY KEY NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`status` text NOT NULL,
	`stage` text DEFAULT 'fetch' NOT NULL,
	`message` text,
	`stats_json` text DEFAULT '{}' NOT NULL,
	`triggered_by` text
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`story_id` text NOT NULL,
	`publisher` text NOT NULL,
	`title` text,
	`url` text NOT NULL,
	`published_at` text,
	`event_date` text,
	`tier` integer DEFAULT 3 NOT NULL,
	`confirms` text,
	FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `stories` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`source` text NOT NULL,
	`published_at` text NOT NULL,
	`pillar` text NOT NULL,
	`market` text NOT NULL,
	`kind` text DEFAULT 'news' NOT NULL,
	`summary` text NOT NULL,
	`weight` real DEFAULT 5 NOT NULL,
	`score_json` text,
	`fact_status` text DEFAULT 'unverified' NOT NULL,
	`meta_json` text DEFAULT '{}' NOT NULL,
	`first_seen_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `stories_published_idx` ON `stories` (`published_at`);--> statement-breakpoint
CREATE TABLE `story_content` (
	`story_id` text PRIMARY KEY NOT NULL,
	`dek` text DEFAULT '' NOT NULL,
	`blocks_json` text DEFAULT '[]' NOT NULL,
	`image_json` text,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `story_content_expires_idx` ON `story_content` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'writer' NOT NULL,
	`extra_roles` text DEFAULT '[]' NOT NULL,
	`disabled` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);