import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { getDb, type Tx } from "./db";
import { fillRules } from "./rules";
import { isBye, roundName } from "./cup";
import { groupName, hasTable, standings, type Format, type Row } from "./league";
import { defaultLook, type Look } from "./look";
import { cups, entries, matches, posts, settings, users, videos, type Cup, type Match, type Settings } from "./db/schema";

// Public reads. Nothing here selects a phone number.
// The flag's matches and the friendlies each sit in a cup of their own, which never shows in lists of cups.
export const realCup = sql`${cups.format}->>'kind' not in ('flag', 'friendly')`;
// `username` is set when the player has a GameJab account.
export type Player = { id: number; name: string; username: string | null; look: Look | null };

// Someone with an account keeps the same look everywhere, even if their in-game name differs.
const lookFor = (username: string | null, look: Look | null) => look ?? (username ? defaultLook(username) : null);
// `label` says where a match belongs, like "Semi-finals" or "Group B, matchday 2".
export type MatchView = Omit<Match, "cupId"> & { home: Player | null; away: Player | null; label: string };
export type TableView = { name: string; rows: (Row & { player: Player; out: boolean })[] };
// `rounds` counts knockout rounds, and `days` counts matchdays in the league or groups.
export type CupView = { cup: Cup; players: Player[]; matches: MatchView[]; rounds: number; days: number; tables: TableView[]; champion: Player | null };

export function matchLabel(f: Format, m: Pick<Match, "stage" | "round" | "grp">, rounds: number, playOff: boolean) {
  if (m.stage === "flag") return "Flag match";
  if (m.stage === "friendly") return "Friendly";
  if (m.stage === "table") return `${f.kind === "groups" || f.kind === "groups_knockout" ? `${groupName(m.grp)}, matchday` : "Matchday"} ${m.round + 1}`;
  return playOff && m.round === 0 ? "Play-off" : roundName(m.round, rounds);
}
// After a table, a knockout whose first round lets some players skip it is a play-off.
export const isPlayOff = (f: Format, ko: Pick<Match, "round" | "homeId" | "awayId">[]) => hasTable(f) && ko.some((m) => m.round === 0 && isBye(m));

export const getSettings = cache(async (): Promise<Settings> => {
  const [row] = await (await getDb()).select().from(settings);
  return row ?? { id: 1, youtubeUrl: "", tiktokUrl: "", whatsappUrl: "", blockedWords: "", rules: {} };
});
// Read with whatever is already open, so it's safe in the middle of a change.
export const rulesFrom = async (db: Pick<Tx, "select">) => fillRules((await db.select({ rules: settings.rules }).from(settings))[0]?.rules);
export const getRules = cache(async () => rulesFrom(await getDb()));

export async function viewCup(cup: Cup, only?: number): Promise<CupView> {
  const db = await getDb();
  const [people, rows] = await Promise.all([
    db.select({ id: entries.id, name: entries.name, username: users.username, look: users.look, grp: entries.grp, outAt: entries.outAt }).from(entries).leftJoin(users, eq(users.id, entries.userId))
      .where(and(eq(entries.cupId, cup.id), eq(entries.status, "approved"), only ? sql`exists (select 1 from ${matches} m where m.id = ${only} and ${entries.id} in (m.home_id, m.away_id))` : undefined)).orderBy(asc(entries.createdAt), asc(entries.id)),
    db.select().from(matches).where(and(eq(matches.cupId, cup.id), only ? eq(matches.id, only) : undefined)).orderBy(desc(matches.stage), asc(matches.round), asc(matches.slot)),
  ]);
  const players = people.map(({ id, name, username, look }) => ({ id, name, username, look: lookFor(username, look) }));
  const byId = new Map(players.map((p) => [p.id, p]));
  const find = (id: number | null) => (id === null ? null : (byId.get(id) ?? null));
  const ko = rows.filter((m) => m.stage === "ko"), table = rows.filter((m) => m.stage === "table");
  const rounds = ko.length ? ko.at(-1)!.round + 1 : 0, playOff = isPlayOff(cup.format, ko);
  const list = rows.map(({ cupId: _, ...m }) => ({ ...m, home: find(m.homeId), away: find(m.awayId), label: matchLabel(cup.format, m, rounds, playOff) }));
  const out = new Set(people.filter((p) => p.outAt).map((p) => p.id));
  const groups = table.length ? Math.max(...people.map((p) => p.grp)) + 1 : 0;
  const tables = Array.from({ length: groups }, (_, g) => ({
    name: cup.format.kind === "league" || cup.format.kind === "swiss" ? "Table" : groupName(g),
    rows: standings(cup.format, people.filter((p) => p.grp === g).map((p) => p.id).sort((a, b) => a - b), table.filter((m) => m.grp === g), out).map((r) => ({ ...r, player: byId.get(r.id)!, out: out.has(r.id) })),
  }));
  return { cup, players, matches: list, rounds, days: table.length ? table.at(-1)!.round + 1 : 0, tables, champion: find(cup.championId) };
}

export const getCup = cache(async (slug: string) => {
  const [cup] = await (await getDb()).select().from(cups).where(and(eq(cups.slug, slug), ne(cups.status, "draft"), isNull(cups.hiddenAt)));
  return cup ? viewCup(cup) : null;
});

export const listCups = cache(async () => {
  const db = await getDb();
  const [rows, counts, finals] = await Promise.all([
    db.select().from(cups).where(and(ne(cups.status, "draft"), isNull(cups.hiddenAt), realCup)).orderBy(desc(cups.createdAt)),
    db.select({ cupId: entries.cupId, n: count() }).from(entries).where(eq(entries.status, "approved")).groupBy(entries.cupId),
    db.select({ cupId: cups.id, name: entries.name }).from(cups).innerJoin(entries, eq(entries.id, cups.championId)).where(eq(cups.status, "finished")),
  ]);
  const players = new Map(counts.map((c) => [c.cupId, c.n]));
  const champions = new Map(finals.map((f) => [f.cupId, f.name]));
  return rows.map((cup) => ({ cup, players: players.get(cup.id) ?? 0, champion: champions.get(cup.id) ?? null }));
});

const PRIORITY = { live: 0, open: 1, closed: 2, finished: 3, draft: 4 };

// The cup the home page is about: a real one before a sample, a live one first.
export const getFeaturedCup = cache(async () => {
  const all = await listCups();
  const [top] = all.map((x) => x.cup).sort((a, b) =>
    Number(a.sample) - Number(b.sample) || PRIORITY[a.status] - PRIORITY[b.status] || b.createdAt.getTime() - a.createdAt.getTime());
  return top ? viewCup(top) : null;
});

export const listVideos = cache(async (limit = 60) =>
  (await getDb()).select().from(videos).orderBy(desc(videos.createdAt), desc(videos.id)).limit(limit));

export type Standing = { name: string; username: string | null; look: Look | null; cups: number; titles: number; played: number; won: number; drawn: number; lost: number; scored: number; conceded: number };

export const getLeaderboard = cache(async (): Promise<{ sample: boolean; table: Standing[] }> => {
  const db = await getDb();
  const shown = await db.select({ id: cups.id, status: cups.status, sample: cups.sample, championId: cups.championId }).from(cups).where(and(inArray(cups.status, ["live", "finished"]), realCup));
  const real = shown.filter((c) => !c.sample);
  const used = real.length ? real : shown;
  if (!used.length) return { sample: false, table: [] };
  const ids = used.map((c) => c.id);
  const [people, games] = await Promise.all([
    db.select({ id: entries.id, userId: entries.userId, nameKey: entries.nameKey, username: users.username, look: users.look, name: entries.name, cupId: entries.cupId })
      .from(entries).leftJoin(users, eq(users.id, entries.userId))
      .where(and(inArray(entries.cupId, ids), eq(entries.status, "approved"))).orderBy(asc(entries.id)),
    db.select().from(matches).where(inArray(matches.cupId, ids)).orderBy(asc(matches.round)),
  ]);
  const table = new Map<string, Standing>();
  const byEntry = new Map<number, Standing>();
  for (const p of people) {
    const key = p.userId ? `user ${p.userId}` : `name ${p.nameKey}`;
    const s = table.get(key) ?? { name: p.name, username: p.username, look: lookFor(p.username, p.look), cups: 0, titles: 0, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0 };
    s.name = p.name; // the newest name they played under
    s.cups++;
    table.set(key, s);
    byEntry.set(p.id, s);
  }
  for (const m of games) {
    const home = byEntry.get(m.homeId ?? 0);
    const away = byEntry.get(m.awayId ?? 0);
    if (m.state !== "done" || !home || !away) continue; // a bye is not a match played
    home.played++; away.played++;
    if (m.homeScore === null && m.winnerId === null) { home.lost++; away.lost++; } // neither turned up
    else if (m.winnerId === null) { home.drawn++; away.drawn++; }
    else { const [w, l] = m.winnerId === m.homeId ? [home, away] : [away, home]; w.won++; l.lost++; }
    home.scored += m.homeScore ?? 0; home.conceded += m.awayScore ?? 0;
    away.scored += m.awayScore ?? 0; away.conceded += m.homeScore ?? 0;
  }
  for (const c of used.filter((x) => x.status === "finished")) {
    const winner = byEntry.get(c.championId ?? 0);
    if (winner) winner.titles++;
  }
  const rows = [...table.values()].filter((s) => s.played > 0).sort((a, b) =>
    b.titles - a.titles || b.won - a.won || (b.scored - b.conceded) - (a.scored - a.conceded) || b.scored - a.scored || a.name.localeCompare(b.name));
  return { sample: !real.length, table: rows };
});

export const getMatch = cache(async (id: number) => {
  const db = await getDb();
  const [row] = await db.select({ cup: cups }).from(matches).innerJoin(cups, eq(cups.id, matches.cupId)).where(eq(matches.id, id));
  if (!row) return null;
  const view = await viewCup(row.cup, row.cup.format.kind === "flag" || row.cup.format.kind === "friendly" ? id : undefined); // those two only grow, so just this match
  const match = view.matches.find((m) => m.id === id);
  return match ? { view, match } : null;
});

export type ScoreCard = { match: MatchView; cup: string };

// The strip along the top of the home page: live first, then what's next, then the latest results.
export const getScores = cache(async (): Promise<ScoreCard[]> => {
  const all = await listCups();
  const real = all.filter((c) => !c.cup.sample);
  const views = await Promise.all((real.some((c) => c.cup.status === "live" || c.cup.status === "finished") ? real : all)
    .filter((c) => c.cup.status === "live" || c.cup.status === "finished").slice(0, 3).map((c) => viewCup(c.cup)));
  const cards = views.flatMap((v) => v.matches.filter((m) => m.home && m.away).map((match) => ({ match, cup: v.cup.name })));
  const rank = { live: 0, scheduled: 1, done: 2 };
  const time = (c: ScoreCard) => (c.match.playAt ?? c.match.dueAt)?.getTime() ?? 0;
  const sorted = cards.sort((a, b) => rank[a.match.state] - rank[b.match.state] || (a.match.state === "done" ? time(b) - time(a) || b.match.round - a.match.round : time(a) - time(b)));
  // A league has far more matches to come than fit, so results always keep some room.
  const next = sorted.filter((c) => c.match.state !== "done"), past = sorted.filter((c) => c.match.state === "done");
  return [...next.slice(0, Math.max(8, 14 - past.length)), ...past].slice(0, 14);
});

// The latest flag matches and friendlies with a score. They live in two hidden cups that only grow, so just the newest are read.
export const getSideResults = cache(async (limit = 5): Promise<ScoreCard[]> => {
  const db = await getDb();
  const rows = await db.select({ match: matches, cup: cups }).from(matches).innerJoin(cups, eq(cups.id, matches.cupId))
    .where(and(inArray(matches.stage, ["flag", "friendly"]), eq(matches.state, "done"), isNotNull(matches.homeScore))).orderBy(desc(matches.id)).limit(limit);
  const views = await Promise.all(rows.map((r) => viewCup(r.cup, r.match.id)));
  return views.flatMap((v, i) => { const match = v.matches.find((m) => m.id === rows[i].match.id); return match?.home && match.away ? [{ match, cup: rows[i].match.stage === "flag" ? "The flag" : "Friendly" }] : []; });
});

// Where this person stands in a cup: waiting, in, or turned down.
export const entryIn = async (cupId: number, userId: number) => (await (await getDb()).select({ id: entries.id, status: entries.status }).from(entries).where(and(eq(entries.cupId, cupId), eq(entries.userId, userId))))[0] ?? null;
export const cupsOf = async (userId: number) => new Map((await (await getDb()).select({ cupId: entries.cupId, status: entries.status }).from(entries).where(eq(entries.userId, userId))).map((e) => [e.cupId, e.status]));
