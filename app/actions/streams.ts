"use server";
import { and, eq, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isStaff, overLimit, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { entries, matches, streams } from "@/lib/db/schema";
import { done, fail, fields, firstError, liveForm, type FormState } from "@/lib/forms";
import { notify } from "@/lib/notify";
import { getSettings } from "@/lib/queries";
import { textProblem } from "@/lib/safety";
import { HOURS, myMatches } from "@/lib/streams";
import { fullLink, videoProblem } from "@/lib/video-check";

const refresh = () => revalidatePath("/", "layout");

export async function goLive(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser("/watch/live");
  data.set("url", await fullLink(data.get("url")));
  const form = liveForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const { title, url } = form.data;
  const problem = textProblem(title, me, (await getSettings()).blockedWords) ?? (await videoProblem(url));
  if (problem) return fail(problem);
  if (!isStaff(me) && (await overLimit(`live:${me.id}`, 6, 60))) return fail("You've started a lot of streams. Try again in an hour.");
  const matchId = Number(data.get("matchId")) || null;
  if (matchId && !(await myMatches(me.id)).some((m) => m.id === matchId)) return fail("That match has finished. Choose another, or none.");
  await (await getDb()).transaction(async (tx) => {
    await tx.delete(streams).where(eq(streams.userId, me.id)); // one at a time
    await tx.insert(streams).values({ userId: me.id, matchId, title, url, endsAt: new Date(Date.now() + HOURS * 3_600_000) });
    if (!matchId) return;
    const [m] = await tx.select().from(matches).where(eq(matches.id, matchId));
    const people = await tx.select({ userId: entries.userId }).from(entries).where(and(eq(entries.cupId, m.cupId), eq(entries.id, m.homeId!)));
    people.push(...await tx.select({ userId: entries.userId }).from(entries).where(and(eq(entries.cupId, m.cupId), eq(entries.id, m.awayId!))));
    await notify(tx, people.map((p) => p.userId).filter((id) => id !== me.id), `${me.username} is streaming your match.`, `/matches/${matchId}`);
  });
  refresh();
  redirect("/watch");
}

export async function endStream(id: number): Promise<FormState> {
  const me = await requireUser("/watch");
  if (!Number.isInteger(id)) return fail("That stream is gone.");
  const gone = await (await getDb()).delete(streams).where(and(eq(streams.id, id), gt(streams.endsAt, new Date()), isStaff(me) ? undefined : eq(streams.userId, me.id))).returning({ id: streams.id });
  refresh();
  return gone.length ? done("Stream ended.") : fail("That stream has already ended.");
}
