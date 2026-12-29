import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CupBracket from "@/components/CupBracket";
import { LiveRefresh, Share } from "@/components/Live";
import { MatchRow } from "@/components/Match";
import Register from "@/components/Register";
import Thread from "@/components/Thread";
import Link from "next/link";
import { hasStream, Stream } from "@/components/Watch";
import { CupArt } from "@/components/Bits";
import { Crest } from "@/components/Crest";
import { isBye, roundName } from "@/lib/cup";
import { formatWhen } from "@/lib/format";
import { getCup, getSettings } from "@/lib/queries";
import { isOverdue, STATUS } from "@/lib/status";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await getCup((await params).slug);
  if (!view) return { title: "Cup not found" };
  return { title: view.cup.name, description: view.cup.about || `Bracket, fixtures and results for ${view.cup.name}.`, robots: view.cup.sample ? { index: false } : undefined };
}

export default async function CupPage({ params }: Props) {
  const [view, settings] = await Promise.all([getCup((await params).slug), getSettings()]);
  if (!view) notFound();
  const { cup, players, matches, rounds, champion } = view;
  const open = cup.status === "open";
  return (
    <>
      <LiveRefresh seconds={cup.status === "live" ? 15 : 60} />
      <section className="cuphead"><CupArt name={cup.name} done={cup.status === "finished"} /><div className="in">
        <span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>
        <h1>{cup.name}</h1>
        {cup.about && <p>{cup.about}</p>}
        <dl className="facts">
          <div><dt>Players</dt><dd>{players.length} of {cup.capacity}</dd></div>
          {cup.startsAt && <div><dt>First round</dt><dd>{isOverdue(cup) ? "New time coming soon" : formatWhen(cup.startsAt)}</dd></div>}
          {cup.prize && <div><dt>Prize</dt><dd>{cup.prize}</dd></div>}
          {champion && cup.status === "finished" && <div><dt>Champion</dt><dd>{champion.name}</dd></div>}
        </dl>
        <div className="acts">{open && <a className="btn" href="#enter">Enter this cup</a>}<Share title={cup.name} />{cup.sample && <span className="tag">Sample data</span>}</div>
      </div></section>
      {matches.length > 0 && <section className="band"><div className="in"><h2>Bracket</h2><CupBracket view={view} /></div></section>}
      <section className={matches.length ? "band alt" : "band"}><div className="in hub">
        <div className="lane">
          {cup.status === "live" && hasStream(view) && <Stream view={view} tiktok={settings.tiktokUrl} />}
          {matches.length > 0 && <div className="card"><h2>Fixtures and results</h2>{Array.from({ length: rounds }, (_, r) => <div key={r}><h3>{roundName(r, rounds)}</h3><ul className="rows">{matches.filter((m) => m.round === r && !isBye(m)).map((m) => <MatchRow key={m.id} m={m} />)}</ul></div>)}</div>}
          <Thread target={{ kind: "cup", id: cup.id }} path={`/cups/${cup.slug}`} />
        </div>
        <aside>
          {open && <div id="enter"><Register view={view} /></div>}
          <div className="card"><h3>Players</h3>{players.length ? <ul className="players">{players.map((p) => <li key={p.id} className="team"><Crest name={p.name} look={p.look} size={22} />{p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : p.name}</li>)}</ul> : <p>Nobody is confirmed yet.</p>}</div>
          {cup.rules && <div className="card"><h3>Rules</h3><ul className="rules">{cup.rules.split("\n").filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        </aside>
      </div></section>
    </>
  );
}
