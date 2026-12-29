CREATE TYPE "public"."cup_status" AS ENUM('draft', 'open', 'closed', 'live', 'finished');--> statement-breakpoint
CREATE TYPE "public"."entry_status" AS ENUM('pending', 'approved', 'declined');--> statement-breakpoint
CREATE TYPE "public"."match_state" AS ENUM('scheduled', 'live', 'done');--> statement-breakpoint
CREATE TABLE "cups" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"prize" text DEFAULT '' NOT NULL,
	"rules" text DEFAULT '' NOT NULL,
	"capacity" integer DEFAULT 16 NOT NULL,
	"status" "cup_status" DEFAULT 'draft' NOT NULL,
	"starts_at" timestamp with time zone,
	"stream_url" text DEFAULT '' NOT NULL,
	"sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cups_slug_unique" UNIQUE("slug"),
	CONSTRAINT "cups_capacity" CHECK ("cups"."capacity" between 2 and 64)
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"cup_id" integer NOT NULL,
	"name" text NOT NULL,
	"efootball_id" text NOT NULL,
	"efootball_key" text NOT NULL,
	"phone" text NOT NULL,
	"status" "entry_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" serial PRIMARY KEY NOT NULL,
	"cup_id" integer NOT NULL,
	"round" integer NOT NULL,
	"slot" integer NOT NULL,
	"home_id" integer,
	"away_id" integer,
	"home_score" integer,
	"away_score" integer,
	"home_pens" integer,
	"away_pens" integer,
	"winner_id" integer,
	"walkover" boolean DEFAULT false NOT NULL,
	"state" "match_state" DEFAULT 'scheduled' NOT NULL,
	"play_at" timestamp with time zone,
	"stream_url" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organisers" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organisers_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"organiser_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"youtube_url" text DEFAULT '' NOT NULL,
	"tiktok_url" text DEFAULT '' NOT NULL,
	"whatsapp_url" text DEFAULT '' NOT NULL,
	CONSTRAINT "settings_one_row" CHECK ("settings"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_cup_id_cups_id_fk" FOREIGN KEY ("cup_id") REFERENCES "public"."cups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_cup_id_cups_id_fk" FOREIGN KEY ("cup_id") REFERENCES "public"."cups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_id_entries_id_fk" FOREIGN KEY ("home_id") REFERENCES "public"."entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_id_entries_id_fk" FOREIGN KEY ("away_id") REFERENCES "public"."entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_winner_id_entries_id_fk" FOREIGN KEY ("winner_id") REFERENCES "public"."entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_organiser_id_organisers_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."organisers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "entries_cup_player" ON "entries" USING btree ("cup_id","efootball_key");--> statement-breakpoint
CREATE UNIQUE INDEX "matches_place" ON "matches" USING btree ("cup_id","round","slot");--> statement-breakpoint
CREATE INDEX "matches_state" ON "matches" USING btree ("state");