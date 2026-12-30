import "server-only";
import { and, count, desc, eq, exists, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { getDb } from "./db";
import { cups, entries, flagReigns, matches, users } from "./db/schema";
import { matchName } from "./league";

const home = alias(entries, "home"), away = alias(entries, "away");
const real = eq(cups.sample, false);

// Everything two players have played against each other: cups, leagues, the flag and friendlies. No-shows don't count.
export async function headToHead(a: number, b: number) {
  const rows = await (await getDb()).select({ id: matches.id, stage: matches.stage, cup: cups.name, hs: matches.homeScore, as: matches.awayScore, hp: matches.homePens, ap: matches.awayPens, winner: matches.winnerId, homeId: matches.homeId, homeUser: home.userId })
    .from(matches).innerJoin(cups, eq(cups.id, matches.cupId)).innerJoin(home, eq(home.id, matches.homeId)).innerJoin(away, eq(away.id, matches.awayId))
    .where(and(eq(matches.state, "done"), isNotNull(matches.homeScore), or(and(eq(home.userId, a), eq(away.userId, b)), and(eq(home.userId, b), eq(away.userId, a))))).orderBy(desc(matches.id)).limit(200);
  const list = rows.map((r) => {
    const first = r.homeUser === a, pens = r.hp !== null ? ` (${first ? `${r.hp}–${r.ap}` : `${r.ap}–${r.hp}`} pens)` : "";
    return { id: r.id, where: matchName(r.stage, r.cup), score: (first ? `${r.hs}–${r.as}` : `${r.as}–${r.hs}`) + pens, how: r.winner === null ? ("D" as const) : (r.winner === r.homeId) === first ? ("W" as const) : ("L" as const) };
  });
  const n = (k: string) => list.filter((x) => x.how === k).length;
  return { won: n("W"), drawn: n("D"), lost: n("L"), recent: list.slice(0, 5) };
}
export const usersOf = async (entryIds: number[]) => new Map((await (await getDb()).select({ id: entries.id, userId: entries.userId }).from(entries).where(inArray(entries.id, entryIds))).map((e) => [e.id, e.userId]));

export type BadgeKey = "first" | "fire" | "ten" | "champion" | "flag" | "day" | "wall" | "friends";
export const BADGES: Record<BadgeKey, { name: string; how: string }> = {
  first: { name: "First win", how: "Win a cup, league or flag match" },
  fire: { name: "On fire", how: "Win 5 in a row" },
  wall: { name: "The wall", how: "Win 3 matches without letting one in" },
  ten: { name: "Regular", how: "Play 10 matches" },
  flag: { name: "Flag holder", how: "Take the flag" },
  day: { name: "Hard to beat", how: "Hold the flag for a whole day" },
  champion: { name: "Champion", how: "Win a cup or league" },
  friends: { name: "Recruiter", how: "Bring 3 friends who enter a cup" },
};
// Worked out from the results each time, so a corrected score corrects the badges too.
export async function badgesOf(userId: number): Promise<{ key: BadgeKey; times: number }[]> {
  const db = await getDb();
  const [games, titles, reigns, friends] = await Promise.all([
    db.select({ id: matches.id, hs: matches.homeScore, as: matches.awayScore, winner: matches.winnerId, homeId: matches.homeId, own: entries.id }).from(matches).innerJoin(cups, eq(cups.id, matches.cupId)).innerJoin(entries, or(eq(entries.id, matches.homeId), eq(entries.id, matches.awayId)))
      .where(and(eq(entries.userId, userId), real, eq(matches.state, "done"), isNotNull(matches.homeScore), ne(matches.stage, "friendly"))).orderBy(matches.id),
    db.select({ n: count() }).from(cups).innerJoin(entries, eq(entries.id, cups.championId)).where(and(eq(entries.userId, userId), real, eq(cups.status, "finished"))),
    db.select({ from: flagReigns.startedAt, to: flagReigns.endedAt }).from(flagReigns).innerJoin(entries, eq(entries.id, flagReigns.entryId)).where(eq(entries.userId, userId)),
    invited(userId),
  ]);
  let run = 0, best = 0, walls = 0;
  for (const g of games) {
    const won = g.winner === g.own;
    run = won ? run + 1 : 0; best = Math.max(best, run);
    if (won && (g.homeId === g.own ? g.as : g.hs) === 0) walls++;
  }
  const got: Record<BadgeKey, number> = {
    first: Number(games.some((g) => g.winner === g.own)), fire: Number(best >= 5), wall: Number(walls >= 3), ten: Number(games.length >= 10), flag: Number(reigns.length > 0),
    day: Number(reigns.some((r) => (r.to ?? new Date()).getTime() - r.from.getTime() >= 86_400_000)), champion: titles[0].n, friends: Number(friends.entered >= 3),
  };
  return (Object.keys(BADGES) as BadgeKey[]).filter((k) => got[k] > 0).map((key) => ({ key, times: got[key] }));
}

// Who joined with this person's link, and how many of them went on to enter a cup.
const hasEntered = exists(sql`(select 1 from ${entries} e join ${cups} c on c.id = e.cup_id where e.user_id = ${users.id} and e.status = 'approved' and c.format->>'kind' not in ('flag', 'friendly'))`);
export async function invited(userId: number) {
  const [r] = await (await getDb()).select({ joined: count(), entered: sql<number>`count(*) filter (where ${hasEntered})::int` }).from(users).where(eq(users.invitedBy, userId));
  return r;
}
export const topInviters = cache(async () => {
  const by = alias(users, "inviter");
  return (await getDb()).select({ username: by.username, look: by.look, joined: count(), entered: sql<number>`count(*) filter (where ${hasEntered})::int` }).from(users).innerJoin(by, eq(by.id, users.invitedBy))
    .groupBy(by.id).orderBy(desc(sql`count(*) filter (where ${hasEntered})`), desc(count()), by.username).limit(10);
});

// For the team only: of the cup matches these people should have played, how many they played. A no-show or walking out counts as missed.
export async function turnedUp(userIds: number[]) {
  if (!userIds.length) return new Map<number, { played: number; due: number }>();
  const rows = await (await getDb()).select({ userId: entries.userId, played: sql<number>`count(*) filter (where ${matches.homeScore} is not null)::int`, due: sql<number>`count(*) filter (where ${matches.homeScore} is not null or ${matches.winnerId} is distinct from ${entries.id})::int` })
    .from(matches).innerJoin(cups, eq(cups.id, matches.cupId)).innerJoin(entries, or(eq(entries.id, matches.homeId), eq(entries.id, matches.awayId)))
    .where(and(inArray(entries.userId, userIds), real, eq(matches.state, "done"), isNotNull(matches.homeId), isNotNull(matches.awayId), ne(matches.stage, "friendly"))).groupBy(entries.userId);
  return new Map(rows.map((r) => [r.userId!, { played: r.played, due: r.due }]));
}
