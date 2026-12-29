import "server-only";
import { and, eq, or } from "drizzle-orm";
import type { Me } from "./auth";
import { getDb } from "./db";
import { entries, matches } from "./db/schema";

export const OWN = "You're playing in this match, so the organiser has to decide it.";

// A co-organiser who is also playing can't settle their own result.
export async function ownMatch(me: Me, matchId: number): Promise<boolean> {
  if (me.role === "organiser") return false;
  const db = await getDb();
  return (await db.select({ id: entries.id }).from(matches).innerJoin(entries, or(eq(entries.id, matches.homeId), eq(entries.id, matches.awayId))).where(and(eq(matches.id, matchId), eq(entries.userId, me.id)))).length > 0;
}
