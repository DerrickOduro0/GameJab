import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { matches, resultLog } from "@/lib/db/schema";
import { sendShot, shotId } from "@/lib/shot-access";

// A screenshot staff added when they entered a result.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = shotId((await params).id);
  if (!id) return sendShot(undefined);
  const [row] = await (await getDb()).select({ shot: resultLog.shot, homeId: matches.homeId, awayId: matches.awayId }).from(resultLog).innerJoin(matches, eq(matches.id, resultLog.matchId)).where(eq(resultLog.id, id));
  return sendShot(row);
}
