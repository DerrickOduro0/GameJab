import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { jobs } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

// For uptime checks. Says whether the database answers, and roughly why not, and when reminders last ran.
export async function GET() {
  try {
    const [job] = await (await getDb()).select().from(jobs).where(eq(jobs.name, "reminders"));
    return Response.json({ ok: true, reminders: job ? `${Math.round((Date.now() - job.ranAt.getTime()) / 60_000)} minutes ago` : "never" });
  } catch (error) {
    console.error(error);
    // The reason, with names, addresses and numbers taken out.
    const e = ((error as Error).cause ?? error) as Error & { code?: string };
    const why = String(e.message).replace(/["'`(][^"'`)]*["'`)]/g, "…").replace(/\S*[.@/:]\S+/g, "…").replace(/\d+/g, "#").slice(0, 120);
    return Response.json({ ok: false, code: e.code ?? null, why }, { status: 503 });
  }
}
