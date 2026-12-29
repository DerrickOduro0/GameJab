import Link from "next/link";
import { roundName } from "@/lib/cup";
import { formatWhen } from "@/lib/format";
import { isOverdue } from "@/lib/status";
import type { CupView } from "@/lib/queries";
import { Trophy } from "./Bits";
import { Crest } from "./Crest";
import { Countdown } from "./Live";
import { MatchRow } from "./Match";
import { Player } from "./Video";

export const spotlight = ({ matches }: CupView) =>
  matches.find((m) => m.state === "live")
  ?? matches.filter((m) => m.state === "scheduled" && m.home && m.away).sort((a, b) => (a.playAt?.getTime() ?? Infinity) - (b.playAt?.getTime() ?? Infinity))[0]
  ?? null;

// The broadcast-style card over the stadium.
export function Scoreboard({ view }: { view: CupView }) {
  const m = spotlight(view);
  if (view.champion && view.cup.status === "finished") return <div className="board win"><Trophy size={64} /><p>Champion</p><strong>{view.champion.name}</strong></div>;
  if (!m?.home || !m.away) return (
    <div className="board"><p>{view.cup.status === "open" ? "Places confirmed" : "Players confirmed"}</p><strong>{view.players.length} <small>of {view.cup.capacity}</small></strong>
      {isOverdue(view.cup) ? <p className="count-late">New start time coming soon</p> : view.cup.startsAt && <><Countdown to={view.cup.startsAt.toISOString()} /><p>{formatWhen(view.cup.startsAt)}</p></>}</div>
  );
  const live = m.state === "live";
  return (
    <div className="board">
      <p>{live ? <b className="live">Live</b> : <b>Next match</b>} {roundName(m.round, view.rounds)}</p>
      <div className="versus">{[m.home, m.away].map((p) => <span key={p.id}><Crest name={p.name} look={p.look} size={52} />{p.name}</span>)}<i>v</i></div>
      {!live && m.playAt && <><Countdown to={m.playAt.toISOString()} /><p>{formatWhen(m.playAt)}</p></>}
      <Link className="btn" href={`/matches/${m.id}`}>{live ? "Watch and chat" : "Match page"}</Link>
    </div>
  );
}

export function hasStream(view: CupView) { return Boolean(spotlight(view)?.streamUrl || view.cup.streamUrl); }

export function Stream({ view, tiktok }: { view: CupView; tiktok: string }) {
  const url = spotlight(view)?.streamUrl || view.cup.streamUrl;
  return <div className="stream" id="watch"><div className="frame"><Player url={url} title={`${view.cup.name} stream`} live /></div><div className="acts"><a className="btn small line" href={url} target="_blank" rel="noopener">Open on YouTube</a>{tiktok && <a className="btn small line" href={tiktok} target="_blank" rel="noopener">Watch on TikTok</a>}</div></div>;
}

export function ComingUp({ view, limit = 4 }: { view: CupView; limit?: number }) {
  const ready = view.matches.filter((x) => x.state !== "done" && x.home && x.away);
  const done = view.matches.filter((x) => x.homeScore !== null).reverse();
  const list = ready.length ? ready : done;
  if (!list.length) return null;
  return <div className="card"><h3>{ready.length ? "Coming up" : "Latest results"}</h3><ul className="rows">{list.slice(0, limit).map((x) => <MatchRow key={x.id} m={x} rounds={view.rounds} />)}</ul></div>;
}
