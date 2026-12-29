"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { overLimit, requireUser, sessionHash } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { devices, users } from "@/lib/db/schema";
import { done, fail, type FormState } from "@/lib/forms";
import { notify } from "@/lib/notify";
import { isPushService } from "@/lib/push";

type Subscription = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
const isKey = (v: unknown, length: number): v is string => typeof v === "string" && /^[\w-]+=*$/.test(v) && Buffer.from(v, "base64url").length === length;

export async function saveDevice(sub: Subscription, first: boolean): Promise<FormState> {
  const me = await requireUser();
  const session = await sessionHash();
  if (typeof sub?.endpoint !== "string" || sub.endpoint.length > 1000 || !isPushService(sub.endpoint) || !isKey(sub.keys?.p256dh, 65) || !isKey(sub.keys?.auth, 16) || !session)
    return fail("This browser's alerts aren't supported.");
  if (await overLimit(`device:${me.id}`, 30, 60)) return fail("Too many tries. Wait an hour.");
  const row = { userId: me.id, sessionHash: session, p256dh: sub.keys!.p256dh as string, auth: sub.keys!.auth as string };
  await (await getDb()).transaction(async (tx) => {
    await tx.insert(devices).values({ endpoint: sub.endpoint as string, ...row }).onConflictDoUpdate({ target: devices.endpoint, set: row });
    if (first) await notify(tx, [me.id], "Alerts are on. You'll hear about your matches here.", "/notifications");
  });
  return done("Alerts are on.");
}

export async function removeDevice(endpoint: string): Promise<FormState> {
  const me = await requireUser();
  await (await getDb()).delete(devices).where(and(eq(devices.endpoint, String(endpoint)), eq(devices.userId, me.id)));
  return done("Alerts are off on this device.");
}

export async function setCupAlerts(on: boolean): Promise<FormState> {
  const me = await requireUser("/");
  await (await getDb()).update(users).set({ cupAlerts: Boolean(on) }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return done("");
}

export async function setSocialAlerts(on: boolean): Promise<FormState> {
  const me = await requireUser();
  await (await getDb()).update(users).set({ socialAlerts: Boolean(on) }).where(eq(users.id, me.id));
  revalidatePath("/settings");
  return done("Saved.");
}
