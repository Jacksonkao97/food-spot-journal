CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`sync_status` text DEFAULT 'pending' NOT NULL,
	`spot_id` text NOT NULL,
	`dish_name` text NOT NULL,
	`rating` integer NOT NULL,
	`notes` text,
	`visited_at` integer NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	FOREIGN KEY (`spot_id`) REFERENCES `spots`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "entries_rating_check" CHECK("entries"."rating" between 1 and 5),
	CONSTRAINT "entries_sync_status_check" CHECK("entries"."sync_status" in ('pending', 'synced'))
);
--> statement-breakpoint
CREATE INDEX `entries_spot_id_idx` ON `entries` (`spot_id`);--> statement-breakpoint
CREATE INDEX `entries_visited_at_idx` ON `entries` (`visited_at`);--> statement-breakpoint
CREATE TABLE `entry_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`sync_status` text DEFAULT 'pending' NOT NULL,
	`entry_id` text NOT NULL,
	`local_path` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`remote_url` text,
	FOREIGN KEY (`entry_id`) REFERENCES `entries`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "entry_photos_sync_status_check" CHECK("entry_photos"."sync_status" in ('pending', 'synced'))
);
--> statement-breakpoint
CREATE INDEX `entry_photos_entry_id_idx` ON `entry_photos` (`entry_id`);--> statement-breakpoint
CREATE TABLE `spots` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`sync_status` text DEFAULT 'pending' NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	CONSTRAINT "spots_sync_status_check" CHECK("spots"."sync_status" in ('pending', 'synced'))
);
--> statement-breakpoint
CREATE INDEX `spots_lat_lng_idx` ON `spots` (`lat`,`lng`);