import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getMe, runsCups } from "./auth";
import { getDb } from "./db";
import { entries } from "./db/schema";

export const shotId = (text: string) => { const id = Number(text); return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null; };

// Sends a screenshot. Only the two players and the organisers can open it.
export async function sendShot(row: { shot: Uint8Array | null; homeId: number | null; awayId: number | null } | undefined) {
  const none = () => new Response("Not found", { status: 404 });
  const me = await getMe();
  if (!me || !row?.shot) return none();
  if (!runsCups(me)) {
    const players = [row.homeId, row.awayId].filter((x) => x !== null);
    if (!(await (await getDb()).select({ id: entries.id }).from(entries).where(and(inArray(entries.id, players), eq(entries.userId, me.id)))).length) return none();
  }
  return new Response(new Uint8Array(row.shot), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
}
