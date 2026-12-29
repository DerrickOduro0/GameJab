CREATE TABLE "pictures" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"comment_id" integer,
	"post_id" integer,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"small_type" text,
	"w" integer NOT NULL,
	"h" integer NOT NULL,
	"size" integer NOT NULL,
	"has_small" boolean NOT NULL,
	"stored" boolean DEFAULT false NOT NULL,
	"full" "bytea",
	"small" "bytea",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pictures" ADD CONSTRAINT "pictures_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pictures" ADD CONSTRAINT "pictures_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pictures" ADD CONSTRAINT "pictures_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pictures_comment" ON "pictures" USING btree ("comment_id");--> statement-breakpoint
CREATE INDEX "pictures_post" ON "pictures" USING btree ("post_id");