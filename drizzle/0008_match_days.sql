CREATE TABLE "jobs" (
	"name" text PRIMARY KEY NOT NULL,
	"ran_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"match_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"remind_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"offer_at" timestamp with time zone,
	CONSTRAINT "plans_match_id_user_id_pk" PRIMARY KEY("match_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "cups" ADD COLUMN "round_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "warned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "chased_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "extended" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plans_remind" ON "plans" USING btree ("remind_at");--> statement-breakpoint
CREATE INDEX "matches_due" ON "matches" USING btree ("due_at");