import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CupBracket from "@/components/CupBracket";
import { LiveRefresh, Share } from "@/components/Live";
import Fixture from "@/components/Fixture";
import Picture from "@/components/Picture";
import { groupColour } from "@/lib/shape";
import Register from "@/components/Register";
import Room from "@/components/Room";
import { whenText } from "@/components/Match";
import { hasNew } from "@/lib/room-data";
import Link from "next/link";
import Back from "@/components/Back";
import Halves from "@/components/Halves";
import { CupFace } from "@/components/Bits";
import OnAir from "@/components/OnAir";
import { listLive } from "@/lib/streams";
import { Crest } from "@/components/Crest";
import Standings, { Key } from "@/components/Standings";
import { getMe, runsCups } from "@/lib/auth";
import { isBye } from "@/lib/cup";
import { explain } from "@/lib/league";
import { formatWhen } from "@/lib/format";
import { entryIn, getCup, type MatchView } from "@/lib/queries";
import { isOverdue, STATUS } from "@/lib/status";

const grouped = (list: MatchView[]) => [...new Set(list.map((m) => m.grp ?? 0))].sort((a, b) => a - b).map((g) => [g, list.filter((m) => (m.grp ?? 0) === g)] as const);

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
  if (view.cup.format.kind === "friendly") redirect("/friendlies");
  const { cup, players, matches, rounds, days, tables, champion } = view;
  // Each matchday or knockout round, newest stage first. The one being played is open.
  const parts = [...Array.from({ length: rounds }, (_, r) => ["ko", r] as const), ...Array.from({ length: days }, (_, r) => ["table", r] as const)]
    .map(([stage, r]) => ({ key: stage + r, list: matches.filter((m) => m.stage === stage && m.round === r && !(stage === "ko" && isBye(m))), title: stage === "table" ? `Matchday ${r + 1}` : matches.find((m) => m.stage === "ko" && m.round === r)!.label }));
  const now = parts.find((p) => p.list.some((m) => m.state !== "done" && m.home && m.away))?.key ?? parts[0]?.key;
  const open = cup.status === "open", entry = me ? await entryIn(cup.id, me.id) : null, inside = entry && entry.status !== "declined";
  // The match this person should be playing, one tap away from every tab.
  const next = entry && cup.status === "live" ? matches.filter((m) => m.state !== "done" && m.home && m.away && (m.homeId === entry.id || m.awayId === entry.id)).sort((a, b) => ((a.playAt ?? a.dueAt)?.getTime() ?? 0) - ((b.playAt ?? b.dueAt)?.getTime() ?? 0))[0] : undefined;
  const rival = next && (next.homeId === entry!.id ? next.away : next.home)!;
  const showing = live.find((x) => matches.some((m) => m.id === x.matchId));
  const here = `/cups/${cup.slug}`;
  const tabs = [
    ...(rounds ? [["bracket", days ? "Knockout" : "Bracket"]] : []), ...(tables.length ? [["table", tables.length > 1 ? "Groups" : "Table"]] : []),
    ...(matches.length ? [["matches", "Matches"]] : []), ["info", "Info"], ["players", `Players ${players.length}`], ["chat", "Chat"],
  ] as [string, string][];
  const asked = (await searchParams).view;
  const tab = tabs.find(([k]) => k === asked)?.[0] ?? tabs[0][0];
  return (
    <>
      {tab !== "chat" && <LiveRefresh seconds={cup.status === "live" ? 15 : 60} />}
      <section className="cuphead"><CupFace cup={cup} /><div className="in headline">
        <div><Back href="/cups">Cups</Back><span className={`status ${cup.status}`}>{STATUS[cup.status]}</span><h1>{cup.name}</h1>
          {!(open && tab === "info") && <p>{champion && cup.status === "finished" ? `Won by ${champion.name}` : `${players.length} of ${cup.capacity} players`}{cup.prize && `, prize: ${cup.prize}`}{cup.sample && ", sample data"}</p>}</div>
        {inside && open ? <span className="status inside">{entry.status === "approved" ? "You're in" : "Entry sent"}</span> : open && tab !== "info" ? <Link className="btn small" href={`${here}#enter`}>Enter</Link> : !runsCups(me) && <Share title={cup.name} className="btn small ghost" />}{runsCups(me) && <Link className="btn small ghost" href={`/organiser/cups/${cup.id}`}>Manage</Link>}
      </div></section>
      <div className="cuptabs"><Halves links={tabs.map(([k, label]) => [k === tabs[0][0] ? here : `${here}?view=${k}`, label])} on={tab === tabs[0][0] ? here : `${here}?view=${tab}`} dot={tab !== "chat" && (await hasNew(me, "cup", cup.id)) ? `${here}?view=chat` : undefined} /></div>
      {next && rival && tab !== "chat" && <div className="cupnext"><Link className="card strip" href={`/matches/${next.id}`}><Crest name={rival.name} look={rival.look} size={34} /><span><b>Your next match: {rival.name}</b><small>{whenText(next)}</small></span><i>Open</i></Link></div>}
      {showing && tab !== "chat" && tab !== "info" && <section className="band"><div className="in"><OnAir live={showing} /></div></section>}
      {tab === "chat" ? <Room title={cup.name} room={`cup-${cup.id}`} path={`${here}?view=chat`} empty="No messages yet. Say hello to the other players." /> : <section className="band page"><div className="in">
        {tab === "bracket" && <><CupBracket view={view} /><div className="acts mid"><Picture src={`${here}/picture?of=bracket`} title={`${cup.name} bracket`} /></div></>}
        {tab === "table" && <><div className="ends"><Key format={cup.format} /><Picture src={`${here}/picture?of=table`} title={`${cup.name} ${tables.length > 1 ? "groups" : "table"}`} /></div><div className="tables">{tables.map((t, i) => <div className="group" key={t.name} style={{ "--g": groupColour(i) } as CSSProperties}><Standings table={t} title={tables.length > 1 ? t.name : undefined} format={cup.format} me={me?.username} />{tables.length > 1 && <Picture src={`${here}/picture?of=group${i}`} title={`${cup.name} ${t.name} fixtures`} label="Fixtures picture" />}</div>)}</div></>}
        {tab === "matches" && <div className="days">{parts.map((p) => <details className="day" key={p.key} open={parts.length < 2 || p.key === now}><summary>{p.title}</summary><div className="fixtures">{grouped(p.list).map(([g, list]) => <section key={g} style={{ "--g": groupColour(g) } as CSSProperties}>{tables.length > 1 && p.key.startsWith("table") && <h3>{tables[g]?.name}</h3>}<ul>{list.map((m) => <Fixture key={m.id} m={m} />)}</ul></section>)}</div>{p.list.length > 0 && <div className="acts mid"><Picture src={`${here}/picture?of=${p.key}`} title={`${cup.name} ${p.title}`} /></div>}</details>)}</div>}
        {tab === "info" && <div className="hub">
          <div className="lane">
            {open && <div id="enter"><Register view={view} /></div>}
            {!open && <div className="card"><h3>{cup.styleName || "How it works"}</h3>{cup.about && <p>{cup.about}</p>}<p>{explain(cup.format, cup.status === "open" ? cup.capacity : Math.max(2, players.length))}</p>
              {cup.startsAt && <dl className="facts"><div><dt>Starts</dt><dd>{isOverdue(cup) ? "New date coming soon" : formatWhen(cup.startsAt)}</dd></div></dl>}</div>}
            {cup.rules && <div className="card"><h3>Rules</h3><ul className="rules">{cup.rules.split("\n").filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          </div>
        </div>}
        {tab === "players" && <div className="slim">{players.length ? <ul className="players full">{players.map((p) => <li key={p.id} className="team"><Crest name={p.name} look={p.look} size={26} />{p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : p.name}</li>)}</ul> : <p className="empty">Nobody is confirmed yet. {open && "Be the first."}</p>}</div>}
      </div></section>}
    </>
  );
}
