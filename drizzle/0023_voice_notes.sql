ALTER TABLE "comments" ADD COLUMN "voice" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pictures" ADD COLUMN "seconds" integer;--> statement-breakpoint
ALTER TABLE "pictures" ADD COLUMN "wave" text;