CREATE TABLE "styles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"format" jsonb NOT NULL,
	"round_days" integer NOT NULL,
	"rules" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "styles_name_unique" UNIQUE("name")
);
--> statement-breakpoint
DROP INDEX "matches_place";--> statement-breakpoint
ALTER TABLE "cups" ADD COLUMN "format" jsonb DEFAULT '{"kind":"knockout","legs":1,"groups":1,"through":0,"games":0,"win":3,"draw":1,"loss":0,"tie":"goals","misses":0}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cups" ADD COLUMN "style_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "cups" ADD COLUMN "champion_id" integer;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "grp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "out_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "stage" text DEFAULT 'ko' NOT NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "grp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "matches_place" ON "matches" USING btree ("cup_id","stage","round","slot");--> statement-breakpoint
UPDATE "cups" c SET "champion_id" = (SELECT m."winner_id" FROM "matches" m WHERE m."cup_id" = c."id" ORDER BY m."round" DESC LIMIT 1) WHERE c."status" = 'finished';
