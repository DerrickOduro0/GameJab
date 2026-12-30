import "server-only";
import { and, asc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { runsCups, type Me } from "./auth";
import { openReports } from "./community";
import { getDb } from "./db";
import { cups, entries, matches, scoreReports, type Cup } from "./db/schema";
import { hasKnockout } from "./league";
import { sameScore } from "./results";
import { isOverdue } from "./status";

export type Job = { cupId?: number; n: number; title: string; text: string; href: string; label: string };
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

// Everything waiting on the team, in one list: results to decide, players to let in, knockouts to start, reports.
export const deskJobs = cache(async (me: Me): Promise<Job[]> => {
  const db = await getDb(), jobs: Job[] = [];
  if (runsCups(me)) {
    const list = await db.select().from(cups).where(and(inArray(cups.status, ["open", "closed", "live"]), sql`${cups.format}->>'kind' <> 'friendly'`, isNull(cups.hiddenAt)));
    const ids = list.map((c) => c.id);
    const [games, said, people] = ids.length ? await Promise.all([
      db.select({ id: matches.id, cupId: matches.cupId, stage: matches.stage, state: matches.state, chasedAt: matches.chasedAt, homeId: matches.homeId, awayId: matches.awayId }).from(matches).where(inArray(matches.cupId, ids)),
      db.select({ matchId: scoreReports.matchId, noShow: scoreReports.noShow, home: scoreReports.home, away: scoreReports.away, homePens: scoreReports.homePens, awayPens: scoreReports.awayPens }).from(scoreReports).innerJoin(matches, and(eq(matches.id, scoreReports.matchId), ne(matches.state, "done"))).orderBy(asc(scoreReports.id)),
      db.select({ id: entries.id, cupId: entries.cupId, status: entries.status, userId: entries.userId }).from(entries).where(inArray(entries.cupId, ids)),
    ]) : [[], [], []];
    const real = (c: Cup) => c.format.kind !== "flag";
    for (const cup of list) {
      const href = real(cup) ? `/organiser/cups/${cup.id}` : "/organiser/flag", mine = games.filter((g) => g.cupId === cup.id);
      // The same rule as the "Needs you" list on the cup's own page.
      const stuck = mine.filter((g) => {
        const r = said.filter((x) => x.matchId === g.id);
        return g.state !== "done" && (g.chasedAt !== null || r.some((x) => x.noShow) || (r.length > 1 && !sameScore(r[0], r[1])) || (r.length === 1 && [g.homeId, g.awayId].some((e) => !people.find((p) => p.id === e)?.userId)));
      });
      const about = { cupId: cup.id, text: cup.name };
      if (stuck.length) jobs.push({ ...about, n: stuck.length, title: many(stuck.length, "result to decide", "results to decide"), href, label: "Decide" });
      if (!real(cup)) continue;
      const tables = mine.filter((g) => g.stage === "table");
      if (cup.status === "live" && hasKnockout(cup.format) && tables.length === mine.length && tables.length > 0 && tables.every((g) => g.state === "done")) jobs.push({ ...about, n: 1, title: "Start the knockout", href, label: "Open" });
      const wait = cup.status === "live" ? 0 : people.filter((p) => p.cupId === cup.id && p.status === "pending").length;
      if (wait) jobs.push({ ...about, n: wait, title: many(wait, "player to confirm", "players to confirm"), href: `${href}?tab=players`, label: "Confirm" });
      if (isOverdue(cup) && !cup.sample) jobs.push({ ...about, n: 1, title: "Start time has passed", href, label: "Sort it out" });
    }
  }
  if (runsCups(me)) for (const c of await db.select({ id: cups.id, name: cups.name, prize: cups.prize, winner: entries.name }).from(cups).innerJoin(entries, eq(entries.id, cups.championId)).where(and(eq(cups.status, "finished"), ne(cups.prize, ""), isNull(cups.prizeGivenAt), isNull(cups.hiddenAt), isNotNull(cups.championId), eq(cups.sample, false))))
    jobs.push({ cupId: c.id, n: 1, title: `Give ${c.winner} the prize`, text: `${c.prize}, for winning ${c.name}`, href: `/organiser/cups/${c.id}`, label: "Open" });
  const reports = await openReports();
  if (reports) jobs.push({ n: reports, title: many(reports, "report to look at", "reports to look at"), text: "Flagged by players", href: "/organiser/reports", label: "Look" });
  return jobs;
});
