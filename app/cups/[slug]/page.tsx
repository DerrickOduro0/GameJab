import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CupBracket from "@/components/CupBracket";
import { LiveRefresh, Share } from "@/components/Live";
import { MatchRow } from "@/components/Match";
import Register from "@/components/Register";
import Thread from "@/components/Thread";
import Link from "next/link";
import Halves from "@/components/Halves";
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

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ view?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await getCup((await params).slug);
  if (!view) return { title: "Cup not found" };
  return { title: view.cup.name, description: view.cup.about || `Bracket, fixtures and results for ${view.cup.name}.`, robots: view.cup.sample ? { index: false } : undefined };
}

export default async function CupPage({ params, searchParams }: Props) {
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
  const here = `/cups/${cup.slug}`;
  const tabs = [
    ...(rounds ? [["bracket", days ? "Knockout" : "Bracket"]] : []), ...(tables.length ? [["table", tables.length > 1 ? "Groups" : "Table"]] : []),
    ...(matches.length ? [["matches", "Matches"]] : []), ["info", "Info"], ["chat", "Chat"],
  ] as [string, string][];
  const asked = (await searchParams).view;
  const tab = tabs.find(([k]) => k === asked)?.[0] ?? tabs[0][0];
  return (
    <>
      <LiveRefresh seconds={cup.status === "live" ? 15 : 60} />
      <section className="cuphead"><CupArt name={cup.name} done={cup.status === "finished"} /><div className="in headline">
        <div><span className={`status ${cup.status}`}>{STATUS[cup.status]}</span><h1>{cup.name}</h1>
          <p>{champion && cup.status === "finished" ? `Won by ${champion.name}` : `${players.length} of ${cup.capacity} players`}{cup.prize && `, prize: ${cup.prize}`}{cup.sample && ", sample data"}</p></div>
        {open && tab !== "info" ? <Link className="btn small" href={`${here}#enter`}>Enter</Link> : <Share title={cup.name} className="btn small ghost" />}
      </div></section>
      <div className="cuptabs"><Halves links={tabs.map(([k, label]) => [k === tabs[0][0] ? here : `${here}?view=${k}`, label])} on={tab === tabs[0][0] ? here : `${here}?view=${tab}`} /></div>
      {showing && tab !== "chat" && tab !== "info" && <section className="band"><div className="in"><OnAir live={showing} /></div></section>}
      <section className="band page"><div className="in">
        {tab === "bracket" && <CupBracket view={view} />}
        {tab === "table" && <><Key format={cup.format} /><div className={tables.length > 1 ? "tables" : undefined}>{tables.map((t) => <div className="card flat" key={t.name}>{tables.length > 1 && <h3>{t.name}</h3>}<Standings table={t} format={cup.format} me={me?.username} /></div>)}</div></>}
        {tab === "matches" && <div className="days">{parts.map((p) => <details className="day" key={p.key} open={parts.length < 2 || p.key === now}><summary>{p.title}</summary><ul className="rows">{p.list.map((m) => <MatchRow key={m.id} m={m} group={tables.length > 1} />)}</ul></details>)}</div>}
        {tab === "info" && <div className="hub">
          <div className="lane">
            {open && <div id="enter"><Register view={view} /></div>}
            <div className="card"><h3>{cup.styleName || "How it works"}</h3>{cup.about && <p>{cup.about}</p>}<p>{explain(cup.format, cup.status === "open" ? cup.capacity : Math.max(2, players.length))}</p>
              {cup.startsAt && <dl className="facts"><div><dt>Starts</dt><dd>{isOverdue(cup) ? "New date coming soon" : formatWhen(cup.startsAt)}</dd></div></dl>}</div>
            {cup.rules && <div className="card"><h3>Rules</h3><ul className="rules">{cup.rules.split("\n").filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          </div>
          <aside><div className="card"><h3>Players</h3>{players.length ? <ul className="players">{players.map((p) => <li key={p.id} className="team"><Crest name={p.name} look={p.look} size={18} />{p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : p.name}</li>)}</ul> : <p>Nobody is confirmed yet.</p>}</div></aside>
        </div>}
        {tab === "chat" && <Thread target={{ kind: "cup", id: cup.id }} path={`${here}?view=chat`} />}
      </div></section>
    </>
  );
}
