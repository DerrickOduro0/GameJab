import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { getMe } from "./auth";
import { isPlayOff, matchLabel } from "./queries";
import { getDb } from "./db";
import { youtubeId } from "./video";
import { blocks, cups, entries, matches, streams, users } from "./db/schema";

export const HOURS = 4; // how long a player's stream stays up unless they end it
export type Live = { key: string; title: string; by: string; username: string | null; url: string; matchId: number | null; streamId: number | null; ownerId: number | null };

const home = alias(entries, "home"), away = alias(entries, "away");
const games = async () => (await getDb())
  .select({ id: matches.id, state: matches.state, playAt: matches.playAt, matchUrl: matches.streamUrl, cupUrl: cups.streamUrl, cup: cups.name, cupId: cups.id, home: home.name, away: away.name })
  .from(matches).innerJoin(cups, and(eq(cups.id, matches.cupId), eq(cups.status, "live"))).innerJoin(home, eq(home.id, matches.homeId)).innerJoin(away, eq(away.id, matches.awayId))
  .where(ne(matches.state, "done")).orderBy(asc(sql`coalesce(${matches.playAt}, ${matches.dueAt})`), asc(matches.id));

// Everything on air now: matches the organiser marked live, then players' own streams.
export const listLive = cache(async (): Promise<Live[]> => {
  const db = await getDb();
  const me = await getMe();
  const hidden = me ? (await db.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.userId, me.id))).map((b) => b.id) : [];
  const [official, own] = await Promise.all([
    games(),
    db.select({ s: streams, username: users.username }).from(streams).innerJoin(users, eq(users.id, streams.userId))
      .where(and(gt(streams.endsAt, new Date()), or(isNull(users.bannedUntil), lt(users.bannedUntil, new Date())), hidden.length ? notInArray(streams.userId, hidden) : undefined)).orderBy(desc(streams.createdAt)).limit(24),
  ]);
  const seen = new Set<string>();
  return [
    ...official.filter((m) => m.state === "live" && (m.matchUrl || m.cupUrl)).map((m) => ({ key: `m${m.id}`, title: `${m.home} v ${m.away}`, by: m.cup, username: null, url: m.matchUrl || m.cupUrl, matchId: m.id, streamId: null, ownerId: null })),
    ...own.map(({ s, username }) => ({ key: `s${s.id}`, title: s.title, by: username, username, url: s.url, matchId: s.matchId, streamId: s.id, ownerId: s.userId })),
  ].filter((x) => !seen.has(x.url) && seen.add(x.url)).sort((a, b) => Number(youtubeId(b.url) !== null) - Number(youtubeId(a.url) !== null)); // ones that play here come first
});

// Matches that will be shown, soonest first.
export const listUpcoming = cache(async () => (await games()).filter((m) => m.state === "scheduled" && (m.matchUrl || m.cupUrl)).slice(0, 6));

// The unfinished matches someone is playing in, to pick from when they go live.
export async function myMatches(userId: number) {
  const db = await getDb();
  const ids = (await db.select({ id: entries.id }).from(entries).where(eq(entries.userId, userId))).map((e) => e.id);
  if (!ids.length) return [];
  const mine = await db.select({ id: matches.id, stage: matches.stage, grp: matches.grp, round: matches.round, cupId: matches.cupId, cup: cups.name, format: cups.format, home: home.name, away: away.name }).from(matches)
    .innerJoin(cups, eq(cups.id, matches.cupId)).innerJoin(home, eq(home.id, matches.homeId)).innerJoin(away, eq(away.id, matches.awayId))
    .where(and(ne(matches.state, "done"), or(inArray(matches.homeId, ids), inArray(matches.awayId, ids)))).orderBy(asc(matches.round)).limit(60);
  const ko = mine.length ? await db.select({ cupId: matches.cupId, round: matches.round, homeId: matches.homeId, awayId: matches.awayId }).from(matches).where(and(eq(matches.stage, "ko"), inArray(matches.cupId, mine.map((m) => m.cupId)))) : [];
  return mine.map((m) => {
    const here = ko.filter((x) => x.cupId === m.cupId);
    return { id: m.id, label: `${m.home} v ${m.away}, ${m.cup} ${matchLabel(m.format, m, Math.max(0, ...here.map((x) => x.round + 1)), isPlayOff(m.format, here)).toLowerCase()}` };
  });
}
