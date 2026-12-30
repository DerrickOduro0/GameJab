import { count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hideCup, setSample } from "@/app/actions/organiser";
import CupCard from "@/components/CupCard";
import Organiser from "@/components/Organiser";
import { ActionButton } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRules, realCup } from "@/lib/queries";
import { storage } from "@/lib/picture-store";
import { deskJobs } from "@/lib/jobs";
import { cups, entries, users, type Cup } from "@/lib/db/schema";

const TOOLS = [
  ["The flag", "Who holds it and who's in line", "/organiser/flag", "M5 3h2v1h12l-3 5 3 5H7v7H5z"],
  ["People", "Your team, suspensions, password links", "/organiser/people", "M9 5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM2 20c0-4 3-6 7-6s7 2 7 6zM16 5.5a3 3 0 1 1 0 6zM17.5 14c3 .4 4.5 2.5 4.5 6h-4c0-2.500-.8-4.500-2-6z"],
  ["Reports", "What players have flagged", "/organiser/reports", "M12 3l10 18H2zM11 10v5h2v-5zM11 16.5v2h2v-2z"],
  ["Home banner", "Your own pictures at the top of the home page", "/organiser/banner", "M2 5h20v14H2zM5 16h14l-5-6-3.500 4-2-2z"],
  ["Highlights", "Videos on the Watch page", "/organiser/videos", "M3 5h18v14H3zM10 8.500v7l6-3.500z"],
  ["Write a post", "Share news with everyone", "/community/new", "M3 4h18v12h-9l-5 5v-5H3z"],
  ["Site settings", "Your links and blocked words", "/organiser/settings", "M4 4h16v4H4zM4 10h7v10H4zM13 10h7v10h-7z"],
] as const;

export default async function Page() {
  const db = await getDb();
  if (!(await db.select({ id: users.id }).from(users).where(eq(users.role, "organiser")).limit(1)).length) redirect("/organiser/setup");
  const me = await requireCupStaff();
  const [list, approved, jobs, disk, rules] = await Promise.all([
    db.select().from(cups).where(realCup).orderBy(desc(cups.createdAt)),
    db.select({ cupId: entries.cupId, n: count() }).from(entries).where(eq(entries.status, "approved")).groupBy(entries.cupId), deskJobs(me), storage(), getRules()]);
  const mb = (n: number) => `${Math.round(n / 1_000_000)} MB`;
  const confirmed = new Map(approved.map((w) => [w.cupId, w.n]));
  const hasSample = list.some((c) => c.sample);
  const active = list.filter((c) => c.status !== "finished"), over = list.filter((c) => c.status === "finished" && !c.hiddenAt), gone = list.filter((c) => c.hiddenAt);
  const note = (c: Cup) => jobs.find((j) => j.cupId === c.id)?.title ?? (c.status === "draft" ? "Only your team can see it" : c.status === "live" ? "Running fine" : undefined);
  const cards = (some: Cup[]) => <ul className="cups">{some.map((c) => <CupCard key={c.id} cup={c} players={confirmed.get(c.id) ?? 0} href={`/organiser/cups/${c.id}`} note={note(c)} />)}</ul>;
  return (
    <Organiser title="Dashboard" actions={<Link className="btn" href="/organiser/cups/new">New cup</Link>}>
      <section><h2>Needs you</h2>{jobs.length ? <ul className="jobs">{jobs.map((j) => <li key={j.href + j.title}><Link href={j.href}><span><b>{j.title}</b><small>{j.text}</small></span><i>{j.label}</i></Link></li>)}</ul> : <p className="calm">Nothing right now. You&apos;re all caught up.</p>}</section>
      <section><h2>Your cups</h2>
        {active.length ? cards(active) : <p className="calm">{list.length ? "No cup is running. Start the next one." : "No cups yet. Create your first one, open sign-ups, and share the link."}</p>}
        {over.length > 0 && <details className="card fold"><summary>Finished cups ({over.length})</summary>{cards(over)}</details>}
        {gone.length > 0 && me.role === "organiser" && <details className="card fold"><summary>Removed cups ({gone.length})</summary><p>Off the site, but their results and titles still count.</p><ul className="people">{gone.map((c) => <li key={c.id}><b>{c.name}</b><ActionButton className="btn small line" action={hideCup.bind(null, c.id, false)}>Bring back</ActionButton></li>)}</ul></details>}</section>
      <section><h2>Everything else</h2><ul className="tools-list">{TOOLS.filter(([, , href]) => href !== "/organiser/settings" || me.role === "organiser").map(([title, text, href, d]) => <li key={title}><Link href={href}><svg viewBox="0 0 24 24" aria-hidden><path d={d} fillRule="evenodd" /></svg><span><b>{title}</b><small>{text}</small></span></Link></li>)}</ul></section>
      <section><h2>Pictures</h2><div className={`disk${disk.part >= 0.7 ? " near" : ""}`}><div className="places"><span className="fill"><i style={{ width: `${Math.min(100, Math.max(1, disk.part * 100))}%` }} /></span></div>
        <p>{mb(disk.used)} of {disk.room >= 1e9 ? "1 GB" : mb(disk.room)} used. {disk.part >= 0.9 ? "New pictures are paused. Delete some old posts with pictures to make room." : disk.part >= 0.7 ? "It's filling up. New pictures stop at 90%." : `Chat pictures clear themselves after ${rules.chatDays} days.`}</p>
        {!disk.files && me.role === "organiser" && <p className="tip">Add the Supabase secret key in Vercel to get 1 GB instead.</p>}</div></section>
      {process.env.NODE_ENV !== "production" && me.role === "organiser" && <div className="card"><h3>Sample data</h3>
        <p>Fills the site with made-up players, posts, comments and three cups, so you can try everything. Your own data is left alone. This box doesn&apos;t appear on the live site.</p>
        <div className="acts"><ActionButton action={setSample.bind(null, true)} className="btn">{hasSample ? "Start the sample again" : "Add sample data"}</ActionButton>
          {hasSample && <ActionButton action={setSample.bind(null, false)} className="btn line" confirm="Remove all sample data?">Remove sample data</ActionButton>}</div></div>}
    </Organiser>
  );
}
