CREATE TABLE `phases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_id` integer NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`amount` integer NOT NULL,
	`due_date` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `phases_project` ON `phases` (`project_id`);--> statement-breakpoint
ALTER TABLE `invoices` ADD `phase_id` integer REFERENCES phases(id) ON DELETE set null;--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_phase` ON `invoices` (`phase_id`) WHERE status <> 'cancelled';