import "server-only";
import { and, asc, count, desc, eq, ilike, isNull, ne, notInArray, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "./db";
import { blocks, comments, cups, entries, matches, notifications, posts, reactions, reports, users, votes } from "./db/schema";
import { getMe } from "./auth";
import type { Topic } from "./forms";
import type { Reacted } from "./stickers";
import type { Look } from "./look";
import type { Target } from "@/app/actions/community";

const blockedBy = cache(async () => {
  const me = await getMe();
  if (!me) return [];
  return (await (await getDb()).select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.userId, me.id))).map((b) => b.id);
});

const postFields = {
  id: posts.id, topic: posts.topic, title: posts.title, body: posts.body, videoUrl: posts.videoUrl, score: posts.score, pinned: posts.pinned, locked: posts.locked,
  removedAt: posts.removedAt, editedAt: posts.editedAt, createdAt: posts.createdAt, authorId: posts.authorId, author: users.username, role: users.role, look: users.look,
  replies: sql<number>`(select count(*)::int from ${comments} c where c.post_id = ${posts.id} and c.removed_at is null)`,
};
const reacted = (column: "post_id" | "comment_id", row: SQL | AnyColumn, me: number) => sql<Reacted>`coalesce((select json_agg(json_build_object('kind', x.kind, 'n', x.n, 'mine', x.mine) order by x.n desc, x.kind) from (select r.kind, count(*)::int as n, bool_or(r.user_id = ${me}) as mine from ${reactions} r where r.${sql.raw(column)} = ${row} group by r.kind) x), '[]'::json)`;
const voted = async () => {
  const me = await getMe();
  return sql<boolean>`${me ? sql`exists (select 1 from ${votes} v where v.post_id = ${posts.id} and v.user_id = ${me.id})` : sql`false`}`;
};

export const PAGE = 20;
export type Sort = "hot" | "new" | "top";

export async function listPosts({ sort = "hot", topic, search, authorId, page = 1, limit = PAGE }: { sort?: Sort; topic?: Topic; search?: string; authorId?: number; page?: number; limit?: number } = {}) {
  const hidden = await blockedBy();
  const where: (SQL | undefined)[] = [isNull(posts.removedAt)];
  if (hidden.length) where.push(or(isNull(posts.authorId), notInArray(posts.authorId, hidden)));
  if (topic) where.push(eq(posts.topic, topic));
  if (authorId) where.push(eq(posts.authorId, authorId));
  if (search) { const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`; where.push(or(ilike(posts.title, like), ilike(posts.body, like))); }
  // Hot: each tenfold jump in upvotes is worth about 12 hours of being newer.
  const hot = sql`log(greatest(${posts.score} + 1, 1)::numeric) + extract(epoch from ${posts.createdAt}) / 43200 desc`;
  const order = sort === "new" ? [desc(posts.createdAt)] : sort === "top" ? [desc(posts.score), desc(posts.createdAt)] : [hot];
  const rows = await (await getDb()).select({ ...postFields, voted: await voted(), reactions: reacted("post_id", posts.id, (await getMe())?.id ?? 0) }).from(posts).leftJoin(users, eq(users.id, posts.authorId))
    .where(and(...where)).orderBy(...(authorId || search ? [] : [desc(posts.pinned)]), ...order, desc(posts.id)).limit(limit + 1).offset((page - 1) * limit);
  return { posts: rows.slice(0, limit), more: rows.length > limit };
}
export type PostView = Awaited<ReturnType<typeof listPosts>>["posts"][number];

export const getPost = cache(async (id: number): Promise<PostView | null> => {
  const [row] = await (await getDb()).select({ ...postFields, voted: await voted(), reactions: reacted("post_id", posts.id, (await getMe())?.id ?? 0) }).from(posts).leftJoin(users, eq(users.id, posts.authorId)).where(eq(posts.id, id));
  return row ?? null;
});

export type CommentView = { id: number; parentId: number | null; body: string; score: number; removed: boolean; createdAt: Date; authorId: number | null; author: string | null; role: string | null; look: Look | null; voted: boolean; sticker: string | null; reactions: Reacted; replies: CommentView[] };

export async function getThread({ kind, id }: Target) {
  const me = await getMe();
  const hidden = new Set(await blockedBy());
  const column = { post: comments.postId, cup: comments.cupId, match: comments.matchId }[kind];
  const mine = me ? sql<boolean>`exists (select 1 from ${votes} v where v.comment_id = ${comments.id} and v.user_id = ${me.id})` : sql<boolean>`false`;
  const rows = await (await getDb()).select({
    id: comments.id, parentId: comments.parentId, body: comments.body, score: comments.score, removedAt: comments.removedAt, createdAt: comments.createdAt,
    authorId: comments.authorId, author: users.username, role: users.role, look: users.look, voted: mine, sticker: comments.sticker, reactions: reacted("comment_id", comments.id, me?.id ?? 0),
  }).from(comments).leftJoin(users, eq(users.id, comments.authorId)).where(eq(column, id)).orderBy(asc(comments.createdAt), asc(comments.id)).limit(1000);
  const all = new Map<number, CommentView>(rows.map(({ removedAt, ...r }) => {
    const removed = removedAt !== null || hidden.has(r.authorId ?? 0);
    return [r.id, { ...r, removed, ...(removed ? { body: "", sticker: null, author: null, authorId: null } : {}), replies: [] }];
  }));
  const top: CommentView[] = [];
  for (const c of all.values()) (c.parentId ? all.get(c.parentId)?.replies : top)?.push(c);
  // A removed comment stays as a gap only while something is under it.
  const tidy = (list: CommentView[]): CommentView[] =>
    list.map((c) => ({ ...c, replies: tidy(c.replies) })).filter((c) => !c.removed || c.replies.length).sort((a, b) => (kind === "post" ? b.score - a.score : 0) || a.createdAt.getTime() - b.createdAt.getTime());
  return { count: [...all.values()].filter((c) => !c.removed).length, comments: kind === "post" ? tidy(top) : tidy(top).reverse() }; // a chat shows the newest first
}

export const getProfile = cache(async (username: string) => {
  const db = await getDb();
  const [user] = await db.select({ id: users.id, username: users.username, role: users.role, gameName: users.gameName, bio: users.bio, look: users.look, team: users.team, club: users.club, createdAt: users.createdAt, bannedUntil: users.bannedUntil })
    .from(users).where(eq(users.username, username.toLowerCase()));
  if (!user) return null;
  const [played, games] = await Promise.all([
    db.select({ entryId: entries.id, cupId: cups.id, name: cups.name, slug: cups.slug, status: cups.status, startsAt: cups.startsAt, championId: cups.championId }).from(entries).innerJoin(cups, eq(cups.id, entries.cupId))
      .where(and(eq(entries.userId, user.id), eq(entries.status, "approved"), sql`${cups.status} <> 'draft'`, sql`${cups.format}->>'kind' <> 'flag'`)).orderBy(desc(cups.createdAt)),
    db.select({ id: matches.id, cupId: matches.cupId, round: matches.round, winner: matches.winnerId, home: matches.homeId, away: matches.awayId, hs: matches.homeScore, as: matches.awayScore }).from(matches)
      .innerJoin(entries, or(eq(entries.id, matches.homeId), eq(entries.id, matches.awayId))).where(and(eq(entries.userId, user.id), eq(matches.state, "done"), ne(matches.stage, "flag"))),
  ]);
  const mine = new Set(played.map((p) => p.entryId));
  const real = games.filter((g) => g.home !== null && g.away !== null);
  const wonCup = (p: (typeof played)[number]) => p.status === "finished" && p.championId === p.entryId;
  return {
    user,
    stats: {
      cups: played.length, titles: played.filter(wonCup).length, played: real.length,
      won: real.filter((g) => mine.has(g.winner ?? 0)).length, goals: real.reduce((n, g) => n + ((mine.has(g.home!) ? g.hs : g.as) ?? 0), 0),
    },
    form: real.sort((a, b) => b.id - a.id).slice(0, 6).reverse().map((g): "W" | "D" | "L" => (mine.has(g.winner ?? 0) ? "W" : g.winner === null && g.hs !== null ? "D" : "L")),
    cups: played.map((p) => ({ ...p, champion: wonCup(p) })),
  };
});

export async function hasBlocked(userId: number) { return (await blockedBy()).includes(userId); }

export const unreadCount = cache(async () => {
  const me = await getMe();
  if (!me) return 0;
  const [{ n }] = await (await getDb()).select({ n: count() }).from(notifications).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  return n;
});

export const openReports = cache(async () => (await (await getDb()).select({ n: count() }).from(reports).where(isNull(reports.resolvedAt)))[0].n);
