import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import { byWhen, endOfDay, flagWarn, inHours, readyBy, verdict, WARN } from "./days";
import { getDb, type Tx } from "./db";
import { cups, entries, matches, plans, scoreReports, type Match } from "./db/schema";
import { tendFlag } from "./flag";
import { tendFriendlies } from "./friendly";
import { formatWhen } from "./format";
import { notify } from "./notify";
import { rulesFrom } from "./queries";
import { lockCup, recordResult, staffIds, tellPlayers } from "./results";

const pair = async (tx: Tx, m: Match) => {
  const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId!, m.awayId!]));
  return { home: people.find((p) => p.id === m.homeId)!, away: people.find((p) => p.id === m.awayId)! };
};

// Sends the reminders players set for themselves. Each is cleared as it's sent, so none goes twice.
export async function sendOwnReminders() {
  await (await getDb()).transaction(async (tx) => {
    const due = await tx.select({ plan: plans, match: matches }).from(plans).innerJoin(matches, eq(matches.id, plans.matchId)).where(lte(plans.remindAt, new Date())).for("update", { of: plans, skipLocked: true });
    for (const { plan, match } of due) {
      await tx.update(plans).set({ remindAt: null }).where(and(eq(plans.matchId, plan.matchId), eq(plans.userId, plan.userId)));
      if (match.state === "done" || match.homeId === null || match.awayId === null) continue;
      const { home, away } = await pair(tx, match);
      const rival = home.userId === plan.userId ? away.name : home.name;
      await notify(tx, [plan.userId], `Your reminder: play ${rival}${match.playAt && match.playAt > new Date() ? ` at ${formatWhen(match.playAt)}` : match.dueAt ? ` by ${byWhen(match.dueAt)}` : ""}.`, `/matches/${match.id}`);
    }
  });
}

// Warns players a few hours before their day ends.
async function warnPlayers() {
  await (await getDb()).transaction(async (tx) => {
    const { flagHours } = await rulesFrom(tx);
    const soon = await tx.update(matches).set({ warnedAt: new Date() }).where(and(
      ne(matches.state, "done"), isNull(matches.warnedAt), isNotNull(matches.homeId), isNotNull(matches.awayId),
      gt(matches.dueAt, new Date()), lte(matches.dueAt, new Date(Date.now() + WARN)),
      or(ne(matches.stage, "flag"), lte(matches.dueAt, new Date(Date.now() + flagWarn(flagHours)))),
    )).returning();
    for (const m of soon) {
      const said = await tx.select({ id: scoreReports.id }).from(scoreReports).where(eq(scoreReports.matchId, m.id));
      if (!said.length) await tellPlayers(tx, m, (rival) => `Last chance: play ${rival} by ${byWhen(m.dueAt!)}. If you're free, tap “I'm ready to play” now.`);
    }
  });
}

// Settles matches nobody played before the day ended.
async function settleLate() {
  const db = await getDb();
  const late = await db.select({ id: matches.id, cupId: matches.cupId }).from(matches).innerJoin(cups, and(eq(cups.id, matches.cupId), eq(cups.status, "live")))
    .where(and(lte(matches.dueAt, new Date()), ne(matches.state, "done"), isNull(matches.chasedAt), isNotNull(matches.homeId), isNotNull(matches.awayId))).limit(100);
  for (const { id, cupId } of late) {
    try { await db.transaction((tx) => settle(tx, cupId, id)); } catch (error) { console.error(`Match ${id} couldn't be settled:`, error); }
  }
}

async function settle(tx: Tx, cupId: number, id: number) {
  const cup = await lockCup(tx, cupId);
  const [m] = await tx.select().from(matches).where(eq(matches.id, id));
  if (!cup || !m || m.state === "done" || m.chasedAt || !m.dueAt || m.dueAt > new Date() || m.homeId === null || m.awayId === null) return; // changed while we waited
  // Nobody decides a friendly for them: if they haven't agreed a score by now, it just doesn't count.
  if (m.stage === "friendly") return void (await recordResult(tx, cupId, id, { kind: "void" }, { userId: null, how: "no agreed score by the deadline" }));
  const { home, away } = await pair(tx, m);
  const [said, ready] = await Promise.all([
    tx.select({ id: scoreReports.id }).from(scoreReports).where(eq(scoreReports.matchId, id)),
    tx.select({ userId: plans.userId }).from(plans).where(and(eq(plans.matchId, id), lte(plans.readyAt, new Date(m.dueAt.getTime() - readyBy(m))))),
  ]);
  const isReady = (userId: number | null) => ready.some((r) => r.userId === userId);
  const what = verdict({ knockout: m.stage !== "table", extended: m.extended, reports: said.length, live: m.state === "live", accounts: home.userId !== null && away.userId !== null, homeReady: isReady(home.userId), awayReady: isReady(away.userId) });

  const nobody = what === "ask" && m.stage === "flag" && !said.length && !ready.length && m.state !== "live" && home.userId !== null && away.userId !== null; // the challenger just loses their turn

  if (what === "home" || what === "away") {
    await recordResult(tx, cupId, id, { kind: "walkover", winner: what }, { userId: null, how: "settled at the deadline" });
  } else if (what === "draw") {
    await recordResult(tx, cupId, id, { kind: "score", home: 0, away: 0, homePens: null, awayPens: null }, { userId: null, how: "both were ready but didn't play in time" });
  } else if (what === "none" || nobody) {
    await recordResult(tx, cupId, id, { kind: "void" }, { userId: null, how: "neither was ready by the deadline" });
  } else if (what === "extra") {
    const quick = m.stage === "flag", dueAt = quick ? inHours(1) : endOfDay(m.dueAt);
    await tx.update(matches).set({ dueAt, extended: true, warnedAt: quick ? new Date() : null }).where(eq(matches.id, id));
    await tx.update(plans).set({ readyAt: null }).where(eq(plans.matchId, id));
    await tellPlayers(tx, m, (rival) => `You and ${rival} were both ready, so you have one extra ${quick ? "hour" : "day"}. Play by ${byWhen(dueAt)}.`);
  } else {
    await tx.update(matches).set({ chasedAt: new Date() }).where(eq(matches.id, id));
    const why = said.length ? "only has one side's word" : !m.extended && !ready.length ? "wasn't played and neither player was ready" : "wasn't played";
    await notify(tx, await staffIds(tx), `${home.name} v ${away.name} in ${cup.name} ${why}. The deadline has passed, so please decide it.`, m.stage === "flag" ? "/organiser/flag" : `/organiser/cups/${cupId}?tab=results&match=${m.id}`);
  }
}

export async function runMatchDays() {
  await sendOwnReminders();
  await warnPlayers();
  await settleLate();
  await tendFlag();
  await tendFriendlies();
}
