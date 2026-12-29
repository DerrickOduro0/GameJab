import { createHash, timingSafeEqual } from "node:crypto";
import { sendReminders } from "@/lib/push";

export const dynamic = "force-dynamic";
const hash = (s: string) => createHash("sha256").update(s).digest();

// Call this every five minutes from a scheduler, with the header "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) return new Response("Not found", { status: 404 });
  await sendReminders();
  return Response.json({ ok: true });
}
