import "server-only";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { getDb } from "./db";
import { cups, entries, flagReigns, matches, users } from "./db/schema";
import { defaultLook, type Look } from "./look";

// What everything is worth. Friendlies need no screenshot, so only a few wins against the same player count.
export const POINTS = { title: 10, win: 3, draw: 1, friendly: 1, friendlyMax: 3 };
type Part = { points: number; won: number; played: number };
export type Ranked = { key: string; userId: number | null; name: string; username: string | null; look: Look | null; points: number; titles: number; won: number; played: number; goals: number; cup: Part; flag: Part; friendly: Part };

const home = alias(entries, "home"), away = alias(entries, "away");
const none = (): Part => ({ points: 0, won: 0, played: 0 });

// One table for everything played on GameJab: cups and leagues, the flag and friendlies. Worked out from the results
// each time, so a corrected score corrects the table. A cup taken off the site still counts.
export const getRanking = cache(async (): Promise<{ sample: boolean; table: Ranked[] }> => {
  const db = await getDb();
  const [all, finals] = await Promise.all([
    db.select({ stage: matches.stage, homeId: home.id, awayId: away.id, winner: matches.winnerId, hs: matches.homeScore, as: matches.awayScore, sample: cups.sample }).from(matches)
      .innerJoin(cups, eq(cups.id, matches.cupId)).innerJoin(home, eq(home.id, matches.homeId)).innerJoin(away, eq(away.id, matches.awayId)).where(eq(matches.state, "done")).orderBy(matches.id),
    db.select({ entryId: cups.championId, sample: cups.sample }).from(cups).where(and(eq(cups.status, "finished"), isNotNull(cups.championId))),
  ]);
  const real = all.filter((m) => !m.sample), sample = !real.length && all.length > 0, games = sample ? all : real, won = finals.filter((f) => f.sample === sample);
  const ids = [...new Set([...games.flatMap((g) => [g.homeId, g.awayId]), ...won.map((w) => w.entryId!)])];
  if (!ids.length) return { sample, table: [] };
  const people = await db.select({ id: entries.id, userId: entries.userId, name: entries.name, nameKey: entries.nameKey, username: users.username, look: users.look }).from(entries).leftJoin(users, eq(users.id, entries.userId)).where(inArray(entries.id, ids)).orderBy(entries.id);
  const table = new Map<string, Ranked>(), byEntry = new Map<number, Ranked>();
  for (const p of people) {
    const key = p.userId ? `user ${p.userId}` : `name ${p.nameKey}`;
    const r = table.get(key) ?? { key, userId: p.userId, name: p.name, username: p.username, look: p.look ?? (p.username ? defaultLook(p.username) : null), points: 0, titles: 0, won: 0, played: 0, goals: 0, cup: none(), flag: none(), friendly: none() };
    r.name = p.name; // the newest name they played under
    table.set(key, r); byEntry.set(p.id, r);
  }
  const met = new Map<string, number>();
  for (const g of games) {
    const h = byEntry.get(g.homeId)!, a = byEntry.get(g.awayId)!, kind = g.stage === "flag" || g.stage === "friendly" ? g.stage : "cup";
    if (g.hs === null && (g.winner === null || kind === "friendly")) continue; // nobody turned up
    for (const [me, them, id, f, x] of [[h, a, g.homeId, g.hs, g.as], [a, h, g.awayId, g.as, g.hs]] as const) {
      const part = me[kind], win = g.winner === id;
      part.played++; me.played++; me.goals += (f ?? 0) - (x ?? 0);
      if (win) { part.won++; me.won++; }
      if (kind === "friendly") {
        const pair = `${me.key}/${them.key}`, n = met.get(pair) ?? 0;
        if (win && n < POINTS.friendlyMax) { part.points += POINTS.friendly; met.set(pair, n + 1); }
      } else part.points += win ? POINTS.win : g.winner === null ? POINTS.draw : 0;
    }
  }
  for (const w of won) { const r = byEntry.get(w.entryId!); if (r) { r.titles++; r.cup.points += POINTS.title; } }
  const rows = [...table.values()].map((r) => ({ ...r, points: r.cup.points + r.flag.points + r.friendly.points }));
  return { sample, table: rows.sort((a, b) => b.points - a.points || b.titles - a.titles || b.won - a.won || b.goals - a.goals || a.name.localeCompare(b.name)) };
});

// Everyone who has won a cup or league, newest first.
export const getWinners = cache(async () =>
  (await getDb()).select({ id: cups.id, cup: cups.name, slug: cups.slug, hiddenAt: cups.hiddenAt, name: entries.name, username: users.username, look: users.look }).from(cups)
    .innerJoin(entries, eq(entries.id, cups.championId)).leftJoin(users, eq(users.id, entries.userId)).where(and(eq(cups.status, "finished"), eq(cups.sample, false))).orderBy(desc(cups.id)).limit(20));

// The best anyone has done with the flag.
export const getFlagRecords = cache(async () => {
  const rows = await (await getDb()).select({ name: entries.name, username: users.username, from: flagReigns.startedAt, to: flagReigns.endedAt, defences: flagReigns.defences }).from(flagReigns).innerJoin(entries, eq(entries.id, flagReigns.entryId)).leftJoin(users, eq(users.id, entries.userId)).orderBy(flagReigns.id);
  if (!rows.length) return null;
  const long = (r: (typeof rows)[number]) => (r.to ?? new Date()).getTime() - r.from.getTime();
  const most = rows.reduce((a, b) => (b.defences > a.defences ? b : a));
  return { longest: rows.reduce((a, b) => (long(b) > long(a) ? b : a)), most: most.defences ? most : null };
});
