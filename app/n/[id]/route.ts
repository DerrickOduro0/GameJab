import { and, eq, isNull, sql } from "drizzle-orm";
import { getMe, safePath } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

// Opening a notification, in the list or from a phone alert, comes through here. It marks that one as read, along with
// any others about the same page, then goes there.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const go = (path: string) => new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
  const id = Number((await params).id), me = await getMe();
  if (!me) return go(`/login?next=${encodeURIComponent(new URL(request.url).pathname)}`);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) return go("/notifications");
  const db = await getDb();
  const [note] = await db.select({ href: notifications.href }).from(notifications).where(and(eq(notifications.id, id), eq(notifications.userId, me.id)));
  if (!note) return go("/notifications");
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), sql`split_part(${notifications.href}, '#', 1) = ${note.href.split("#")[0]}`, isNull(notifications.readAt)));
  return go(safePath(note.href));
}
