import { eq } from "drizzle-orm";
import { createHash, timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { jobs, serverKeys } from "@/lib/db/schema";
import { sendReminders } from "@/lib/push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const hash = (s: string) => createHash("sha256").update(s).digest();

// Called every five minutes with the header "Authorization: Bearer <secret>". The secret is CRON_SECRET, or the
// one scripts/migrate.mjs keeps in the database for Supabase's own scheduler.
export async function GET(request: Request) {
  const given = hash(request.headers.get("authorization") ?? "");
  const fits = (secret: string | undefined) => !!secret && timingSafeEqual(given, hash(`Bearer ${secret}`));
  const db = await getDb();
  if (!fits(process.env.CRON_SECRET) && !fits((await db.select({ key: serverKeys.privateKey }).from(serverKeys).where(eq(serverKeys.name, "cron")))[0]?.key)) return new Response("Not found", { status: 404 });
  await sendReminders();
  const ranAt = new Date();
  await db.insert(jobs).values({ name: "reminders", ranAt }).onConflictDoUpdate({ target: jobs.name, set: { ranAt } });
  return Response.json({ ok: true });
}
