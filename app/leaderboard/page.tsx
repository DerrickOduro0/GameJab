import type { Metadata } from "next";
import Link from "next/link";
import { Crest } from "@/components/Crest";
import { FlagArt } from "@/components/Flag";
import { PlayTabs } from "@/components/Halves";
import Table, { Podium, points } from "@/components/Table";
import { Trophy } from "@/components/Bits";
import { getMe } from "@/lib/auth";
import { defended, getHolder, heldFor } from "@/lib/flag";
import { getFlagRecords, getRanking, getWinners, POINTS } from "@/lib/ranking";

export const metadata: Metadata = { title: "Rankings", description: "Every GameJab player, ranked across cups, the flag and friendlies." };
const Who = ({ p }: { p: { name: string; username: string | null } }) => (p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : <>{p.name}</>);

export default async function Page() {
  const [{ table, sample }, me, winners, records, holder] = await Promise.all([getRanking(), getMe(), getWinners(), getFlagRecords(), getHolder()]);
  const at = me ? table.findIndex((r) => r.userId === me.id) : -1, mine = table[at], above = table[at - 1];
  const th = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
  return (
    <>
      <PlayTabs on="/leaderboard" />
      <section className="band page"><div className="in">
        <h1 className="sr">Rankings</h1>
        {sample && <p className="tag">Sample data</p>}
        <div className="hub">
          <div className="lane">
            {table.length >= 3 && <Podium rows={table} />}
            {me && table.length > 0 && <p className="tip">{mine ? <><b>You&apos;re {th(at + 1)}</b> with {points(mine.points)}. {above ? `${points(above.points - mine.points + 1)} more to pass ${above.name}.` : "Stay there."}</> : "You're not in the table yet. Your first match puts you in."}</p>}
            {table.length ? <div className="card flat"><Table rows={table} me={me?.id} /></div>
              : <div className="card"><h3>Nobody is ranked yet</h3><p>The table starts with the first result, from a cup, the flag or a friendly.</p><div className="acts"><Link className="btn" href="/friendlies">Play a friendly</Link></div></div>}
            <details className="card fold"><summary>How the points work</summary><ul className="how plain">
              <li>Cups and leagues: {POINTS.win} for a win and {POINTS.draw} for a draw. Winning the whole thing adds {POINTS.title}.</li>
              <li>The flag: {POINTS.win} for a win, whether you take it or defend it, and {POINTS.draw} for a draw.</li>
              <li>Friendlies: {POINTS.friendly} for a win, for up to {POINTS.friendlyMax} wins against the same player.</li>
              <li>If two players are level, titles come first, then wins, then goal difference.</li></ul></details>
          </div>
          <aside>
            {(holder || records) && <div className="card"><h3 className="iconed"><FlagArt size={22} />The flag</h3><dl className="records">
              {holder && <div><dt>Holding it now</dt><dd><Who p={holder} />, {heldFor(holder.since)}</dd></div>}
              {records?.most && <div><dt>Most defences</dt><dd><Who p={records.most} />, {defended(records.most.defences)}</dd></div>}
              {records && <div><dt>Longest hold</dt><dd><Who p={records.longest} />, {heldFor(records.longest.from, records.longest.to ?? undefined)}</dd></div>}</dl></div>}
            <div className="card"><h3 className="iconed"><Trophy size={22} />Cup winners</h3>{winners.length ? <ol className="winners">{winners.map((w) => <li key={w.id}><Crest name={w.name} look={w.look} size={24} /><span><b><Who p={w} /></b><small>{w.hiddenAt ? w.cup : <Link href={`/cups/${w.slug}`}>{w.cup}</Link>}</small></span></li>)}</ol> : <p>The first name goes up when a cup is won.</p>}</div>
            <p><Link href="/invite">Who brought the most friends?</Link></p>
          </aside>
        </div>
      </div></section>
    </>
  );
}
