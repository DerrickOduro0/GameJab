"use server";
import { and, count, eq, inArray, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { overLimit, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cups, entries, reserves, users } from "@/lib/db/schema";
import { done, fail, fields, firstError, registerForm, type FormState } from "@/lib/forms";
import { getSettings } from "@/lib/queries";
import { fillPlaces } from "@/lib/places";
import { hasBlockedWord } from "@/lib/safety";

export async function register(cupId: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser("/join");
  const form = registerForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  if (!Number.isInteger(cupId)) return fail("Sign-ups for this cup are closed.");
  if (await overLimit(`register:${me.id}`, 20, 60)) return fail("Too many tries. Wait an hour.");
  const { gameName, phone } = form.data;
  if (hasBlockedWord(gameName, (await getSettings()).blockedWords)) return fail("That username isn't allowed here.");

  const result = await (await getDb()).transaction(async (tx) => {
    // Locking the cup makes sign-ups queue, so two people can't take the last place.
    const [cup] = await tx.select().from(cups).where(eq(cups.id, cupId)).for("update");
    if (!cup || cup.status !== "open") return fail("Sign-ups for this cup are closed.");
    const [{ n }] = await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, cupId), ne(entries.status, "declined")));
    if (n >= cup.capacity) {
      if ((await tx.select({ id: entries.id }).from(entries).where(and(eq(entries.cupId, cupId), or(eq(entries.userId, me.id), eq(entries.nameKey, gameName.toLowerCase()))))).length) return fail("You, or someone using that username, already entered this cup.");
      const put = await tx.insert(reserves).values({ cupId, userId: me.id, name: gameName, phone }).onConflictDoNothing().returning({ id: reserves.id });
      if (!put.length) return fail("You're already on the reserve list.");
      await tx.update(users).set({ gameName, phone }).where(eq(users.id, me.id));
      return done("You're on the reserve list. If a place opens, it's yours and we'll tell you.");
    }
    const added = await tx.insert(entries).values({ cupId, userId: me.id, name: gameName, nameKey: gameName.toLowerCase(), phone })
      .onConflictDoNothing().returning({ id: entries.id });
    if (!added.length) return fail("You, or someone using that username, already entered this cup.");
    await tx.update(users).set({ gameName, phone }).where(eq(users.id, me.id)); // ready for next time
    return done("Entry received. You'll get a notification when the organiser confirms your place.");
  });
  revalidatePath("/", "layout");
  return result;
}

export async function withdraw(cupId: number): Promise<FormState> {
  const me = await requireUser();
  const result = await (await getDb()).transaction(async (tx) => {
    const [cup] = await tx.select().from(cups).where(eq(cups.id, cupId)).for("update");
    if (!cup || (cup.status !== "open" && cup.status !== "closed")) return fail("The draw has been made. Message the organiser instead.");
    await tx.delete(entries).where(and(eq(entries.cupId, cupId), eq(entries.userId, me.id), inArray(entries.status, ["pending", "approved"])));
    await fillPlaces(tx, cup);
    return done("You've left the cup.");
  });
  revalidatePath("/", "layout");
  return result;
}

export async function leaveReserves(cupId: number): Promise<FormState> {
  const me = await requireUser();
  if (!Number.isInteger(cupId)) return fail("That cup is gone.");
  await (await getDb()).delete(reserves).where(and(eq(reserves.cupId, cupId), eq(reserves.userId, me.id)));
  revalidatePath("/", "layout");
  return done("You're off the list.");
}
