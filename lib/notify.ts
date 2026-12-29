import "server-only";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { after } from "next/server";
import type { Tx } from "./db";
import { notifications } from "./db/schema";

// Adds an in-app notification for each account, then sends it to their phones.
// If the work around it is undone, the rows are gone by then and nothing is sent.
export async function notify(tx: Tx, userIds: (number | null | undefined)[], text: string, href: string, kind: "match" | "social" = "match") {
  const ids = [...new Set(userIds)].filter((id) => typeof id === "number");
  if (!ids.length) return;
  const rows = await tx.insert(notifications).values(ids.map((userId) => ({ userId, text, href, kind }))).returning({ id: notifications.id });
  after(async () => (await import("./push")).sendAlerts(rows.map((r) => r.id)));
}

// A new message in a cup's chat. Unread messages from one chat share a line, so a busy chat can't bury match news.
export async function notifyChat(tx: Tx, userIds: (number | null)[], room: { name: string; href: string }, message: string, href: string, kind: "lobby" | "cup" = "cup") {
  const ids = [...new Set(userIds)].filter((id) => id !== null);
  if (!ids.length) return;
  const grown = await tx.update(notifications)
    .set({ text: sql`(${notifications.count} + 1) || ${` new messages in ${room.name}. ${message}`}`, href, count: sql`${notifications.count} + 1`, createdAt: new Date() })
    .where(and(inArray(notifications.userId, ids), eq(notifications.kind, "chat"), isNull(notifications.readAt), sql`split_part(${notifications.href}, '#', 1) = ${room.href}`))
    .returning({ id: notifications.id, userId: notifications.userId });
  const had = new Set(grown.map((g) => g.userId)), fresh = ids.filter((id) => !had.has(id));
  const rows = fresh.length ? await tx.insert(notifications).values(fresh.map((userId) => ({ userId, text: `New message in ${room.name}. ${message}`, href, kind: "chat" }))).returning({ id: notifications.id, userId: notifications.userId }) : [];
  const all = [...grown.map((g) => ({ id: g.id, userId: g.userId })), ...rows];
  after(async () => {
    const push = await import("./push");
    // A busy chat needn't buzz for every message; the organiser sets how often. The bell still counts them all.
    const due = await push.mayBuzz(all.map((r) => r.userId), kind);
    await push.sendAlerts(all.filter((r) => due.has(r.userId)).map((r) => r.id));
  });
}

// When a comment goes, so do the alerts that quote it.
export const forgetComment = (tx: Pick<Tx, "delete">, id: number) => tx.delete(notifications).where(and(inArray(notifications.kind, ["social", "chat", "react"]), sql`split_part(${notifications.href}, '#', 2) = ${`c${id}`}`));
