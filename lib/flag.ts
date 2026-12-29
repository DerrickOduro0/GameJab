import "server-only";
import { and, asc, count, desc, eq, gte, lte, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { cache } from "react";
import { getMe, isBanned } from "./auth";
import { byWhen, flagAwake, inHours } from "./days";
import { getDb, type Tx } from "./db";
import { cups, entries, flagBouts, flagQueue, flagReigns, flagState, matches, plans, resultLog, users, type Cup, type Match } from "./db/schema";
import { formatTime } from "./format";
import { done, fail, type FormState } from "./forms";
import { KNOCKOUT } from "./league";
import { defaultLook, type Look } from "./look";
import { notify } from "./notify";
import { rulesFrom } from "./queries";
import { clock } from "./rules";

const HOUR = 3_600_000;
const again = (hours: number) => (hours ? `You can challenge them again in ${hours} ${hours === 1 ? "hour" : "hours"}.` : "You can challenge them again now.");
const MAX_LINE = 20;

export type Holder = { entryId: number; name: string; username: string | null; look: Look | null };
const player = { entryId: entries.id, name: entries.name, username: users.username, look: users.look };
const withLook = <T extends { username: string | null; look: Look | null }>(p: T): T => ({ ...p, look: p.look ?? (p.username ? defaultLook(p.username) : null) });

// Who holds the flag now. Asked once per page, however many names are on it.
export const getHolder = cache(async (): Promise<(Holder & { since: Date; defences: number }) | null> => {
  const [row] = await (await getDb()).select({ ...player, since: flagReigns.startedAt, defences: flagReigns.defences }).from(flagReigns)
    .innerJoin(entries, eq(entries.id, flagReigns.entryId)).leftJoin(users, eq(users.id, entries.userId)).where(isNull(flagReigns.endedAt)).limit(1);
  return row ? withLook(row) : null;
});

// The flag match being played, if there is one.
export const getBout = cache(async () => {
  const db = await getDb();
  const [row] = await db.select({ match: matches, bout: flagBouts }).from(flagBouts).innerJoin(matches, eq(matches.id, flagBouts.matchId)).where(isNull(flagBouts.endedAt)).limit(1);
  if (!row) return null;
  const people = (await db.select(player).from(entries).leftJoin(users, eq(users.id, entries.userId)).where(inArray(entries.id, [row.bout.holderId, row.bout.challengerId]))).map(withLook);
  return { match: row.match, holder: people.find((p) => p.entryId === row.bout.holderId)!, challenger: people.find((p) => p.entryId === row.bout.challengerId)! };
});

export async function getFlag() {
  const db = await getDb();
  const me = await getMe();
  const [holder, bout, [state], line, past, [mine]] = await Promise.all([
    getHolder(), getBout(), db.select().from(flagState),
    db.select({ ...player, userId: flagQueue.userId }).from(flagQueue).innerJoin(entries, eq(entries.id, flagQueue.entryId)).innerJoin(users, eq(users.id, flagQueue.userId)).orderBy(asc(flagQueue.id)),
    db.select({ ...player, id: flagReigns.id, from: flagReigns.startedAt, to: flagReigns.endedAt, defences: flagReigns.defences, how: flagReigns.how }).from(flagReigns)
      .innerJoin(entries, eq(entries.id, flagReigns.entryId)).leftJoin(users, eq(users.id, entries.userId)).orderBy(desc(flagReigns.id)).limit(200),
    me ? db.select({ alerts: users.flagAlerts }).from(users).where(eq(users.id, me.id)) : [],
  ]);
  const [entry] = me && holder && state ? await db.select({ id: entries.id }).from(entries).where(and(eq(entries.cupId, state.cupId), eq(entries.userId, me.id))) : [];
  const wait = entry ? await waitUntil(db, entry.id, holder!.entryId) : null;
  return { started: !!state, paused: state?.paused ?? false, cupId: state?.cupId ?? null, holder, bout, line: line.map(withLook), past: past.map(withLook), alerts: mine?.alerts ?? false, wait };
}

// How long someone has held it, in the largest unit that fits.
export function heldFor(from: Date, to = new Date()) {
  const hours = Math.floor((to.getTime() - from.getTime()) / 3_600_000);
  if (hours < 1) return "less than an hour";
  const [n, unit] = hours < 24 ? [hours, "hour"] : [Math.floor(hours / 24), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}
export const defended = (n: number) => (n ? `${n} ${n === 1 ? "defence" : "defences"}` : "no defences yet");

// ---------- changes. Each starts by locking the flag's own row in `cups`, so they take turns.

export async function lockFlag(tx: Tx): Promise<{ cup: Cup; paused: boolean } | null> {
  const [state] = await tx.select().from(flagState);
  if (!state) return null;
  const [cup] = await tx.select().from(cups).where(eq(cups.id, state.cupId)).for("update");
  const [now] = await tx.select().from(flagState);
  return cup && now ? { cup, paused: now.paused } : null;
}
const reignNow = async (tx: Tx) => (await tx.select({ id: flagReigns.id, entryId: flagReigns.entryId, defences: flagReigns.defences, name: entries.name, userId: entries.userId }).from(flagReigns).innerJoin(entries, eq(entries.id, flagReigns.entryId)).where(isNull(flagReigns.endedAt)))[0];
const boutNow = async (tx: Tx) => (await tx.select().from(flagBouts).where(isNull(flagBouts.endedAt)))[0];

// Someone's place in the flag's list of players, made the first time they need one.
export async function flagEntry(tx: Tx, cupId: number, user: { id: number; username: string; gameName: string }) {
  const [old] = await tx.select().from(entries).where(and(eq(entries.cupId, cupId), eq(entries.userId, user.id)));
  if (old) return old;
  for (const name of [user.gameName, user.username, `${user.username}${user.id}`]) {
    if (!name) continue;
    const [made] = await tx.insert(entries).values({ cupId, userId: user.id, name, nameKey: name.toLowerCase(), status: "approved" }).onConflictDoNothing().returning();
    if (made) return made;
  }
  throw new Error("No free name for this player.");
}

// When this player may challenge the holder again after losing to them, or null if they can now.
export async function waitUntil(tx: Pick<Tx, "select">, entryId: number, holderId: number): Promise<Date | null> {
  const WAIT = (await rulesFrom(tx)).flagWait * HOUR;
  if (!WAIT) return null;
  const [last] = await tx.select({ at: flagBouts.endedAt }).from(flagBouts).where(and(
    gte(flagBouts.endedAt, new Date(Date.now() - WAIT)),
    or(and(eq(flagBouts.holderId, holderId), eq(flagBouts.challengerId, entryId), eq(flagBouts.outcome, "kept")), and(eq(flagBouts.holderId, entryId), eq(flagBouts.challengerId, holderId), eq(flagBouts.outcome, "taken"))),
  )).orderBy(desc(flagBouts.endedAt)).limit(1);
  return last?.at ? new Date(last.at.getTime() + WAIT) : null;
}

// Starts the next flag match, if the holder is free and someone in line may play them.
export async function nextBout(tx: Tx, cup: Cup, paused: boolean) {
  const holder = await reignNow(tx), rules = await rulesFrom(tx);
  if (paused || !holder || !flagAwake(rules) || (await boutNow(tx))) return;
  const line = await tx.select({ id: flagQueue.id, entryId: flagQueue.entryId, name: entries.name, userId: flagQueue.userId, bannedUntil: users.bannedUntil }).from(flagQueue)
    .innerJoin(entries, eq(entries.id, flagQueue.entryId)).innerJoin(users, eq(users.id, flagQueue.userId)).orderBy(asc(flagQueue.id));
  for (const next of line) {
    if (next.entryId === holder.entryId || isBanned(next)) { await tx.delete(flagQueue).where(eq(flagQueue.id, next.id)); continue; }
    if (await waitUntil(tx, next.entryId, holder.entryId)) continue; // keeps their place, in case the flag moves
    const [{ last }] = await tx.select({ last: count() }).from(matches).where(eq(matches.cupId, cup.id));
    const dueAt = inHours(rules.flagHours);
    const [m] = await tx.insert(matches).values({ cupId: cup.id, stage: "flag", round: 0, slot: last, homeId: holder.entryId, awayId: next.entryId, dueAt }).returning();
    await tx.insert(flagBouts).values({ matchId: m.id, holderId: holder.entryId, challengerId: next.entryId });
    await tx.delete(flagQueue).where(eq(flagQueue.id, next.id));
    const by = byWhen(dueAt);
    await notify(tx, [holder.userId], `${next.name} wants your flag. Play them by ${by}, or you could lose it.`, `/matches/${m.id}`);
    await notify(tx, [next.userId], `It's your turn. Play ${holder.name} for the flag by ${by}.`, `/matches/${m.id}`);
    return;
  }
}

async function passTo(tx: Tx, entryId: number, how: string) {
  await tx.update(flagReigns).set({ endedAt: new Date() }).where(isNull(flagReigns.endedAt));
  await tx.insert(flagReigns).values({ entryId, how });
  await tx.delete(flagQueue).where(eq(flagQueue.entryId, entryId));
}
const tellFollowers = async (tx: Tx, not: (number | null)[], text: string) =>
  notify(tx, (await tx.select({ id: users.id }).from(users).where(eq(users.flagAlerts, true))).map((u) => u.id).filter((id) => !not.includes(id)), text, "/flag");

// Called once a flag match's score is saved. A win or a draw keeps the flag.
export async function afterBout(tx: Tx, cup: Cup, m: Match): Promise<string> {
  const [state] = await tx.select().from(flagState), { flagWait } = await rulesFrom(tx);
  const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId!, m.awayId!]));
  const holder = people.find((p) => p.id === m.homeId)!, rival = people.find((p) => p.id === m.awayId)!;
  const taken = m.winnerId === rival.id, played = m.homeScore !== null;
  await tx.update(flagBouts).set({ endedAt: new Date(), outcome: taken ? "taken" : played ? "kept" : "void" }).where(eq(flagBouts.matchId, m.id));
  if (taken) {
    await passTo(tx, rival.id, `Beat ${holder.name}`);
    await notify(tx, [rival.userId], "You hold the flag! Everyone will be coming for it.", "/flag");
    await notify(tx, [holder.userId], `${rival.name} took the flag from you. ${again(flagWait)}`, "/flag");
    await tellFollowers(tx, [rival.userId, holder.userId], `${rival.name} took the flag from ${holder.name}.`);
  } else {
    const now = await reignNow(tx);
    if (now && played && !m.walkover) await tx.update(flagReigns).set({ defences: now.defences + 1 }).where(eq(flagReigns.id, now.id));
    await notify(tx, [holder.userId], played ? `You kept the flag against ${rival.name}.` : `${rival.name} didn't play in time, so you keep the flag.`, "/flag");
    await notify(tx, [rival.userId], played ? `${holder.name} kept the flag. ${again(flagWait)}` : "Your turn for the flag ran out. You can join the line again.", "/flag");
  }
  await nextBout(tx, cup, state?.paused ?? false);
  return taken ? `${rival.name} takes the flag.` : `${holder.name} keeps the flag.`;
}

// Staff hand the flag to someone, which also starts it the first time.
export async function handOver(tx: Tx, user: { id: number; username: string; gameName: string }, staffId: number): Promise<FormState> {
  let flag = await lockFlag(tx);
  if (!flag) {
    const [cup] = await tx.insert(cups).values({ slug: "the-flag", name: "The Flag", status: "live", capacity: 64, roundDays: 1, format: { ...KNOCKOUT, kind: "flag" } }).onConflictDoNothing().returning();
    if (!cup) return fail("Another competition already uses the address “the-flag”. Rename it first.");
    await tx.insert(flagState).values({ cupId: cup.id });
    flag = { cup, paused: false };
  }
  const entry = await flagEntry(tx, flag.cup.id, user), old = await reignNow(tx);
  if (old?.entryId === entry.id) return fail(`${entry.name} already holds the flag.`);
  const bout = await boutNow(tx);
  if (bout) {
    const how = "The flag was handed to someone else";
    await tx.update(matches).set({ state: "done", walkover: true }).where(eq(matches.id, bout.matchId));
    await tx.update(flagBouts).set({ endedAt: new Date(), outcome: "void" }).where(eq(flagBouts.matchId, bout.matchId));
    await tx.delete(plans).where(eq(plans.matchId, bout.matchId));
    await tx.insert(resultLog).values({ matchId: bout.matchId, userId: staffId, text: how });
    const [rival] = await tx.select({ userId: entries.userId }).from(entries).where(eq(entries.id, bout.challengerId));
    if (bout.challengerId !== entry.id) await notify(tx, [rival?.userId], `Your flag match was called off, because ${entry.name} has been given the flag. You can join the line again.`, "/flag");
  }
  await passTo(tx, entry.id, "Given by the organiser");
  await notify(tx, [user.id], "You hold the flag! Everyone will be coming for it.", "/flag");
  if (old) await notify(tx, [old.userId], `The organiser has given the flag to ${entry.name}.`, "/flag");
  await tellFollowers(tx, [user.id, old?.userId ?? null], `${entry.name} now holds the flag.`);
  await nextBout(tx, flag.cup, flag.paused);
  return done(`${entry.name} holds the flag.`);
}

export async function joinLine(tx: Tx, user: { id: number; username: string; gameName: string }): Promise<FormState> {
  const flag = await lockFlag(tx), holder = flag && (await reignNow(tx));
  if (!flag || !holder) return fail("Nobody holds the flag yet.");
  if (flag.paused) return fail("Challenges are paused for now.");
  const entry = await flagEntry(tx, flag.cup.id, user);
  if (holder.entryId === entry.id) return fail("You already hold the flag.");
  const bout = await boutNow(tx);
  if (bout?.challengerId === entry.id) return fail("You're already playing for it.");
  const wait = await waitUntil(tx, entry.id, holder.entryId);
  if (wait) return fail(`You lost to ${holder.name} recently, so you can challenge them again at ${formatTime(wait)}.`);
  const [{ n }] = await tx.select({ n: count() }).from(flagQueue);
  if (n >= MAX_LINE) return fail("The line is full. Try again after the next match.");
  const [added] = await tx.insert(flagQueue).values({ userId: user.id, entryId: entry.id }).onConflictDoNothing().returning();
  if (!added) return fail("You're already in line.");
  await nextBout(tx, flag.cup, false);
  const [still] = await tx.select({ id: flagQueue.id }).from(flagQueue).where(eq(flagQueue.id, added.id));
  const rules = await rulesFrom(tx);
  if (!still) return done(`It's on. Play ${holder.name} by ${byWhen(inHours(rules.flagHours))}.`);
  return done(flagAwake(rules) ? "You're in line. We'll tell you when it's your turn." : `You're in line. Flag matches start again at ${clock(rules.flagFrom)}.`);
}

// Run with the reminders: moves the line on after a rest, and frees the flag if its holder is gone.
export async function tendFlag() {
  await (await getDb()).transaction(async (tx) => {
    const flag = await lockFlag(tx);
    if (!flag) return;
    const holder = await reignNow(tx);
    if (holder && !(await boutNow(tx))) {
      const [user] = holder.userId ? await tx.select({ bannedUntil: users.bannedUntil }).from(users).where(eq(users.id, holder.userId)) : [];
      if (!user || isBanned(user)) {
        await tx.update(flagReigns).set({ endedAt: new Date() }).where(eq(flagReigns.id, holder.id));
        const team = (await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser"]))).map((u) => u.id);
        await notify(tx, team, `${holder.name} can't hold the flag any more. Choose who gets it next.`, "/organiser/flag");
        return;
      }
    }
    await nextBout(tx, flag.cup, flag.paused);
    // Their wait is over, and the player who beat them still has it: ask them back.
    const { flagWait } = await rulesFrom(tx);
    const over = await tx.update(flagBouts).set({ calledBack: true }).where(and(eq(flagBouts.calledBack, false), lte(flagBouts.endedAt, new Date(Date.now() - flagWait * HOUR)))).returning();
    const now = await reignNow(tx);
    const told = new Set<number>();
    for (const b of now && !flag.paused ? over : []) {
      const [winner, loser] = b.outcome === "kept" ? [b.holderId, b.challengerId] : b.outcome === "taken" ? [b.challengerId, b.holderId] : [];
      if (winner !== now!.entryId || told.has(loser!) || (await waitUntil(tx, loser!, winner))) continue;
      told.add(loser!);
      const [who] = await tx.select({ userId: entries.userId, queued: flagQueue.id }).from(entries).leftJoin(flagQueue, eq(flagQueue.entryId, entries.id)).where(eq(entries.id, loser!));
      if (who?.userId && !who.queued) await notify(tx, [who.userId], `You can challenge ${now!.name} for the flag again.`, "/flag");
    }
  });
}

// For a player's page: how they've done with the flag.
export async function flagRecord(userId: number) {
  const rows = await (await getDb()).select({ from: flagReigns.startedAt, to: flagReigns.endedAt, defences: flagReigns.defences }).from(flagReigns)
    .innerJoin(entries, eq(entries.id, flagReigns.entryId)).where(and(isNotNull(entries.userId), eq(entries.userId, userId)));
  if (!rows.length) return null;
  const longest = rows.reduce((a, b) => ((b.to ?? new Date()).getTime() - b.from.getTime() > (a.to ?? new Date()).getTime() - a.from.getTime() ? b : a));
  return { times: rows.length, defences: rows.reduce((n, r) => n + r.defences, 0), longest: heldFor(longest.from, longest.to ?? undefined), now: rows.some((r) => !r.to) };
}
