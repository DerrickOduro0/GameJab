import "server-only";
import { and, desc, eq, gt, inArray, isNull, lt, ne, notInArray, sql } from "drizzle-orm";
import type { Me } from "./auth";
import { blockedBy, reacted } from "./community";
import { getDb, type Tx } from "./db";
import { comments, cups, matches, notifications, pictures, polls, pollVotes, posts, reads, rooms, users } from "./db/schema";
import { getHolder } from "./flag";
import type { Person, Room, RoomData } from "./rooms";
import { isSticker, STICKERS } from "./stickers";

export const PAGE = 50;
export const inRoom = (kind: "lobby" | "cup" | "match", id: number) => (kind === "lobby" ? eq(comments.lobby, true) : eq(kind === "cup" ? comments.cupId : comments.matchId, id));
export const roomOf = (c: { lobby: boolean; cupId: number | null; matchId: number | null }): Room | null => (c.lobby ? "lobby" : c.cupId ? `cup-${c.cupId}` : c.matchId ? `match-${c.matchId}` : null);

// Tells every open copy of a chat that something changed.
export const bump = (tx: Pick<Tx, "insert">, room: Room) => tx.insert(rooms).values({ room }).onConflictDoUpdate({ target: rooms.room, set: { version: sql`${rooms.version} + 1` } });
export const bumpAll = (tx: Pick<Tx, "update">) => tx.update(rooms).set({ version: sql`${rooms.version} + 1` });
export async function bumpFor(tx: Pick<Tx, "insert" | "select">, commentId: number) {
  const [c] = await tx.select({ lobby: comments.lobby, cupId: comments.cupId, matchId: comments.matchId }).from(comments).where(eq(comments.id, commentId));
  const room = c && roomOf(c);
  if (room) await bump(tx, room);
}
export const versionOf = async (room: Room) => (await (await getDb()).select({ v: rooms.version }).from(rooms).where(eq(rooms.room, room)))[0]?.v ?? 0;

// What a chat is called and where it lives, or nothing if it isn't open to read.
export async function aboutRoom(db: Pick<Tx, "select">, kind: "lobby" | "cup" | "match", id: number) {
  if (kind === "lobby") return { title: "the community chat", href: "/community" };
  if (kind === "cup") {
    const [c] = await db.select({ name: cups.name, slug: cups.slug, status: cups.status, hiddenAt: cups.hiddenAt }).from(cups).where(eq(cups.id, id));
    return c && c.status !== "draft" && !c.hiddenAt ? { title: c.name, href: `/cups/${c.slug}?view=chat` } : null;
  }
  return (await db.select({ id: matches.id }).from(matches).where(eq(matches.id, id))).length ? { title: "a match", href: `/matches/${id}` } : null;
}

export const inShort = (c: { body: string; sticker: string | null; voice?: boolean }, max = 90) => {
  if (c.voice) return "Voice note";
  if (!c.body && !isSticker(c.sticker)) return "Picture";
  const line = isSticker(c.sticker) ? `Sticker: ${STICKERS[c.sticker]}` : c.body.replace(/\s+/g, " ");
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
};

export async function readRoom(kind: "lobby" | "cup" | "match", id: number, room: Room, me: Me | null, before?: number): Promise<RoomData> {
  const db = await getDb();
  const v = await versionOf(room); // read first, so a message that lands in between is fetched next time
  const [hidden, holder] = await Promise.all([blockedBy(), getHolder()]);
  const rows = await db.select({ id: comments.id, by: comments.authorId, at: comments.createdAt, text: comments.body, sticker: comments.sticker, voice: comments.voice, editedAt: comments.editedAt, parentId: comments.parentId, name: users.username, role: users.role, look: users.look, reactions: reacted("comment_id", comments.id, me?.id ?? 0) })
    .from(comments).leftJoin(users, eq(users.id, comments.authorId))
    .where(and(inRoom(kind, id), isNull(comments.removedAt), before ? lt(comments.id, before) : undefined, hidden.length ? sql`(${comments.authorId} is null or ${notInArray(comments.authorId, hidden)})` : undefined))
    .orderBy(desc(comments.id)).limit(PAGE + 1);
  const list = rows.slice(0, PAGE).reverse();
  const files = list.length ? await db.select({ id: pictures.id, w: pictures.w, h: pictures.h, type: pictures.type, seconds: pictures.seconds, wave: pictures.wave, commentId: pictures.commentId }).from(pictures).where(inArray(pictures.commentId, list.map((r) => r.id))) : [];
  const pics = new Map(files.filter((p) => p.seconds === null).map((p) => [p.commentId, { id: p.id, w: p.w, h: p.h, moves: p.type === "image/gif" }]));
  const voices = new Map(files.filter((p) => p.seconds !== null).map((p) => [p.commentId, { id: p.id, seconds: p.seconds!, wave: p.wave ?? "" }]));
  const asked = list.length ? await db.select().from(polls).where(inArray(polls.commentId, list.map((r) => r.id))) : [];
  const said = asked.length ? await db.select().from(pollVotes).where(inArray(pollVotes.commentId, asked.map((a) => a.commentId))) : [];
  const poll = (id: number) => {
    const p = asked.find((a) => a.commentId === id), votes = said.filter((x) => x.commentId === id);
    return p ? { options: p.options.map((text, i) => ({ text, n: votes.filter((x) => x.choice === i).length })), mine: votes.find((x) => x.userId === me?.id)?.choice ?? null } : null;
  };
  const [pin] = await db.select({ id: comments.id, body: comments.body, sticker: comments.sticker, voice: comments.voice, authorId: comments.authorId, by: users.username }).from(rooms).innerJoin(comments, and(eq(comments.id, rooms.pinnedId), isNull(comments.removedAt))).leftJoin(users, eq(users.id, comments.authorId)).where(eq(rooms.room, room));
  const parents = list.flatMap((r) => r.parentId ?? []);
  const quoted = parents.length ? await db.select({ id: comments.id, body: comments.body, sticker: comments.sticker, voice: comments.voice, removedAt: comments.removedAt, authorId: comments.authorId, name: users.username }).from(comments).leftJoin(users, eq(users.id, comments.authorId)).where(inArray(comments.id, parents)) : [];
  const people: Record<number, Person> = {};
  for (const r of list) if (r.by && r.name) people[r.by] = { name: r.name, role: r.role!, look: r.look, flag: holder?.username === r.name };
  return {
    v, people, pinned: pin && !hidden.includes(pin.authorId ?? 0) ? { id: pin.id, by: pin.by, text: inShort(pin, 140) } : null, more: rows.length > PAGE,
    msgs: list.map((r) => {
      const q = quoted.find((x) => x.id === r.parentId), gone = !q || q.removedAt !== null || hidden.includes(q.authorId ?? 0);
      return { id: r.id, by: r.by, at: r.at.toISOString(), text: r.text, sticker: r.sticker, pic: pics.get(r.id) ?? null, voice: voices.get(r.id) ?? null, spoken: r.voice, poll: poll(r.id), edited: r.editedAt !== null, reactions: r.reactions, quote: r.parentId ? { id: r.parentId, by: gone ? null : q.name, text: gone ? "Message not available" : inShort(q) } : null };
    }),
  };
}

export async function lastRead(me: Me | null, room: string) {
  if (!me) return 0;
  return (await (await getDb()).select({ id: reads.lastId }).from(reads).where(and(eq(reads.userId, me.id), eq(reads.room, room))))[0]?.id ?? 0;
}
export async function markRead(userId: number, room: string, lastId: number) {
  await (await getDb()).insert(reads).values({ userId, room, lastId }).onConflictDoUpdate({ target: [reads.userId, reads.room], set: { lastId: sql`greatest(${reads.lastId}, ${lastId})`, seenAt: new Date() } });
}
export const clearAlerts = async (userId: number, href: string) => (await (await getDb()).update(notifications).set({ readAt: new Date() })
  .where(and(eq(notifications.userId, userId), inArray(notifications.kind, ["chat", "social", "react"]), isNull(notifications.readAt), sql`split_part(${notifications.href}, '#', 1) = ${href}`)).returning({ id: notifications.id })).length > 0;

export const newestPost = async () => (await (await getDb()).select({ id: posts.id }).from(posts).orderBy(desc(posts.id)).limit(1))[0]?.id;

// Whether there's anything this person hasn't seen yet.
export async function hasNew(me: Me | null, kind: "lobby" | "cup" | "posts", id = 0) {
  if (!me) return false;
  const db = await getDb(), last = await lastRead(me, kind === "posts" ? "posts" : kind === "lobby" ? "lobby" : `cup-${id}`);
  const rows = kind === "posts" ? await db.select({ id: posts.id }).from(posts).where(and(gt(posts.id, last), isNull(posts.removedAt), ne(posts.authorId, me.id))).limit(1)
    : await db.select({ id: comments.id }).from(comments).where(and(inRoom(kind, id), gt(comments.id, last), isNull(comments.removedAt), ne(comments.authorId, me.id))).limit(1);
  return rows.length > 0;
}
