CREATE TABLE "flag_bouts" (
	"match_id" integer PRIMARY KEY NOT NULL,
	"holder_id" integer NOT NULL,
	"challenger_id" integer NOT NULL,
	"outcome" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "flag_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"entry_id" integer NOT NULL,
	CONSTRAINT "flag_queue_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "flag_reigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"entry_id" integer NOT NULL,
	"how" text NOT NULL,
	"defences" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "flag_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"cup_id" integer NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	CONSTRAINT "flag_one_row" CHECK ("flag_state"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "flag_alerts" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "flag_bouts" ADD CONSTRAINT "flag_bouts_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_bouts" ADD CONSTRAINT "flag_bouts_holder_id_entries_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_bouts" ADD CONSTRAINT "flag_bouts_challenger_id_entries_id_fk" FOREIGN KEY ("challenger_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_queue" ADD CONSTRAINT "flag_queue_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_queue" ADD CONSTRAINT "flag_queue_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_reigns" ADD CONSTRAINT "flag_reigns_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag_state" ADD CONSTRAINT "flag_state_cup_id_cups_id_fk" FOREIGN KEY ("cup_id") REFERENCES "public"."cups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "flag_one_bout" ON "flag_bouts" USING btree ((true)) WHERE "flag_bouts"."ended_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "flag_one_holder" ON "flag_reigns" USING btree ((true)) WHERE "flag_reigns"."ended_at" is null;