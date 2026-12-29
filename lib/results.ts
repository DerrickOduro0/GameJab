import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { applyResult, isBye, resultError, type Result } from "./cup";
import type { Tx } from "./db";
import { afterBout } from "./flag";
import { deadline, lastDay } from "./days";
import { formatDay } from "./format";
import { buildKnockout, hasKnockout, qualifiers, standings } from "./league";
import { cups, entries, matches, plans, resultLog, scoreReports, users, type Cup, type Match, type ScoreReport } from "./db/schema";
import { done, fail, type FormState } from "./forms";
import { notify } from "./notify";

export const lockCup = async (tx: Tx, id: number) => (await tx.select().from(cups).where(eq(cups.id, id)).for("update"))[0];
export const cupMatches = (tx: Tx, cupId: number) => tx.select().from(matches).where(eq(matches.cupId, cupId)).orderBy(desc(matches.stage), asc(matches.round), asc(matches.slot)); // the table first, then the knockout

// Sends each player in a match a message that names their opponent.
export async function tellPlayers(tx: Tx, m: Match, text: (rival: string) => string) {
  if (m.homeId === null || m.awayId === null) return;
  const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
  for (const p of people) await notify(tx, [p.userId], text(people.find((x) => x.id !== p.id)!.name), `/matches/${m.id}`);
}

export type By = { userId: number | null; how: string; shot?: Uint8Array | null };
// A league match can also be lost by both, when neither player turned up.
export type AnyResult = Result | { kind: "void" };
const sayResult = (r: AnyResult, home: string, away: string) =>
  r.kind === "void" ? "Not played" : r.kind === "walkover" ? `${r.winner === "home" ? home : away} by no-show` : `${r.home}–${r.away}${r.home === r.away && r.homePens !== null ? ` (${r.homePens}–${r.awayPens} on penalties)` : ""}`;

async function writeLog(tx: Tx, m: Match, result: AnyResult | null, by: By) {
  const names = new Map((await tx.select({ id: entries.id, name: entries.name }).from(entries).where(inArray(entries.id, [m.homeId!, m.awayId!]))).map((e) => [e.id, e.name]));
  await tx.insert(resultLog).values({ matchId: m.id, userId: by.userId, text: result ? `${sayResult(result, names.get(m.homeId!)!, names.get(m.awayId!)!)}, ${by.how}` : by.how, shot: by.shot ?? null });
}
const clearPlans = async (tx: Tx, ids: number[]) => {
  if (!ids.length) return;
  await tx.delete(scoreReports).where(inArray(scoreReports.matchId, ids));
  await tx.delete(plans).where(inArray(plans.matchId, ids));
};

// Saves or removes a result and moves the competition on. Used by the organiser, and when both players agree.
export async function recordResult(tx: Tx, cupId: number, matchId: number, result: AnyResult | null, by: By): Promise<FormState> {
  const cup = await lockCup(tx, cupId);
  if (!cup) return fail("That cup no longer exists.");
  const all = await cupMatches(tx, cupId);
  const match = all.find((m) => m.id === matchId);
  if (!match || match.homeId === null || match.awayId === null || (match.stage === "ko" && isBye(match))) return fail("Both players must be known first.");
  if (match.stage === "friendly") return friendlyResult(tx, match, result, by);
  if (match.stage === "flag") return flagResult(tx, cup, match, result, by);
  return match.stage === "table" ? tableResult(tx, cup, all, match, result, by) : knockoutResult(tx, cup, all.filter((m) => m.stage === "ko"), match, result, by);
}

async function friendlyResult(tx: Tx, match: Match, result: AnyResult | null, by: By): Promise<FormState> {
  if (!result || match.state === "done") return fail("A friendly's result can't be changed once it's in.");
  await tx.update(matches).set(tableScore(match, result)).where(eq(matches.id, match.id));
  await writeLog(tx, match, result, by);
  await tellPlayers(tx, match, (rival) => (result.kind === "void" ? `Your friendly against ${rival} wasn't settled in time, so it doesn't count.` : `The result of your friendly against ${rival} is in.`));
  return done("Result saved.");
}

async function flagResult(tx: Tx, cup: Cup, match: Match, result: AnyResult | null, by: By): Promise<FormState> {
  if (!result || match.state === "done") return fail("The next match may already be on, so a flag result can't be changed. Hand the flag to the right player instead.");
  const set = tableScore(match, result);
  await tx.update(matches).set(set).where(eq(matches.id, match.id));
  await writeLog(tx, match, result, by);
  return done(`Result saved. ${await afterBout(tx, cup, { ...match, ...set })}`);
}

async function knockoutResult(tx: Tx, cup: Cup, before: Match[], match: Match, result: AnyResult | null, by: By): Promise<FormState> {
  if (result?.kind === "void") return fail("Someone has to go through.");
  const problem = result && resultError(result);
  if (problem) return fail(problem);
  const after = applyResult(before, match.id, result) as Match[];
  const fresh: Match[] = []; // matches that now have both players
  const stale = result ? [] : [match.id]; // reports that no longer describe the match
  for (const [i, m] of after.entries()) {
    const old = before[i];
    if (JSON.stringify(m) === JSON.stringify(old)) continue;
    if (m.homeId !== old.homeId || m.awayId !== old.awayId) {
      stale.push(m.id);
      const both = m.homeId !== null && m.awayId !== null;
      Object.assign(m, { warnedAt: null, chasedAt: null, extended: false, dueAt: both && cup.roundDays ? deadline(cup.roundDays, null) : null, ...(cup.roundDays && { playAt: null, remindedAt: null }) });
      if (m.dueAt) fresh.push(m);
    }
    await tx.update(matches).set(m).where(eq(matches.id, m.id));
  }
  await clearPlans(tx, stale);
  for (const m of fresh) await tellPlayers(tx, m, (rival) => `You play ${rival} next. Play it by the end of ${formatDay(lastDay(m.dueAt!))}.`);
  await writeLog(tx, match, result, by);
  if (result) await tellPlayers(tx, match, (rival) => `The result of your match against ${rival} is in.`);
  const championId = after.at(-1)!.winnerId;
  await tx.update(cups).set({ status: championId ? "finished" : "live", championId }).where(eq(cups.id, cup.id));
  return done(!result ? "Result removed." : championId ? "Result saved. We have a champion." : "Result saved. The bracket is updated.");
}

const LOCKED = "The knockout has started, so table results are locked. Undo the knockout first.";
const blank = { homeScore: null, awayScore: null, homePens: null, awayPens: null, winnerId: null, walkover: false, state: "scheduled" as const };
function tableScore(m: Match, r: AnyResult): Partial<Match> {
  if (r.kind === "void") return { ...blank, walkover: true, state: "done" };
  if (r.kind === "walkover") return { ...blank, walkover: true, state: "done", homeScore: r.winner === "home" ? 3 : 0, awayScore: r.winner === "home" ? 0 : 3, winnerId: r.winner === "home" ? m.homeId : m.awayId };
  return { ...blank, state: "done", homeScore: r.home, awayScore: r.away, winnerId: r.home === r.away ? null : r.home > r.away ? m.homeId : m.awayId };
}
const missed = (m: Match, id: number) => m.state === "done" && m.walkover && (m.homeId === id || m.awayId === id) && m.winnerId !== id;

async function tableResult(tx: Tx, cup: Cup, all: Match[], match: Match, result: AnyResult | null, by: By): Promise<FormState> {
  if (all.some((m) => m.stage === "ko")) return fail(LOCKED);
  const set = result ? tableScore(match, result) : { ...blank, ...(cup.roundDays && match.dueAt && match.dueAt <= new Date() && { dueAt: deadline(cup.roundDays, null), warnedAt: null, chasedAt: null }) };
  await tx.update(matches).set(set).where(eq(matches.id, match.id));
  Object.assign(match, set); // `all` holds this same match
  if (!result) await clearPlans(tx, [match.id]);
  await writeLog(tx, match, result, by);
  if (result) await tellPlayers(tx, match, (rival) => (result.kind === "void" ? `You and ${rival} didn't play in time, so you both lose that match.` : `The result of your match against ${rival} is in.`));
  let gone = "";
  if (cup.format.misses) for (const id of [match.homeId!, match.awayId!]) {
    if (all.filter((m) => missed(m, id)).length < cup.format.misses) continue;
    const name = await takeOut(tx, cup, all, id, null);
    if (name) gone += ` ${name} has missed ${cup.format.misses} and is out.`;
  }
  const ended = await closeTable(tx, cup, all);
  return done((!result ? "Result removed." : ended ? (hasKnockout(cup.format) ? "Result saved. Every table match is done, so you can start the knockout." : "Result saved. The competition is finished.") : "Result saved. The table is updated.") + gone);
}

// Once every table match is played: a league has its champion, and a group stage is ready for its knockout.
async function closeTable(tx: Tx, cup: Cup, all: Match[]): Promise<boolean> {
  const ended = all.filter((m) => m.stage === "table").every((m) => m.state === "done");
  const knockout = hasKnockout(cup.format);
  let championId: number | null = null;
  if (ended && cup.format.kind === "league") {
    const people = await tx.select().from(entries).where(and(eq(entries.cupId, cup.id), eq(entries.status, "approved"))).orderBy(asc(entries.id));
    championId = standings(cup.format, people.map((p) => p.id), all, new Set(people.filter((p) => p.outAt).map((p) => p.id)))[0]?.id ?? null;
  }
  await tx.update(cups).set({ status: ended && !knockout ? "finished" : "live", championId }).where(eq(cups.id, cup.id));
  if (ended && knockout) await notify(tx, await staffIds(tx), `Every table match in ${cup.name} is done. Check the table, then start the knockout.`, `/organiser/cups/${cup.id}`);
  return ended;
}
export const staffIds = async (tx: Tx) => (await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser"]))).map((u) => u.id);

const GONE = "taken out of the competition";
// Someone leaves a league or group. Their unplayed matches go to their opponents. Returns their name if they left now.
async function takeOut(tx: Tx, cup: Cup, all: Match[], entryId: number, userId: number | null): Promise<string | null> {
  const [entry] = await tx.update(entries).set({ outAt: new Date() }).where(and(eq(entries.id, entryId), eq(entries.cupId, cup.id), isNull(entries.outAt))).returning();
  if (!entry) return null;
  const out = new Set((await tx.select({ id: entries.id }).from(entries).where(and(eq(entries.cupId, cup.id), isNotNull(entries.outAt)))).map((e) => e.id));
  const left = all.filter((m) => m.stage === "table" && m.state !== "done" && (m.homeId === entryId || m.awayId === entryId));
  for (const m of left) {
    const rival = m.homeId === entryId ? m.awayId! : m.homeId!;
    const result: AnyResult = out.has(rival) ? { kind: "void" } : { kind: "walkover", winner: m.homeId === rival ? "home" : "away" };
    const set = tableScore(m, result);
    await tx.update(matches).set(set).where(eq(matches.id, m.id));
    Object.assign(m, set);
    await writeLog(tx, m, result, { userId, how: `${entry.name} was ${GONE}` });
  }
  await clearPlans(tx, left.map((m) => m.id));
  await notify(tx, [entry.userId], `You've been ${GONE} in ${cup.name}. Message the organiser if that's wrong.`, `/cups/${cup.slug}`);
  return entry.name;
}

export async function leaveTable(tx: Tx, cupId: number, entryId: number, userId: number): Promise<FormState> {
  const cup = await lockCup(tx, cupId);
  const all = cup ? await cupMatches(tx, cupId) : [];
  if (!cup || !all.some((m) => m.stage === "table")) return fail("That only works in a league or group stage.");
  if (all.some((m) => m.stage === "ko")) return fail(LOCKED);
  const name = await takeOut(tx, cup, all, entryId, userId);
  if (!name) return fail("They're already out.");
  await closeTable(tx, cup, all);
  return done(`${name} is out. Their unplayed matches went to their opponents.`);
}

// Undoes that: the matches they lost by leaving are open again.
export async function rejoinTable(tx: Tx, cupId: number, entryId: number, userId: number): Promise<FormState> {
  const cup = await lockCup(tx, cupId);
  const all = cup ? await cupMatches(tx, cupId) : [];
  if (!cup || all.some((m) => m.stage === "ko")) return fail(LOCKED);
  const [entry] = await tx.update(entries).set({ outAt: null }).where(and(eq(entries.id, entryId), eq(entries.cupId, cupId), isNotNull(entries.outAt))).returning();
  if (!entry) return fail("They're not out.");
  const theirs = all.filter((m) => m.stage === "table" && (m.homeId === entryId || m.awayId === entryId));
  const log = theirs.length ? await tx.select({ matchId: resultLog.matchId, text: resultLog.text }).from(resultLog).where(inArray(resultLog.matchId, theirs.map((m) => m.id))).orderBy(asc(resultLog.id)) : [];
  let n = 0;
  for (const m of theirs) {
    if (!log.findLast((l) => l.matchId === m.id)?.text.endsWith(`${entry.name} was ${GONE}`)) continue;
    const set = { ...blank, chasedAt: null, warnedAt: null, ...(cup.roundDays && m.dueAt && m.dueAt <= new Date() && { dueAt: deadline(cup.roundDays, null) }) };
    await tx.update(matches).set(set).where(eq(matches.id, m.id));
    Object.assign(m, set);
    await writeLog(tx, m, null, { userId, how: `${entry.name} was put back` });
    n++;
  }
  await closeTable(tx, cup, all);
  await notify(tx, [entry.userId], `You're back in ${cup.name}.`, `/cups/${cup.slug}`);
  return done(`${entry.name} is back, with ${n} ${n === 1 ? "match" : "matches"} to play.`);
}

// Turns the finished tables into a bracket.
export async function openKnockout(tx: Tx, cupId: number): Promise<FormState> {
  const cup = await lockCup(tx, cupId);
  if (!cup || cup.format.kind === "knockout" || !hasKnockout(cup.format)) return fail("This competition has no knockout to start.");
  const all = await cupMatches(tx, cupId);
  if (all.some((m) => m.stage === "ko")) return fail("The knockout has already started.");
  const left = all.filter((m) => m.state !== "done").length;
  if (!all.length || left) return fail(`${left} ${left === 1 ? "match is" : "matches are"} still to play in the table.`);
  const people = await tx.select().from(entries).where(and(eq(entries.cupId, cupId), eq(entries.status, "approved"))).orderBy(asc(entries.id));
  const out = new Set(people.filter((p) => p.outAt).map((p) => p.id));
  const groups = Math.max(...people.map((p) => p.grp)) + 1;
  const tables = Array.from({ length: groups }, (_, g) => standings(cup.format, people.filter((p) => p.grp === g).map((p) => p.id), all.filter((m) => m.grp === g), out));
  const seeds = qualifiers(cup.format, tables, out);
  if (seeds.length < 2) return fail("Fewer than two players are left, so there's nobody to play a knockout.");
  const due = cup.roundDays ? deadline(cup.roundDays, null) : null;
  await tx.insert(matches).values(buildKnockout(seeds).map(({ id: _, ...m }) => ({ ...m, cupId, stage: "ko" as const, dueAt: m.homeId !== null && m.awayId !== null && m.state !== "done" ? due : null })));
  const through = new Set(seeds), accounts = (yes: boolean) => people.filter((p) => through.has(p.id) === yes).map((p) => p.userId);
  await notify(tx, accounts(true), `You're through to the knockout in ${cup.name}. See who you play.`, `/cups/${cup.slug}`);
  await notify(tx, accounts(false), `The knockout in ${cup.name} has started. You didn't go through this time.`, `/cups/${cup.slug}`);
  return done(`The knockout has started with ${seeds.length} players.`);
}

type Said = Pick<ScoreReport, "noShow" | "home" | "away" | "homePens" | "awayPens">;
export const sameScore = (a: Said, b: Said) =>
  !a.noShow && !b.noShow && a.home === b.home && a.away === b.away && a.homePens === b.homePens && a.awayPens === b.awayPens;
export const sayScore = (r: Said) => (r.noShow ? "a no-show" : `${r.home}–${r.away}${r.homePens !== null ? `, ${r.homePens}–${r.awayPens} on penalties` : ""}`);
