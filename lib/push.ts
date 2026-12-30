import "server-only";
import { and, count, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { getDb } from "./db";
import { chats, cups, devices, entries, matches, notifications, resultLog, scoreReports, serverKeys, users } from "./db/schema";
import { runMatchDays } from "./settle";
import { notify } from "./notify";
import { tendPlaces } from "./places";
import { rulesFrom } from "./queries";
import { tellPlayers } from "./results";
import { tidyPictures } from "./picture-store";
import { SITE_URL } from "./site";

// The only services browsers use for alerts. Anything else is refused, so the site can't be made to call other addresses.
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function isPushService(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && SERVICES.some((s) => s.test(url.hostname));
  } catch { return false; }
}

export async function pushKeys() {
  const db = await getDb();
  const read = async () => (await db.select().from(serverKeys).where(eq(serverKeys.name, "push")))[0];
  const found = await read();
  if (found) return found;
  await db.insert(serverKeys).values({ name: "push", ...generateVAPIDKeys() }).onConflictDoNothing();
  return read();
}

// Which of these people may get a chat alert on their phone now, by the organiser's setting. Asking counts as having one.
export async function mayBuzz(userIds: number[], chat: "lobby" | "cup"): Promise<Set<number>> {
  try {
    const db = await getDb(), rules = await rulesFrom(db), gap = chat === "lobby" ? rules.lobbyBuzz : rules.cupBuzz;
    if (gap < 0) return new Set();
    if (!gap) return new Set(userIds);
    const [last, set] = chat === "lobby" ? [users.buzzedAt, { buzzedAt: new Date() }] as const : [users.cupBuzzedAt, { cupBuzzedAt: new Date() }] as const;
    return new Set((await db.update(users).set(set).where(and(inArray(users.id, userIds), or(isNull(last), lt(last, new Date(Date.now() - gap * 60_000))))).returning({ id: users.id })).map((u) => u.id));
  } catch (error) { console.error("Alerts failed:", error); return new Set(); }
}

// Sends saved notifications to people's phones. Runs after the page has answered, so nobody waits for it.
export async function sendAlerts(ids: number[]) {
  try {
    const db = await getDb();
    const rows = await db.select({ text: notifications.text, href: notifications.href, id: notifications.id, kind: notifications.kind, endpoint: devices.endpoint, p256dh: devices.p256dh, auth: devices.auth })
      .from(notifications).innerJoin(users, eq(users.id, notifications.userId)).innerJoin(devices, eq(devices.userId, users.id))
      .where(and(inArray(notifications.id, ids), sql`(${notifications.kind} not in ('social', 'chat') or ${users.socialAlerts})`));
    if (!rows.length) return;
    const keys = await pushKeys();
    const contact = SITE_URL.startsWith("https://") ? SITE_URL : "mailto:hello@example.com";
    await Promise.all(rows.map(async (r) => {
      try {
        await sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify({ body: r.text, href: `/n/${r.id}`, tag: `n${r.id}`, again: r.kind === "chat" }),
          { vapidDetails: { subject: contact, publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 6 * 3600, urgency: "high", timeout: 8000 });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.delete(devices).where(eq(devices.endpoint, r.endpoint)); // the phone turned alerts off
        else console.error("Alert not sent:", status ?? (error as Error).message);
      }
    }));
  } catch (error) { console.error("Alerts failed:", error); }
}

// Tells players their match starts soon. Each match is claimed once, so running this often or twice is safe.
export async function sendReminders() {
  const db = await getDb();
  await runMatchDays();
  await tendPlaces();
  await db.transaction(async (tx) => {
    const due = await tx.update(matches).set({ remindedAt: new Date() }).where(and(
      eq(matches.state, "scheduled"), isNull(matches.remindedAt), isNotNull(matches.homeId), isNotNull(matches.awayId),
      sql`${matches.playAt} between now() and now() + interval '15 minutes'`,
    )).returning();
    for (const m of due) {
      const minutes = Math.max(1, Math.round((m.playAt!.getTime() - Date.now()) / 60_000));
      await tellPlayers(tx, m, (rival) => `Your match against ${rival} starts in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`);
    }
  });
  // Organisers hear once, a day before, about a cup that hasn't been drawn.
  await db.transaction(async (tx) => {
    const soon = await tx.update(cups).set({ warnedAt: new Date() }).where(and(
      inArray(cups.status, ["open", "closed"]), eq(cups.sample, false), isNull(cups.warnedAt), sql`${cups.startsAt} < now() + interval '1 day'`,
    )).returning();
    if (!soon.length) return;
    const team = (await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser"]))).map((u) => u.id);
    for (const cup of soon) {
      const [{ n }] = await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, cup.id), eq(entries.status, "approved")));
      await notify(tx, team, `${cup.name} ${cup.startsAt! > new Date() ? "starts within a day" : "is past its start time"} with ${n} of ${cup.capacity} players confirmed. Make the draw or choose a new date.`, `/organiser/cups/${cup.id}`);
    }
  });
  const old = new Date(Date.now() - 14 * 86_400_000);
  await db.update(scoreReports).set({ shot: null }).where(and(isNotNull(scoreReports.shot), lt(scoreReports.createdAt, old)));
  await db.delete(chats).where(lt(chats.nextAt, new Date(Date.now() - 86_400_000)));
  await db.update(resultLog).set({ shot: null }).where(and(isNotNull(resultLog.shot), lt(resultLog.createdAt, old)));
  await tidyPictures().catch((error) => console.error("Tidying pictures failed:", error));
}

// Any visit to the site also checks for reminders, at most twice a minute.
const clock = globalThis as typeof globalThis & { gamejabReminders?: number };
export async function remindersOnVisit() {
  if (Date.now() - (clock.gamejabReminders ?? 0) < 30_000) return;
  clock.gamejabReminders = Date.now();
  try { await sendReminders(); } catch (error) { console.error("Reminders failed:", error); }
}
