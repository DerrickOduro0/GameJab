import { sql } from "drizzle-orm";
import type { Rules } from "../rules";
import type { Look } from "../look";
import { KNOCKOUT, type Format } from "../league";
import { boolean, check, customType, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, type AnyPgColumn } from "drizzle-orm/pg-core";

const when = (name: string) => timestamp(name, { withTimezone: true });
const bytes = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });
const createdAt = () => when("created_at").notNull().defaultNow();

export const cupStatus = pgEnum("cup_status", ["draft", "open", "closed", "live", "finished"]);
export const entryStatus = pgEnum("entry_status", ["pending", "approved", "declined"]);
export const matchState = pgEnum("match_state", ["scheduled", "live", "done"]);

export const userRole = pgEnum("user_role", ["player", "moderator", "co_organiser", "organiser"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("player"),
  gameName: text("game_name").notNull().default(""), // eFootball username, never the User ID or KONAMI ID
  bio: text("bio").notNull().default(""),
  look: jsonb("look").$type<Look>(), // avatar, crest and background; empty means one made from their username
  team: text("team").notNull().default(""), // their own team's name
  club: text("club").notNull().default(""), // the real club they support, as plain text
  phone: text("phone").notNull().default(""), // private: the player and the organiser only
  socialAlerts: boolean("social_alerts").notNull().default(true), // phone alerts for replies and comments
  flagAlerts: boolean("flag_alerts").notNull().default(false), // told when the flag changes hands
  cupAlerts: boolean("cup_alerts").notNull().default(false), // told when sign-ups open for a new cup
  invitedBy: integer("invited_by").references((): AnyPgColumn => users.id, { onDelete: "set null" }), // whose link they joined with
  freeUntil: when("free_until"), // on the "free to play now" list until then
  buzzedAt: when("buzzed_at"), // when their phone last got an alert for the community chat
  cupBuzzedAt: when("cup_buzzed_at"), // and for a cup or match chat
  mutedUntil: when("muted_until"), // can still play, but not write
  bannedUntil: when("banned_until"),
  banReason: text("ban_reason").notNull().default(""),
  createdAt: createdAt(),
});

// Only a hash of each session token is stored, so a leaked table can't be used to sign in.
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: when("expires_at").notNull(),
});

// One-time links the organiser makes for players who forget their password.
export const resetLinks = pgTable("reset_links", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: when("expires_at").notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: when("reset_at").notNull(),
});

export const cups = pgTable("cups", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  about: text("about").notNull().default(""),
  prize: text("prize").notNull().default(""),
  rules: text("rules").notNull().default(""),
  capacity: integer("capacity").notNull().default(16),
  format: jsonb("format").$type<Format>().notNull().default(KNOCKOUT),
  styleName: text("style_name").notNull().default(""), // the organiser's own name for this kind of competition
  championId: integer("champion_id"), // the winning entry, once it's finished
  status: cupStatus("status").notNull().default("draft"),
  startsAt: when("starts_at"),
  roundDays: integer("round_days").notNull().default(0), // days to play each round, or 0 when the organiser sets kick-off times
  warnedAt: when("warned_at"), // when organisers were told it starts soon and isn't drawn
  streamUrl: text("stream_url").notNull().default(""),
  sample: boolean("sample").notNull().default(false),
  hiddenAt: when("hidden_at"), // when the organiser removed it. Its results and title still count
  prizeGivenAt: when("prize_given_at"),
  pictureId: integer("picture_id").references((): AnyPgColumn => pictures.id, { onDelete: "set null" }), // the organiser's own picture, instead of the drawn trophy
  pictureFocus: text("picture_focus").notNull().default("center"),
  createdAt: createdAt(),
}, (t) => [check("cups_capacity", sql`${t.capacity} between 2 and 64`)]);

export const entries = pgTable("entries", {
  id: serial("id").primaryKey(),
  cupId: integer("cup_id").notNull().references(() => cups.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }), // empty if the organiser added them
  name: text("name").notNull(), // in-game username
  nameKey: text("name_key").notNull(), // lower-case copy, so "Abc" and "abc" can't both enter
  phone: text("phone").notNull().default(""), // private: only the organiser pages read this
  status: entryStatus("status").notNull().default("pending"),
  grp: integer("grp").notNull().default(0), // which group they were drawn into
  outAt: when("out_at"), // when they were taken out of a league or group
  createdAt: createdAt(),
}, (t) => [uniqueIndex("entries_cup_name").on(t.cupId, t.nameKey), uniqueIndex("entries_cup_user").on(t.cupId, t.userId)]);

// People waiting for a place in a full cup.
export const reserves = pgTable("reserves", {
  id: serial("id").primaryKey(),
  cupId: integer("cup_id").notNull().references(() => cups.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""), // private, like the one on an entry
  createdAt: createdAt(),
}, (t) => [uniqueIndex("reserves_cup_user").on(t.cupId, t.userId)]);

export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  cupId: integer("cup_id").notNull().references(() => cups.id, { onDelete: "cascade" }),
  stage: text("stage").$type<"table" | "ko" | "flag" | "friendly">().notNull().default("ko"), // league and group matches, or the knockout
  grp: integer("grp").notNull().default(0),
  round: integer("round").notNull(), // 0 is the first round
  slot: integer("slot").notNull(), // position in the round, from the top
  homeId: integer("home_id").references(() => entries.id),
  awayId: integer("away_id").references(() => entries.id),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  homePens: integer("home_pens"),
  awayPens: integer("away_pens"),
  winnerId: integer("winner_id").references(() => entries.id),
  walkover: boolean("walkover").notNull().default(false),
  state: matchState("state").notNull().default("scheduled"),
  playAt: when("play_at"),
  streamUrl: text("stream_url").notNull().default(""),
  remindedAt: when("reminded_at"), // when players were told it starts soon
  dueAt: when("due_at"), // midnight at the end of the last day to play it, or a set hour for the flag
  warnedAt: when("warned_at"), // when players got the last warning before that
  chasedAt: when("chased_at"), // when organisers were asked to decide it
  extended: boolean("extended").notNull().default(false), // given one extra day
}, (t) => [uniqueIndex("matches_place").on(t.cupId, t.stage, t.round, t.slot), index("matches_state").on(t.state), index("matches_due").on(t.dueAt)]);

// One player's own plan for a match: a reminder, whether they're ready, and a time they've suggested.
export const plans = pgTable("plans", {
  matchId: integer("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  remindAt: when("remind_at"),
  readyAt: when("ready_at"),
  offerAt: when("offer_at"),
}, (t) => [primaryKey({ columns: [t.matchId, t.userId] }), index("plans_remind").on(t.remindAt)]);

// Competition set-ups the organiser saved to use again.
export const styles = pgTable("styles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  format: jsonb("format").$type<Format>().notNull(),
  roundDays: integer("round_days").notNull(),
  rules: text("rules").notNull().default(""),
  createdAt: createdAt(),
});

// The flag: one player holds it until someone beats them. Its matches live in `matches` under one hidden cup, so they
// get the same match page, screenshots and deadlines as any other.
export const flagState = pgTable("flag_state", {
  id: integer("id").primaryKey().default(1),
  cupId: integer("cup_id").notNull().references(() => cups.id, { onDelete: "cascade" }),
  paused: boolean("paused").notNull().default(false),
}, (t) => [check("flag_one_row", sql`${t.id} = 1`)]);
// Each time someone has held it. The one with no end is the holder now.
export const flagReigns = pgTable("flag_reigns", {
  id: serial("id").primaryKey(),
  entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
  how: text("how").notNull(),
  defences: integer("defences").notNull().default(0),
  startedAt: when("started_at").notNull().defaultNow(),
  endedAt: when("ended_at"),
}, (t) => [uniqueIndex("flag_one_holder").on(sql`(true)`).where(sql`${t.endedAt} is null`)]);
export const flagQueue = pgTable("flag_queue", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
});
export const flagBouts = pgTable("flag_bouts", {
  matchId: integer("match_id").primaryKey().references(() => matches.id, { onDelete: "cascade" }),
  holderId: integer("holder_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
  challengerId: integer("challenger_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
  outcome: text("outcome").$type<"kept" | "taken" | "void">(), // empty while it's being played
  calledBack: boolean("called_back").notNull().default(false), // the loser has been told they can try again
  startedAt: when("started_at").notNull().defaultNow(),
  endedAt: when("ended_at"),
}, (t) => [uniqueIndex("flag_one_bout").on(sql`(true)`).where(sql`${t.endedAt} is null`)]);

// One player asking another for a friendly. Accepting makes a match under the hidden friendlies cup.
export const challenges = pgTable("challenges", {
  id: serial("id").primaryKey(),
  fromId: integer("from_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  toId: integer("to_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  answer: text("answer").$type<"yes" | "no" | "cancelled" | "late">(), // empty while it's waiting
  matchId: integer("match_id").references(() => matches.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  endedAt: when("ended_at"),
}, (t) => [index("challenges_to").on(t.toId), index("challenges_from").on(t.fromId), index("challenges_match").on(t.matchId)]);

// The latest messages from a YouTube live chat, shared by everyone watching. Cleared after a day.
export type ChatLine = { id: string; name: string; text: string; tag?: string };
export const chats = pgTable("chats", {
  videoId: text("video_id").primaryKey(),
  chatId: text("chat_id").notNull().default(""),
  pageToken: text("page_token").notNull().default(""),
  state: text("state").notNull().default("wait"),
  lines: jsonb("lines").$type<ChatLine[]>().notNull().default([]),
  nextAt: when("next_at").notNull(),
});

// When the site last did a regular job, such as sending reminders.
export const jobs = pgTable("jobs", { name: text("name").primaryKey(), ranAt: when("ran_at").notNull() });

// Someone's own live stream. It drops off the site by itself, in case they forget to end it.
export const streams = pgTable("streams", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  matchId: integer("match_id").references(() => matches.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  endsAt: when("ends_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index("streams_live").on(t.endsAt), index("streams_user").on(t.userId)]);

export const videos = pgTable("videos", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  title: text("title").notNull(),
  createdAt: createdAt(),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  youtubeUrl: text("youtube_url").notNull().default(""),
  tiktokUrl: text("tiktok_url").notNull().default(""),
  whatsappUrl: text("whatsapp_url").notNull().default(""),
  blockedWords: text("blocked_words").notNull().default(""),
  rules: jsonb("rules").$type<Partial<Rules> & { resetAt?: number }>().notNull().default({}), // only what the organiser changed; lib/rules.ts has the rest
}, (t) => [check("settings_one_row", sql`${t.id} = 1`)]);

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
  topic: text("topic").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  videoUrl: text("video_url").notNull().default(""),
  score: integer("score").notNull().default(0),
  pinned: boolean("pinned").notNull().default(false),
  locked: boolean("locked").notNull().default(false),
  removedAt: when("removed_at"),
  editedAt: when("edited_at"),
  createdAt: createdAt(),
}, (t) => [index("posts_new").on(t.createdAt), index("posts_topic").on(t.topic, t.createdAt), index("posts_author").on(t.authorId)]);

// A comment belongs to exactly one thing: a post, a cup or a match.
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  cupId: integer("cup_id").references(() => cups.id, { onDelete: "cascade" }),
  matchId: integer("match_id").references(() => matches.id, { onDelete: "cascade" }),
  lobby: boolean("lobby").notNull().default(false), // the community chat, which belongs to nothing else
  parentId: integer("parent_id").references((): AnyPgColumn => comments.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  sticker: text("sticker"), // a key from lib/stickers.ts, sent instead of words
  voice: boolean("voice").notNull().default(false), // a voice note; the sound itself is in pictures, and is cleared like one
  score: integer("score").notNull().default(0),
  editedAt: when("edited_at"),
  removedAt: when("removed_at"),
  createdAt: createdAt(),
}, (t) => [
  check("comments_one_target", sql`num_nonnulls(${t.postId}, ${t.cupId}, ${t.matchId}) + ${t.lobby}::int = 1`),
  index("comments_lobby").on(t.id).where(sql`${t.lobby}`), index("comments_post").on(t.postId), index("comments_cup").on(t.cupId), index("comments_match").on(t.matchId), index("comments_author").on(t.authorId),
]);

// A picture in a chat message or a post, or a voice note in a chat. The files live in file storage, or in here until that's set up.
// When its message, post or owner goes, it's left belonging to nothing and the tidy-up clears it.
export const pictures = pgTable("pictures", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  commentId: integer("comment_id").references(() => comments.id, { onDelete: "set null" }),
  postId: integer("post_id").references(() => posts.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  smallType: text("small_type"),
  w: integer("w").notNull(),
  h: integer("h").notNull(),
  size: integer("size").notNull(),
  hasSmall: boolean("has_small").notNull(),
  seconds: integer("seconds"), // only voice notes have a length and a wave
  wave: text("wave"),
  stored: boolean("stored").notNull().default(false),
  full: bytes("full"),
  small: bytes("small"),
  createdAt: createdAt(),
}, (t) => [index("pictures_comment").on(t.commentId), index("pictures_post").on(t.postId)]);

// Goes up whenever anything in a chat changes, so an open chat can ask "anything new?" cheaply.
export const rooms = pgTable("rooms", { room: text("room").primaryKey(), version: integer("version").notNull().default(1), pinnedId: integer("pinned_id").references((): AnyPgColumn => comments.id, { onDelete: "set null" }) });

// A chat message that asks something. The question is the message itself.
export const polls = pgTable("polls", {
  commentId: integer("comment_id").primaryKey().references(() => comments.id, { onDelete: "cascade" }),
  options: jsonb("options").$type<string[]>().notNull(),
});
export const pollVotes = pgTable("poll_votes", {
  commentId: integer("comment_id").notNull().references(() => polls.commentId, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  choice: integer("choice").notNull(),
}, (t) => [primaryKey({ columns: [t.commentId, t.userId] })]);

// The organiser's own pictures for the banner at the top of the home page.
export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  pictureId: integer("picture_id").notNull().references(() => pictures.id, { onDelete: "cascade" }),
  place: text("place", { enum: ["first", "last", "cup", "flag"] }).notNull(),
  focus: text("focus", { enum: ["top", "center", "bottom"] }).notNull().default("top"),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  label: text("label").notNull().default(""),
  href: text("href").notNull().default(""),
  shown: boolean("shown").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("banners_picture").on(t.pictureId)]);

// How far each person has read. "posts" is the list of posts.
export const reads = pgTable("reads", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  room: text("room").notNull(),
  lastId: integer("last_id").notNull(),
  seenAt: when("seen_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.room] })]);

export const votes = pgTable("votes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  commentId: integer("comment_id").references(() => comments.id, { onDelete: "cascade" }),
}, (t) => [
  check("votes_one_target", sql`num_nonnulls(${t.postId}, ${t.commentId}) = 1`),
  uniqueIndex("votes_post").on(t.postId, t.userId), uniqueIndex("votes_comment").on(t.commentId, t.userId),
]);

export const reactions = pgTable("reactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  commentId: integer("comment_id").references(() => comments.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
}, (t) => [
  check("reactions_one_target", sql`num_nonnulls(${t.postId}, ${t.commentId}) = 1`),
  uniqueIndex("reactions_post").on(t.postId, t.userId), uniqueIndex("reactions_comment").on(t.commentId, t.userId), index("reactions_user").on(t.userId),
]);

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").references(() => users.id, { onDelete: "set null" }),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  commentId: integer("comment_id").references(() => comments.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  resolvedAt: when("resolved_at"),
  createdAt: createdAt(),
}, (t) => [check("reports_one_target", sql`num_nonnulls(${t.postId}, ${t.commentId}, ${t.userId}) = 1`), index("reports_open").on(t.resolvedAt)]);

export const blocks = pgTable("blocks", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: integer("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.blockedId] })]);

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  href: text("href").notNull(),
  kind: text("kind").notNull().default("match"), // "match", "social" for replies, or "chat" for cup messages
  count: integer("count").notNull().default(1), // how many chat messages this one stands for
  readAt: when("read_at"),
  createdAt: createdAt(),
}, (t) => [index("notifications_user").on(t.userId, t.createdAt)]);

// What each player says the score was. When both agree, the result is saved for them.
export const scoreReports = pgTable("score_reports", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  noShow: boolean("no_show").notNull().default(false), // they say the opponent didn't turn up
  home: integer("home"),
  away: integer("away"),
  homePens: integer("home_pens"),
  awayPens: integer("away_pens"),
  shot: bytes("shot"), // JPEG screenshot, deleted after two weeks
  createdAt: createdAt(),
}, (t) => [uniqueIndex("score_reports_one").on(t.matchId, t.userId)]);

// What happened to a match's result, newest last, so it's always clear who entered or changed it.
export const resultLog = pgTable("result_log", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }), // empty when the site did it
  text: text("text").notNull(), // "2–1, both players agreed"
  shot: bytes("shot"), // added by staff, deleted after two weeks
  createdAt: createdAt(),
}, (t) => [index("result_log_match").on(t.matchId)]);

// One row per phone or browser that asked for alerts. Signing out deletes it.
export const devices = pgTable("devices", {
  endpoint: text("endpoint").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sessionHash: text("session_hash").notNull().references(() => sessions.tokenHash, { onDelete: "cascade" }),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: createdAt(),
}, (t) => [index("devices_user").on(t.userId)]);

// The site's own keys for sending alerts. Made once, on first use.
export const serverKeys = pgTable("server_keys", {
  name: text("name").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
});

export type ScoreReport = typeof scoreReports.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type User = typeof users.$inferSelect;
export type Cup = typeof cups.$inferSelect;
export type Entry = typeof entries.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type Settings = typeof settings.$inferSelect;
