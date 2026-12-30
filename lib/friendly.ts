import "server-only";
import { and, count, desc, eq, gt, gte, inArray, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { getMe, type Me } from "./auth";
import { deadline, lastDay } from "./days";
import { getDb, type Tx } from "./db";
import { blocks, challenges, cups, entries, matches, users, type Cup } from "./db/schema";
import { flagEntry } from "./flag";
import { formatDay } from "./format";
import { done, fail, type FormState } from "./forms";
import { KNOCKOUT } from "./league";
import { defaultLook, type Look } from "./look";
import { notify } from "./notify";
import { rulesFrom } from "./queries";

// Friendlies: one player asks another, and if they accept there's a match to play. A win is worth a point in the rankings.
// Their matches live under one hidden cup, like the flag's, so they get the same match page, chat and score reports.
const MAX_OPEN = 5, DAY = 86_400_000;

// Everyone changing a friendly takes turns on this row.
async function home(tx: Tx): Promise<Cup> {
  await tx.insert(cups).values({ slug: "the-friendlies", name: "Friendlies", status: "live", capacity: 64, format: { ...KNOCKOUT, kind: "friendly" } }).onConflictDoNothing();
  return (await tx.select().from(cups).where(eq(cups.slug, "the-friendlies")).for("update"))[0];
}
const openOne = isNull(challenges.endedAt);

export async function ask(tx: Tx, me: Me, toId: number): Promise<FormState> {
  await home(tx);
  const [them] = await tx.select({ id: users.id, username: users.username, bannedUntil: users.bannedUntil }).from(users).where(eq(users.id, toId));
  if (!them || them.id === me.id) return fail("You can't challenge that account.");
  if (them.bannedUntil && them.bannedUntil > new Date()) return fail(`${them.username} is suspended.`);
  const stopped = await tx.select({ by: blocks.userId }).from(blocks).where(or(and(eq(blocks.userId, me.id), eq(blocks.blockedId, toId)), and(eq(blocks.userId, toId), eq(blocks.blockedId, me.id))));
  if (stopped.length) return fail(stopped.some((b) => b.by === me.id) ? "You've blocked them. Unblock them first." : `${them.username} can't be challenged right now.`);
  const [between] = await tx.select().from(challenges).where(and(openOne, or(and(eq(challenges.fromId, me.id), eq(challenges.toId, toId)), and(eq(challenges.fromId, toId), eq(challenges.toId, me.id)))));
  if (between) return fail(between.fromId === me.id ? "You've already asked. Wait for their answer." : "They've challenged you. Answer that one.");
  if (await playing(tx, me.id, toId)) return fail("You already have a friendly to play against them.");
  const [no] = await tx.select({ id: challenges.id }).from(challenges).where(and(eq(challenges.fromId, me.id), eq(challenges.toId, toId), eq(challenges.answer, "no"), gte(challenges.endedAt, new Date(Date.now() - DAY)))).limit(1);
  if (no) return fail(`${them.username} said no today. Try again tomorrow.`);
  const [{ n }] = await tx.select({ n: count() }).from(challenges).where(and(openOne, eq(challenges.fromId, me.id)));
  if (n >= MAX_OPEN) return fail(`You have ${MAX_OPEN} challenges waiting. Let some be answered first.`);
  const { answerDays } = await rulesFrom(tx);
  await tx.insert(challenges).values({ fromId: me.id, toId });
  await notify(tx, [toId], `${me.username} challenges you to a friendly. Accept or say no.`, "/friendlies");
  return done(`Sent. ${them.username} has ${answerDays} ${answerDays === 1 ? "day" : "days"} to answer.`);
}

const playing = async (tx: Pick<Tx, "select">, a: number, b: number) => (await tx.select({ id: matches.id }).from(challenges).innerJoin(matches, eq(matches.id, challenges.matchId))
  .where(and(sql`${matches.state} <> 'done'`, or(and(eq(challenges.fromId, a), eq(challenges.toId, b)), and(eq(challenges.fromId, b), eq(challenges.toId, a))))).limit(1))[0]?.id;

export async function answer(tx: Tx, me: Me, id: number, yes: boolean): Promise<FormState & { match?: number }> {
  const cup = await home(tx);
  const [c] = await tx.select().from(challenges).where(and(eq(challenges.id, id), eq(challenges.toId, me.id), openOne));
  if (!c) return { ok: false, message: "That challenge is gone." };
  if (!yes) {
    await tx.update(challenges).set({ answer: "no", endedAt: new Date() }).where(eq(challenges.id, id));
    await notify(tx, [c.fromId], `${me.username} can't play a friendly right now.`, "/friendlies");
    return { ok: true, message: "Turned down." };
  }
  const people = await tx.select({ id: users.id, username: users.username, gameName: users.gameName }).from(users).where(inArray(users.id, [c.fromId, c.toId]));
  const from = await flagEntry(tx, cup.id, people.find((p) => p.id === c.fromId)!), to = await flagEntry(tx, cup.id, people.find((p) => p.id === c.toId)!);
  const dueAt = deadline((await rulesFrom(tx)).playDays, null);
  const [m] = await tx.insert(matches).values({ cupId: cup.id, stage: "friendly", round: 0, slot: c.id, homeId: from.id, awayId: to.id, dueAt }).returning({ id: matches.id });
  await tx.update(users).set({ freeUntil: null }).where(inArray(users.id, [c.fromId, c.toId])); // they've found a game
  await tx.update(challenges).set({ answer: "yes", endedAt: new Date(), matchId: m.id }).where(eq(challenges.id, id));
  await notify(tx, [c.fromId], `${to.name} accepted your friendly. Play by the end of ${formatDay(lastDay(dueAt))}.`, `/matches/${m.id}`);
  return { ok: true, message: "", match: m.id };
}

export async function takeBack(tx: Tx, me: Me, id: number): Promise<FormState> {
  await home(tx);
  const [c] = await tx.update(challenges).set({ answer: "cancelled", endedAt: new Date() }).where(and(eq(challenges.id, id), eq(challenges.fromId, me.id), openOne)).returning();
  return c ? done("Taken back.") : fail("They've already answered.");
}

// Challenges nobody answered stop waiting.
export const tendFriendlies = async () => { const db = await getDb(), { answerDays } = await rulesFrom(db); await db.update(challenges).set({ answer: "late", endedAt: new Date() }).where(and(openOne, lt(challenges.createdAt, new Date(Date.now() - answerDays * DAY)))); };

// The people who've said they're free, newest first, with what's already going on between them and whoever's looking.
export async function freeNow(me: Me | null) {
  const db = await getDb(), now = new Date();
  const hidden = me ? (await db.select({ a: blocks.userId, b: blocks.blockedId }).from(blocks).where(or(eq(blocks.userId, me.id), eq(blocks.blockedId, me.id)))).map((x) => (x.a === me.id ? x.b : x.a)) : [];
  const [people, mine, own] = await Promise.all([
    db.select({ ...face, gameName: users.gameName }).from(users).where(and(gt(users.freeUntil, now), or(isNull(users.bannedUntil), lt(users.bannedUntil, now)), me ? ne(users.id, me.id) : undefined, hidden.length ? notInArray(users.id, hidden) : undefined)).orderBy(desc(users.freeUntil)).limit(8),
    me ? db.select({ fromId: challenges.fromId, toId: challenges.toId, endedAt: challenges.endedAt, matchId: challenges.matchId }).from(challenges).leftJoin(matches, eq(matches.id, challenges.matchId)).where(and(or(eq(challenges.fromId, me.id), eq(challenges.toId, me.id)), or(openOne, ne(matches.state, "done")))) : [],
    me ? db.select({ until: users.freeUntil }).from(users).where(eq(users.id, me.id)) : [],
  ]);
  const until = own[0]?.until;
  return { until: until && until > now ? until : null, list: people.map((p) => {
    const c = mine.find((x) => x.fromId === p.id || x.toId === p.id);
    return { ...withLook(p), gameName: p.gameName, state: c && !c.endedAt ? (c.fromId === p.id ? ("asked" as const) : ("sent" as const)) : null, match: c?.endedAt ? c.matchId : null };
  }) };
}

// What the Challenge button should say on someone's profile.
export async function between(me: Me | null, themId: number) {
  if (!me || me.id === themId) return null;
  const db = await getDb();
  const [open] = await db.select().from(challenges).where(and(openOne, or(and(eq(challenges.fromId, me.id), eq(challenges.toId, themId)), and(eq(challenges.fromId, themId), eq(challenges.toId, me.id)))));
  return open ? { state: open.fromId === me.id ? ("sent" as const) : ("asked" as const), id: open.id } : ((id) => (id ? { state: "playing" as const, id } : null))(await playing(db, me.id, themId));
}

const face = { id: users.id, username: users.username, look: users.look };
export type Face = { id: number; username: string; look: Look | null };
const withLook = (p: Face): Face => ({ ...p, look: p.look ?? defaultLook(p.username) });
export async function waitingFor(userId: number) {
  return (await (await getDb()).select({ challenge: challenges.id, at: challenges.createdAt, ...face }).from(challenges).innerJoin(users, eq(users.id, challenges.fromId)).where(and(openOne, eq(challenges.toId, userId))).orderBy(desc(challenges.id)).limit(30)).map((r) => ({ ...r, ...withLook(r) }));
}
export async function myFriendlies() {
  const me = await getMe();
  if (!me) return null;
  const db = await getDb();
  const [asked, sent, games] = await Promise.all([
    waitingFor(me.id),
    db.select({ challenge: challenges.id, at: challenges.createdAt, ...face }).from(challenges).innerJoin(users, eq(users.id, challenges.toId)).where(and(openOne, eq(challenges.fromId, me.id))).orderBy(desc(challenges.id)),
    db.select({ match: matches, ...face, fromId: challenges.fromId }).from(challenges).innerJoin(matches, eq(matches.id, challenges.matchId)).innerJoin(users, sql`${users.id} = case when ${challenges.fromId} = ${me.id} then ${challenges.toId} else ${challenges.fromId} end`)
      .where(or(eq(challenges.fromId, me.id), eq(challenges.toId, me.id))).orderBy(desc(matches.id)).limit(40),
  ]);
  const list = games.map(({ match: m, fromId, ...p }) => {
    const first = fromId === me.id, own = first ? m.homeId : m.awayId;
    return { id: m.id, over: m.state === "done", dueAt: m.dueAt, rival: withLook(p), score: m.homeScore === null ? null : first ? `${m.homeScore}–${m.awayScore}` : `${m.awayScore}–${m.homeScore}`, how: m.homeScore === null ? null : m.winnerId === null ? ("D" as const) : m.winnerId === own ? ("W" as const) : ("L" as const) };
  });
  return { asked, sent: sent.map((r) => ({ ...r, ...withLook(r) })), games: list.filter((g) => !g.over), past: list.filter((g) => g.over) };
}

export async function friendlyRecord(userId: number) {
  const [r] = await (await getDb()).select({ played: count(), won: sql<number>`count(*) filter (where ${matches.winnerId} = ${entries.id})::int`, drawn: sql<number>`count(*) filter (where ${matches.winnerId} is null)::int` })
    .from(matches).innerJoin(entries, or(eq(entries.id, matches.homeId), eq(entries.id, matches.awayId))).where(and(eq(entries.userId, userId), eq(matches.stage, "friendly"), eq(matches.state, "done"), sql`${matches.homeScore} is not null`));
  return r.played ? { ...r, lost: r.played - r.won - r.drawn } : null;
}
