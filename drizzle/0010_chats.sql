CREATE TABLE "chats" (
	"video_id" text PRIMARY KEY NOT NULL,
	"chat_id" text DEFAULT '' NOT NULL,
	"page_token" text DEFAULT '' NOT NULL,
	"state" text DEFAULT 'wait' NOT NULL,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"next_at" timestamp with time zone NOT NULL
);
