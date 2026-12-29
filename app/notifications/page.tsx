import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { markAllRead } from "@/app/actions/community";
import Alerts from "@/components/Alerts";
import { Ago } from "@/components/Bits";
import { ActionButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { pushKeys } from "@/lib/push";

export const metadata: Metadata = { title: "Notifications" };

export default async function Page() {
  const me = await requireUser("/notifications");
  const list = await (await getDb()).select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(60);
  return (
    <section className="band page"><div className="in slim">
      <div className="ends"><h1>Notifications</h1>{list.some((n) => !n.readAt) && <ActionButton className="btn small line" action={markAllRead}>Mark all as read</ActionButton>}</div>
      <Alerts username={me.username} publicKey={(await pushKeys()).publicKey} />
      {list.length ? <ul className="notes">{list.map((n) => <li key={n.id} className={n.readAt ? undefined : "unread"}><Link href={n.href}>{n.text}<Ago date={n.createdAt} /></Link></li>)}</ul>
        : <p className="empty">Nothing yet. Match times, results and replies show up here.</p>}
    </div></section>
  );
}
