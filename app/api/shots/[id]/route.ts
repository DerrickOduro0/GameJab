import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { matches, scoreReports } from "@/lib/db/schema";
import { sendShot, shotId } from "@/lib/shot-access";

// A screenshot a player sent with their score.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = shotId((await params).id);
  if (!id) return sendShot(undefined);
  const [row] = await (await getDb()).select({ shot: scoreReports.shot, homeId: matches.homeId, awayId: matches.awayId }).from(scoreReports).innerJoin(matches, eq(matches.id, scoreReports.matchId)).where(eq(scoreReports.id, id));
  return sendShot(row);
}
