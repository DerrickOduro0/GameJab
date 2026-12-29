import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { setSample } from "@/app/actions/organiser";
import CupCard from "@/components/CupCard";
import Organiser from "@/components/Organiser";
import { ActionButton } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { realCup } from "@/lib/queries";
import { isOverdue } from "@/lib/status";
import { cups, entries, matches, scoreReports, users } from "@/lib/db/schema";

const TILES = [
  ["New cup or league", "Choose a style, size and rules", "/organiser/cups/new"],
  ["New post", "Share news, then pin it to the top", "/community/new"],
  ["The flag", "Who holds it, and who's in line", "/organiser/flag"],
  ["People", "Your team, suspensions, password links", "/organiser/people"],
] as const;

export default async function Page() {
  const db = await getDb();
  if (!(await db.select({ id: users.id }).from(users).where(eq(users.role, "organiser")).limit(1)).length) redirect("/organiser/setup");
  const me = await requireCupStaff();
  const [list, waiting, approved, unsure] = await Promise.all([
    db.select().from(cups).where(realCup).orderBy(desc(cups.createdAt)),
    db.select({ cupId: entries.cupId, n: count() }).from(entries).where(eq(entries.status, "pending")).groupBy(entries.cupId),
    db.select({ cupId: entries.cupId, n: count() }).from(entries).where(eq(entries.status, "approved")).groupBy(entries.cupId),
    db.select({ cupId: matches.cupId, n: sql<number>`count(*)::int`, bad: sql<boolean>`bool_or(${scoreReports.noShow})` }).from(scoreReports).innerJoin(matches, and(eq(matches.id, scoreReports.matchId), ne(matches.state, "done"))).groupBy(matches.cupId, matches.id),
  ]);
  const confirmed = new Map(approved.map((w) => [w.cupId, w.n]));
  const disputed = new Map<number, number>();
  for (const u of unsure) if (u.bad || u.n > 1) disputed.set(u.cupId, (disputed.get(u.cupId) ?? 0) + 1);
  const pending = new Map(waiting.map((w) => [w.cupId, w.n]));
  const hasSample = list.some((c) => c.sample);
  return (
    <Organiser title="Dashboard">
      <ul className="tiles">{TILES.map(([title, text, href]) => <li key={title}><Link href={href}><h3>{title}</h3><p>{text}</p></Link></li>)}</ul>
      <h2>Cups</h2>
      {list.length ? <ul className="cups">{list.map((cup) => {
        const wait = pending.get(cup.id), calls = disputed.get(cup.id);
        return <CupCard key={cup.id} cup={cup} players={confirmed.get(cup.id) ?? 0} href={`/organiser/cups/${cup.id}`} note={calls ? `${calls} ${calls === 1 ? "score needs" : "scores need"} you` : isOverdue(cup) ? "Past its start time" : wait ? `${wait} waiting for you to confirm` : "Nothing waiting"} />;
      })}</ul> : <div className="card"><p>No cups yet. Create your first one, open sign-ups, and share the link.</p></div>}
      {process.env.NODE_ENV !== "production" && me.role === "organiser" && <div className="card"><h3>Sample data</h3>
        <p>Fills the site with made-up players, posts, comments and three cups, so you can try everything. Your own data is left alone. This box doesn&apos;t appear on the live site.</p>
        <div className="acts"><ActionButton action={setSample.bind(null, true)} className="btn">{hasSample ? "Start the sample again" : "Add sample data"}</ActionButton>
          {hasSample && <ActionButton action={setSample.bind(null, false)} className="btn line" confirm="Remove all sample data?">Remove sample data</ActionButton>}</div></div>}
    </Organiser>
  );
}
