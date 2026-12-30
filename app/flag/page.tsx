import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Crest } from "@/components/Crest";
import { FlagArt } from "@/components/Flag";
import { FlagActions, FollowFlag } from "@/components/FlagActions";
import Halves, { CUPS } from "@/components/Halves";
import { LiveRefresh } from "@/components/Live";
import { whenText } from "@/components/Match";
import { getMe, runsCups } from "@/lib/auth";
import { defended, getFlag, heldFor } from "@/lib/flag";
import { flagAwake } from "@/lib/days";
import { getRules } from "@/lib/queries";
import { clock } from "@/lib/rules";
import { formatDay } from "@/lib/format";

export const metadata: Metadata = { title: "The flag", description: "One player holds the flag. Beat them and it's yours." };
const Name = ({ p }: { p: { name: string; username: string | null } }) => (p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : <>{p.name}</>);

export default async function Page() {
  const [flag, me, rules] = await Promise.all([getFlag(), getMe(), getRules()]);
  const allDay = rules.flagFrom === 0 && rules.flagTo === 24, hours = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;
  const { holder, bout, line, past } = flag;
  const length = (r: (typeof past)[number]) => (r.to ?? new Date()).getTime() - r.from.getTime();
  const longest = past.length > 1 ? past.reduce((a, b) => (length(b) > length(a) ? b : a)) : null;
  const most = past.length > 1 ? past.reduce((a, b) => (b.defences > a.defences ? b : a)) : null;
  return (
    <>
      <LiveRefresh seconds={30} />
      <section className="band page"><div className="in">
        <h1>The flag</h1>
        <Halves links={CUPS} on="/flag" />
        {holder ? <div className="holder">
          <div className="held"><Avatar name={holder.username ?? holder.name} look={holder.look} size={76} /><FlagArt size={50} /></div>
          <div>
            <h2><Name p={holder} /> holds the flag</h2>
            <p>Held for {heldFor(holder.since)}, with {defended(holder.defences)}.</p>
            {bout && <p><Link href={`/matches/${bout.match.id}`}>{bout.challenger.name} is challenging now</Link>. {bout.match.state === "live" ? "They're live." : `${whenText(bout.match)}.`}</p>}
            {!bout && line.length > 0 && !flagAwake(rules) && <p>The next match starts at {clock(rules.flagFrom)}.</p>}
            <div className="acts"><FlagActions flag={flag} /><FollowFlag on={flag.alerts} /></div>
          </div>
        </div> : <div className="holder"><div className="held"><FlagArt size={70} /></div><div><h2>Nobody holds the flag yet</h2><p>Soon one player will be given it. Beat them and it&apos;s yours.</p>{runsCups(me) && <Link className="btn" href="/organiser/flag">Give it to someone</Link>}</div></div>}

        {holder && <div className="card queue"><h3>In line{line.length > 0 && ` (${line.length})`}</h3>{line.length ? <ol className="players">{line.map((p, i) => <li key={p.entryId} className="team"><b>{i + 1}</b><Crest name={p.name} look={p.look} size={22} /><Name p={p} /></li>)}</ol> : <p>{bout ? "Nobody is waiting, so you'd play next." : "Nobody is waiting, so your turn would come straight away."}</p>}</div>}

        <div className={longest && most ? "hub" : undefined}>
          <div className="lane">
            {past.length > 0 && <div><h2>Who has held it</h2><ol className="reigns">{past.map((r) => <li key={r.id}>
              <Crest name={r.name} look={r.look} size={20} /><span><b><Name p={r} /></b><small>{r.how}, {formatDay(r.from)}</small></span><span><b>{heldFor(r.from, r.to ?? undefined)}</b><small>{r.to ? (r.defences ? defended(r.defences) : "No defences") : "Holding now"}</small></span></li>)}</ol></div>}
            <details className="card fold"><summary>How the flag works</summary><ol className="how plain">
              <li>One player holds the flag. Anyone can challenge them, and you wait in line for your turn.</li>
              <li>When your turn comes you have {hours(rules.flagHours)} to play.{!allDay && ` New matches start between ${clock(rules.flagFrom)} and ${clock(rules.flagTo)}.`} Both of you report the score, with a screenshot.</li>
              <li>Beat the holder and the flag is yours. A draw keeps it where it is.</li>
              <li>If only one of you says they&apos;re ready and the other never plays, the ready player wins.</li>
              <li>{rules.flagWait ? `If you lose, you wait ${hours(rules.flagWait)} before challenging that player again. We tell you when the wait is over.` : "If you lose, you can join the line again straight away."}</li></ol></details>
          </div>
          {longest && most && <aside>
            <div className="card"><h3>Records</h3><dl className="records"><div><dt>Longest hold</dt><dd>{longest.name}, {heldFor(longest.from, longest.to ?? undefined)}</dd></div>{most.defences > 0 && <div><dt>Most defences</dt><dd>{most.name}, {most.defences}</dd></div>}</dl></div>
          </aside>}
        </div>
      </div></section>
    </>
  );
}
