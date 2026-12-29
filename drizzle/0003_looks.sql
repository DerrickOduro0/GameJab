ALTER TABLE "users" ADD COLUMN "look" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "team" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "club" text DEFAULT '' NOT NULL;