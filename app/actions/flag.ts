"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { overLimit, requireCupStaff, requireUser } from "@/lib/auth";
import { getDb, type Tx } from "@/lib/db";
import { flagQueue, flagState, users } from "@/lib/db/schema";
import { handOver, joinLine, lockFlag, nextBout } from "@/lib/flag";
import { done, fail, type FormState } from "@/lib/forms";

const run = async (work: (tx: Tx) => Promise<FormState>) => {
  const result = await (await getDb()).transaction(work);
  revalidatePath("/", "layout");
  return result;
};

export async function challenge(): Promise<FormState> {
  const me = await requireUser("/flag");
  if (await overLimit(`flag:${me.id}`, 10, 60)) return fail("Too many tries. Wait an hour.");
  return run((tx) => joinLine(tx, me));
}
export async function leaveLine(): Promise<FormState> {
  const me = await requireUser("/flag");
  return run(async (tx) => ((await tx.delete(flagQueue).where(eq(flagQueue.userId, me.id)).returning({ id: flagQueue.id })).length ? done("You've left the line.") : fail("You're not in line.")));
}
export async function followFlag(on: boolean): Promise<FormState> {
  const me = await requireUser("/flag");
  return run(async (tx) => { await tx.update(users).set({ flagAlerts: on === true }).where(eq(users.id, me.id)); return done(on ? "You'll be told when it changes hands." : "You won't be told any more."); });
}

export async function giveFlag(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireCupStaff();
  const username = String(data.get("username") ?? "").trim().toLowerCase().replace(/^@/, "");
  const [user] = await (await getDb()).select({ id: users.id, username: users.username, gameName: users.gameName, bannedUntil: users.bannedUntil }).from(users).where(eq(users.username, username));
  if (!user) return fail("Nobody has that username.");
  if (user.bannedUntil && user.bannedUntil > new Date()) return fail("That player is suspended.");
  if (user.id === me.id && me.role !== "organiser") return fail("You can't give it to yourself. Ask the organiser.");
  return run((tx) => handOver(tx, user, me.id));
}
export async function pauseFlag(paused: boolean): Promise<FormState> {
  await requireCupStaff();
  return run(async (tx) => {
    const flag = await lockFlag(tx);
    if (!flag) return fail("Give the flag to someone first.");
    await tx.update(flagState).set({ paused: paused === true });
    if (!paused) await nextBout(tx, flag.cup, false);
    return done(paused ? "Challenges are paused. A match already started can still be played." : "Challenges are open again.");
  });
}
export async function removeFromLine(userId: number): Promise<FormState> {
  await requireCupStaff();
  return run(async (tx) => ((await tx.delete(flagQueue).where(eq(flagQueue.userId, userId)).returning({ id: flagQueue.id })).length ? done("Removed from the line.") : fail("They're not in line.")));
}
