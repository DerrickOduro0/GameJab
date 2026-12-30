ALTER TABLE "cups" ADD COLUMN "picture_id" integer;--> statement-breakpoint
ALTER TABLE "cups" ADD COLUMN "picture_focus" text DEFAULT 'center' NOT NULL;--> statement-breakpoint
ALTER TABLE "cups" ADD CONSTRAINT "cups_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;