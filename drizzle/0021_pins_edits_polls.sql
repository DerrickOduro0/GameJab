CREATE TABLE "poll_votes" (
	"comment_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"choice" integer NOT NULL,
	CONSTRAINT "poll_votes_comment_id_user_id_pk" PRIMARY KEY("comment_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "polls" (
	"comment_id" integer PRIMARY KEY NOT NULL,
	"options" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "edited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "pinned_id" integer;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_comment_id_polls_comment_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."polls"("comment_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "polls" ADD CONSTRAINT "polls_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_pinned_id_comments_id_fk" FOREIGN KEY ("pinned_id") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;