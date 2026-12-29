CREATE TYPE "public"."user_role" AS ENUM('player', 'moderator', 'organiser');
--> statement-breakpoint
ALTER TABLE "organisers" RENAME TO "users";
--> statement-breakpoint
ALTER TABLE "users" RENAME CONSTRAINT "organisers_pkey" TO "users_pkey";
--> statement-breakpoint
ALTER TABLE "users" RENAME CONSTRAINT "organisers_username_unique" TO "users_username_unique";
--> statement-breakpoint
ALTER SEQUENCE "organisers_id_seq" RENAME TO "users_id_seq";
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" "user_role" DEFAULT 'player' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "game_name" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bio" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "phone" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "banned_until" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ban_reason" text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE "users" SET "role" = 'organiser';
--> statement-breakpoint
ALTER TABLE "sessions" RENAME COLUMN "organiser_id" TO "user_id";
--> statement-breakpoint
ALTER TABLE "sessions" RENAME CONSTRAINT "sessions_organiser_id_organisers_id_fk" TO "sessions_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "blocked_words" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "user_id" integer;
--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "name_key" text;
--> statement-breakpoint
UPDATE "entries" e SET "name_key" = lower("name") || CASE WHEN EXISTS (SELECT 1 FROM "entries" o WHERE o."cup_id" = e."cup_id" AND lower(o."name") = lower(e."name") AND o."id" < e."id") THEN '#' || e."id" ELSE '' END;
--> statement-breakpoint
ALTER TABLE "entries" ALTER COLUMN "name_key" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "entries" ALTER COLUMN "phone" SET DEFAULT '';
--> statement-breakpoint
DROP INDEX "entries_cup_player";
--> statement-breakpoint
ALTER TABLE "entries" DROP COLUMN "efootball_id";
--> statement-breakpoint
ALTER TABLE "entries" DROP COLUMN "efootball_key";
--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "entries_cup_name" ON "entries" USING btree ("cup_id","name_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "entries_cup_user" ON "entries" USING btree ("cup_id","user_id");
--> statement-breakpoint
CREATE TABLE "blocks" (
	"user_id" integer NOT NULL,
	"blocked_id" integer NOT NULL,
	CONSTRAINT "blocks_user_id_blocked_id_pk" PRIMARY KEY("user_id","blocked_id")
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_id" integer,
	"post_id" integer,
	"cup_id" integer,
	"match_id" integer,
	"parent_id" integer,
	"body" text NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "comments_one_target" CHECK (num_nonnulls("comments"."post_id", "comments"."cup_id", "comments"."match_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"text" text NOT NULL,
	"href" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_id" integer,
	"topic" text NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"video_url" text DEFAULT '' NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"removed_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"reporter_id" integer,
	"post_id" integer,
	"comment_id" integer,
	"user_id" integer,
	"reason" text NOT NULL,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_one_target" CHECK (num_nonnulls("reports"."post_id", "reports"."comment_id", "reports"."user_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "reset_links" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"post_id" integer,
	"comment_id" integer,
	CONSTRAINT "votes_one_target" CHECK (num_nonnulls("votes"."post_id", "votes"."comment_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blocked_id_users_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_cup_id_cups_id_fk" FOREIGN KEY ("cup_id") REFERENCES "public"."cups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_comments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reset_links" ADD CONSTRAINT "reset_links_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "comments_post" ON "comments" USING btree ("post_id");
--> statement-breakpoint
CREATE INDEX "comments_cup" ON "comments" USING btree ("cup_id");
--> statement-breakpoint
CREATE INDEX "comments_match" ON "comments" USING btree ("match_id");
--> statement-breakpoint
CREATE INDEX "comments_author" ON "comments" USING btree ("author_id");
--> statement-breakpoint
CREATE INDEX "notifications_user" ON "notifications" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "posts_new" ON "posts" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX "posts_topic" ON "posts" USING btree ("topic","created_at");
--> statement-breakpoint
CREATE INDEX "posts_author" ON "posts" USING btree ("author_id");
--> statement-breakpoint
CREATE INDEX "reports_open" ON "reports" USING btree ("resolved_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "votes_post" ON "votes" USING btree ("post_id","user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "votes_comment" ON "votes" USING btree ("comment_id","user_id");
