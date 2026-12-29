"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { overLimit, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { done, fail, type FormState } from "@/lib/forms";
import { answer, ask, takeBack } from "@/lib/friendly";
import { getRules } from "@/lib/queries";

const isId = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n < 2_147_483_648;
const GONE = "That challenge is gone.";

export async function setFree(on: boolean): Promise<FormState> {
  const me = await requireUser("/friendlies");
  if (await overLimit(`free:${me.id}`, 30, 60)) return fail("Slow down a little.");
  const { freeMinutes } = await getRules();
  await (await getDb()).update(users).set({ freeUntil: on === true ? new Date(Date.now() + freeMinutes * 60_000) : null }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return done("");
}

export async function askFriendly(userId: number): Promise<FormState> {
  const me = await requireUser();
  if (!isId(userId)) return fail("You can't challenge that account.");
  if (me.mutedUntil && me.mutedUntil > new Date()) return fail("You can't send challenges while you're muted.");
  if (await overLimit(`friendly:${me.id}`, 15, 1440)) return fail("That's a lot of challenges today. Try again tomorrow.");
  const r = await (await getDb()).transaction((tx) => ask(tx, me, userId));
  revalidatePath("/", "layout");
  return r;
}
export async function answerFriendly(id: number, yes: boolean): Promise<FormState> {
  const me = await requireUser("/friendlies");
  if (!isId(id)) return fail(GONE);
  const r = await (await getDb()).transaction((tx) => answer(tx, me, id, yes === true));
  revalidatePath("/", "layout");
  if (r.match) redirect(`/matches/${r.match}`);
  return { ok: r.ok, message: r.message };
}
export async function cancelFriendly(id: number): Promise<FormState> {
  const me = await requireUser("/friendlies");
  if (!isId(id)) return fail(GONE);
  const r = await (await getDb()).transaction((tx) => takeBack(tx, me, id));
  revalidatePath("/", "layout");
  return r;
}
