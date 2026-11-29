ALTER TABLE `business` ADD `stripe_account_id` text;--> statement-breakpoint
ALTER TABLE `business` ADD `stripe_country` text;--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text(128) PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`service_fee_cents` integer DEFAULT 0 NOT NULL,
	`currency` text NOT NULL,
	`description` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`stripe_payment_intent_id` text,
	`paid_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `payments_stripe_payment_intent_id_unique` ON `payments` (`stripe_payment_intent_id`);
