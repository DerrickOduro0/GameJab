import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import LookEditor from "@/components/LookEditor";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/community";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { lookOf } from "@/lib/look";

export const metadata: Metadata = { title: "Customise your look" };

export default async function Page() {
  const me = await requireUser("/settings/look");
  const [[user], profile] = await Promise.all([
    (await getDb()).select({ look: users.look, team: users.team, club: users.club }).from(users).where(eq(users.id, me.id)), getProfile(me.username),
  ]);
  return (
    <section className="band page"><div className="in">
      <div className="ends"><h1>Customise your look</h1><Link href={`/players/${me.username}`}>See your profile</Link></div>
      <LookEditor username={me.username} start={lookOf(me.username, user.look)} team={user.team} club={user.club} champion={(profile?.stats.titles ?? 0) > 0} />
    </div></section>
  );
}
