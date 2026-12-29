import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { applyResult, isBye, resultError, type Result } from "./cup";
import type { Tx } from "./db";
import { cups, entries, matches, resultLog, scoreReports, type Match, type ScoreReport } from "./db/schema";
import { done, fail, type FormState } from "./forms";
import { notify } from "./notify";

export const lockCup = async (tx: Tx, id: number) => (await tx.select().from(cups).where(eq(cups.id, id)).for("update"))[0];
export const cupMatches = (tx: Tx, cupId: number) => tx.select().from(matches).where(eq(matches.cupId, cupId)).orderBy(asc(matches.round), asc(matches.slot));

// Sends each player in a match a message that names their opponent.
export async function tellPlayers(tx: Tx, m: Match, text: (rival: string) => string) {
  if (m.homeId === null || m.awayId === null) return;
  const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
  for (const p of people) await notify(tx, [p.userId], text(people.find((x) => x.id !== p.id)!.name), `/matches/${m.id}`);
}

export type By = { userId: number | null; how: string; shot?: Uint8Array | null };
const sayResult = (r: Result, home: string, away: string) =>
  r.kind === "walkover" ? `${r.winner === "home" ? home : away} by no-show` : `${r.home}–${r.away}${r.home === r.away && r.homePens !== null ? ` (${r.homePens}–${r.awayPens} on penalties)` : ""}`;

// Saves or removes a result and moves the bracket on. Used by the organiser, and when both players agree.
export async function recordResult(tx: Tx, cupId: number, matchId: number, result: Result | null, by: By): Promise<FormState> {
  const problem = result && resultError(result);
  if (problem) return fail(problem);
  if (!(await lockCup(tx, cupId))) return fail("That cup no longer exists.");
  const before = await cupMatches(tx, cupId);
  const match = before.find((m) => m.id === matchId);
  if (!match || isBye(match) || match.homeId === null || match.awayId === null) return fail("Both players must be known first.");
  const after = applyResult(before, matchId, result) as Match[];
  const stale = result ? [] : [matchId]; // reports that no longer describe the match
  for (const [i, m] of after.entries()) {
    const old = before[i];
    if (JSON.stringify(m) === JSON.stringify(old)) continue;
    await tx.update(matches).set(m).where(eq(matches.id, m.id));
    if (m.homeId !== old.homeId || m.awayId !== old.awayId) stale.push(m.id);
  }
  if (stale.length) await tx.delete(scoreReports).where(inArray(scoreReports.matchId, stale));
  const names = new Map((await tx.select({ id: entries.id, name: entries.name }).from(entries).where(inArray(entries.id, [match.homeId, match.awayId]))).map((e) => [e.id, e.name]));
  await tx.insert(resultLog).values({ matchId, userId: by.userId, text: result ? `${sayResult(result, names.get(match.homeId)!, names.get(match.awayId)!)}, ${by.how}` : by.how, shot: by.shot ?? null });
  if (result) await tellPlayers(tx, after.find((m) => m.id === matchId)!, (rival) => `The result of your match against ${rival} is in.`);
  const champion = after.at(-1)!.winnerId !== null;
  await tx.update(cups).set({ status: champion ? "finished" : "live" }).where(eq(cups.id, cupId));
  return done(!result ? "Result removed." : champion ? "Result saved. We have a champion." : "Result saved. The bracket is updated.");
}

type Said = Pick<ScoreReport, "noShow" | "home" | "away" | "homePens" | "awayPens">;
export const sameScore = (a: Said, b: Said) =>
  !a.noShow && !b.noShow && a.home === b.home && a.away === b.away && a.homePens === b.homePens && a.awayPens === b.awayPens;
export const sayScore = (r: Said) => (r.noShow ? "a no-show" : `${r.home}–${r.away}${r.homePens !== null ? `, ${r.homePens}–${r.awayPens} on penalties` : ""}`);
