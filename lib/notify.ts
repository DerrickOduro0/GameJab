import "server-only";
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
