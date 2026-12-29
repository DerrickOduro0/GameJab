import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

// For uptime checks. Says whether the database answers, and roughly why not.
export async function GET() {
  try {
    await (await getDb()).execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    // The reason, with names, addresses and numbers taken out.
    const e = ((error as Error).cause ?? error) as Error & { code?: string };
    const why = String(e.message).replace(/["'`(][^"'`)]*["'`)]/g, "…").replace(/\S*[.@/:]\S+/g, "…").replace(/\d+/g, "#").slice(0, 120);
    return Response.json({ ok: false, code: e.code ?? null, why }, { status: 503 });
  }
}
