import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CupBracket from "@/components/CupBracket";
import { LiveRefresh, Share } from "@/components/Live";
import { MatchRow } from "@/components/Match";
import Register from "@/components/Register";
import Thread from "@/components/Thread";
import Link from "next/link";
import { CupArt } from "@/components/Bits";
import OnAir from "@/components/OnAir";
import { listLive } from "@/lib/streams";
import { Crest } from "@/components/Crest";
import Standings, { Key } from "@/components/Standings";
import { getMe } from "@/lib/auth";
import { isBye } from "@/lib/cup";
import { explain } from "@/lib/league";
import { formatWhen } from "@/lib/format";
import { getCup } from "@/lib/queries";
import { isOverdue, STATUS } from "@/lib/status";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await getCup((await params).slug);
  if (!view) return { title: "Cup not found" };
  return { title: view.cup.name, description: view.cup.about || `Bracket, fixtures and results for ${view.cup.name}.`, robots: view.cup.sample ? { index: false } : undefined };
}

export default async function CupPage({ params }: Props) {
  const [view, live, me] = await Promise.all([getCup((await params).slug), listLive(), getMe()]);
  if (!view) notFound();
  if (view.cup.format.kind === "flag") redirect("/flag");
  const { cup, players, matches, rounds, days, tables, champion } = view;
  // Each matchday or knockout round, newest stage first. The one being played is open.
  const parts = [...Array.from({ length: rounds }, (_, r) => ["ko", r] as const), ...Array.from({ length: days }, (_, r) => ["table", r] as const)]
    .map(([stage, r]) => ({ key: stage + r, list: matches.filter((m) => m.stage === stage && m.round === r && !(stage === "ko" && isBye(m))), title: stage === "table" ? `Matchday ${r + 1}` : matches.find((m) => m.stage === "ko" && m.round === r)!.label }));
  const now = parts.find((p) => p.list.some((m) => m.state !== "done" && m.home && m.away))?.key ?? parts[0]?.key;
  const open = cup.status === "open";
  const showing = live.find((x) => matches.some((m) => m.id === x.matchId));
  return (
    <>
      <LiveRefresh seconds={cup.status === "live" ? 15 : 60} />
      <section className="cuphead"><CupArt name={cup.name} done={cup.status === "finished"} /><div className="in">
        <span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>
        <h1>{cup.name}</h1>
        {cup.styleName && <p><b>{cup.styleName}</b></p>}
        {cup.about && <p>{cup.about}</p>}
        <p>{explain(cup.format, cup.status === "open" ? cup.capacity : Math.max(2, players.length))}</p>
        <dl className="facts">
          <div><dt>Players</dt><dd>{players.length} of {cup.capacity}</dd></div>
          {cup.startsAt && <div><dt>Starts</dt><dd>{isOverdue(cup) ? "New date coming soon" : formatWhen(cup.startsAt)}</dd></div>}
          {cup.prize && <div><dt>Prize</dt><dd>{cup.prize}</dd></div>}
          {champion && cup.status === "finished" && <div><dt>Champion</dt><dd>{champion.name}</dd></div>}
        </dl>
        <div className="acts">{open && <a className="btn" href="#enter">Enter</a>}<Share title={cup.name} />{cup.sample && <span className="tag">Sample data</span>}</div>
      </div></section>
      {rounds > 0 && <section className="band"><div className="in"><h2>{days ? "Knockout" : "Bracket"}</h2><CupBracket view={view} /></div></section>}
      {tables.length > 0 && <section className="band"><div className="in"><h2>{tables.length > 1 ? "Groups" : "Table"}</h2><Key format={cup.format} /><div className={tables.length > 1 ? "tables" : undefined}>{tables.map((t) => <div className="card flat" key={t.name}>{tables.length > 1 && <h3>{t.name}</h3>}<Standings table={t} format={cup.format} me={me?.username} /></div>)}</div></div></section>}
      <section className="band"><div className="in hub">
        <div className="lane">
          {showing && <OnAir live={showing} />}
          {matches.length > 0 && <div className="card"><h2>Fixtures and results</h2>{parts.map((p) => <details className="day" key={p.key} open={!days || p.key === now}><summary>{p.title}</summary><ul className="rows">{p.list.map((m) => <MatchRow key={m.id} m={m} group={tables.length > 1} />)}</ul></details>)}</div>}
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
