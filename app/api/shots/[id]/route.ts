import { and, eq, inArray } from "drizzle-orm";
import { getMe, runsCups } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { entries, matches, scoreReports } from "@/lib/db/schema";

// A score screenshot. Only the two players and the organisers can open it.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const none = () => new Response("Not found", { status: 404 });
  const me = await getMe();
  const id = Number((await params).id);
  if (!me || !Number.isInteger(id) || id < 1 || id > 2_147_483_647) return none();
  const db = await getDb();
  const [row] = await db.select({ shot: scoreReports.shot, homeId: matches.homeId, awayId: matches.awayId }).from(scoreReports).innerJoin(matches, eq(matches.id, scoreReports.matchId)).where(eq(scoreReports.id, id));
  if (!row?.shot) return none();
  if (!runsCups(me)) {
    const players = [row.homeId, row.awayId].filter((x) => x !== null);
    if (!(await db.select({ id: entries.id }).from(entries).where(and(inArray(entries.id, players), eq(entries.userId, me.id)))).length) return none();
  }
  return new Response(new Uint8Array(row.shot), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
}
