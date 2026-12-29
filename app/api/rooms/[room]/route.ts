import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { aboutRoom, readRoom, versionOf } from "@/lib/room-data";
import { parseRoom } from "@/lib/rooms";

// An open chat asks here every few seconds. Nothing new is an empty answer.
export async function GET(req: Request, { params }: { params: Promise<{ room: string }> }) {
  const at = parseRoom((await params).room), q = new URL(req.url).searchParams;
  const before = Number(q.get("before")) || undefined;
  if (!at || (before && (!Number.isInteger(before) || before < 1 || before > 2_147_483_647))) return new Response(null, { status: 404 });
  if (q.has("v") && Number(q.get("v")) === (await versionOf(at.room))) return new Response(null, { status: 204 });
  if (!(await aboutRoom(await getDb(), at.kind, at.id))) return new Response(null, { status: 404 });
  return Response.json(await readRoom(at.kind, at.id, at.room, await getMe(), before), { headers: { "Cache-Control": "no-store" } });
}
