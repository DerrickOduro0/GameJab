ALTER TABLE "settings" ADD COLUMN "rules" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "free_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "buzzed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "cup_buzzed_at" timestamp with time zone;