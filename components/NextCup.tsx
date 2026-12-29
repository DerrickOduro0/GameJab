import { eq } from "drizzle-orm";
import Link from "next/link";
import { setCupAlerts } from "@/app/actions/alerts";
import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { ActionButton } from "./ui";

// For when no cup is taking players: come back when one is.
export default async function NextCup({ className = "btn" }: { className?: string }) {
  const me = await getMe();
  if (!me) return <Link className={className} href="/signup?next=/">Tell me when the next cup opens</Link>;
  const [{ on }] = await (await getDb()).select({ on: users.cupAlerts }).from(users).where(eq(users.id, me.id));
  return on ? <><p className="yes">We&apos;ll tell you when the next cup opens.</p><ActionButton className="link" action={setCupAlerts.bind(null, false)}>Stop</ActionButton></>
    : <ActionButton className={className} action={setCupAlerts.bind(null, true)}>Tell me when the next cup opens</ActionButton>;
}
