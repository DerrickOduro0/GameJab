"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { overLimit, requireUser, type Me } from "@/lib/auth";
import { opensAt, readyBy } from "@/lib/days";
import { getDb, type Tx } from "@/lib/db";
import { cups, entries, matches, plans, type Match, type Plan } from "@/lib/db/schema";
import { formatDay, formatWhen } from "@/lib/format";
import { done, fail, firstError, localTime, type FormState } from "@/lib/forms";
import { notify } from "@/lib/notify";

type Side = { id: number; name: string; userId: number | null };
type Set = Partial<Pick<Plan, "remindAt" | "readyAt" | "offerAt">>;

// Runs something for one of the two players in an unplayed match.
async function asPlayer(matchId: number, work: (tx: Tx, me: Me, m: Match, mine: Side, rival: Side) => Promise<FormState>): Promise<FormState> {
  const me = await requireUser();
  if (!Number.isInteger(matchId)) return fail("That match is gone.");
  if (await overLimit(`plan:${me.id}`, 40, 60)) return fail("Too many tries. Wait an hour.");
  const result = await (await getDb()).transaction(async (tx) => {
    const [m] = await tx.select().from(matches).where(eq(matches.id, matchId)).for("update");
    if (!m || m.homeId === null || m.awayId === null) return fail("That match is gone.");
    const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
    const mine = people.find((p) => p.userId === me.id);
    if (!mine) return fail("Only the two players can do that.");
    if (m.state === "done") return fail("This match has been settled.");
    return work(tx, me, m, mine, people.find((p) => p.id !== mine.id)!);
  });
  revalidatePath("/", "layout");
  return result;
}
const save = (tx: Tx, matchId: number, userId: number, set: Set) => tx.insert(plans).values({ matchId, userId, ...set }).onConflictDoUpdate({ target: [plans.matchId, plans.userId], set });

function readTime(data: FormData, m: Match): Date | FormState {
  const time = localTime.safeParse(data.get("at") ?? "");
  if (!time.success) return firstError(time.error);
  if (!time.data) return fail("Choose a time.");
  if (time.data < new Date()) return fail("That time has passed. Choose a later one.");
  if (m.dueAt && time.data >= m.dueAt) return fail("That's after the deadline. Choose an earlier time.");
  return time.data;
}

export async function setReminder(matchId: number, _: FormState, data: FormData): Promise<FormState> {
  return asPlayer(matchId, async (tx, me, m) => {
    const at = readTime(data, m);
    if (!(at instanceof Date)) return at;
    await save(tx, matchId, me.id, { remindAt: at });
    return done(`You'll be reminded ${formatWhen(at)}.`);
  });
}
export async function clearReminder(matchId: number): Promise<FormState> {
  return asPlayer(matchId, async (tx, me) => { await save(tx, matchId, me.id, { remindAt: null }); return done("Reminder removed."); });
}

export async function sayReady(matchId: number): Promise<FormState> {
  return asPlayer(matchId, async (tx, me, m, mine, rival) => {
    if (!m.dueAt) return fail("This match has a set kick-off time.");
    if (m.dueAt.getTime() - Date.now() < readyBy(m)) return fail(`It's too late to say you're ready. That closes ${m.stage === "flag" ? "15 minutes" : "2 hours"} before the deadline.`);
    const [{ days }] = await tx.select({ days: cups.roundDays }).from(cups).where(eq(cups.id, m.cupId));
    const opens = opensAt(m, days);
    if (opens && opens > new Date()) return fail(`This match opens on ${formatDay(opens)}. You can still play it early and report the score.`);
    const [old] = await tx.select().from(plans).where(and(eq(plans.matchId, matchId), eq(plans.userId, me.id)));
    if (old?.readyAt) return done(`${rival.name} has been told.`);
    await save(tx, matchId, me.id, { readyAt: new Date() });
    await notify(tx, [rival.userId], `${mine.name} is ready to play you. Tap “I'm ready to play” or suggest a time.`, `/matches/${matchId}`);
    return done(`${rival.name} has been told.`);
  });
}

export async function offerTime(matchId: number, _: FormState, data: FormData): Promise<FormState> {
  return asPlayer(matchId, async (tx, me, m, mine, rival) => {
    if (!m.dueAt) return fail("This match has a set kick-off time.");
    if (!rival.userId) return fail(`${rival.name} doesn't have an account here. Message the organiser.`);
    const at = readTime(data, m);
    if (!(at instanceof Date)) return at;
    await save(tx, matchId, me.id, { offerAt: at });
    await tx.update(plans).set({ offerAt: null }).where(and(eq(plans.matchId, matchId), eq(plans.userId, rival.userId))); // the newest suggestion is the one that counts
    await notify(tx, [rival.userId], `${mine.name} suggests playing ${formatWhen(at)}. Does that work?`, `/matches/${matchId}`);
    return done(`Sent. ${rival.name} has to accept it.`);
  });
}

export async function acceptTime(matchId: number, time: number): Promise<FormState> {
  return asPlayer(matchId, async (tx, _me, m, mine, rival) => {
    const [theirs] = rival.userId ? await tx.select().from(plans).where(and(eq(plans.matchId, matchId), eq(plans.userId, rival.userId))) : [];
    if (!theirs?.offerAt || theirs.offerAt.getTime() !== time) return fail("They've changed the time. Reload the page.");
    if (theirs.offerAt < new Date()) return fail("That time has passed. Suggest a new one.");
    await tx.update(matches).set({ playAt: theirs.offerAt, remindedAt: null }).where(eq(matches.id, m.id));
    await tx.update(plans).set({ offerAt: null }).where(eq(plans.matchId, matchId));
    await notify(tx, [rival.userId], `${mine.name} accepted. You play ${formatWhen(theirs.offerAt)}.`, `/matches/${matchId}`);
    return done("Agreed. You'll both be reminded 15 minutes before.");
  });
}
