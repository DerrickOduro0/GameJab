import Link from "next/link";
import { formatWhen } from "@/lib/format";
import { isOverdue } from "@/lib/status";
import type { CupView } from "@/lib/queries";
import type { getBout, Holder } from "@/lib/flag";
import { Avatar } from "./Avatar";
import { Trophy } from "./Bits";
import { Crest } from "./Crest";
import { Countdown } from "./Live";
import { whenText } from "./Match";

export const spotlight = ({ matches }: CupView) =>
  matches.find((m) => m.state === "live")
  ?? matches.filter((m) => m.state === "scheduled" && m.home && m.away).sort((a, b) => ((a.playAt ?? a.dueAt)?.getTime() ?? Infinity) - ((b.playAt ?? b.dueAt)?.getTime() ?? Infinity))[0]
  ?? null;

// The same card when the flag is the main thing: the match for it, or who's holding it.
export function FlagBoard({ holder, bout, mine }: { holder: Holder; bout: Awaited<ReturnType<typeof getBout>>; mine: boolean }) {
  if (!bout) return <div className="board"><Avatar name={holder.username ?? holder.name} look={holder.look} size={104} /><p>Nobody is challenging right now. Be the first.</p></div>;
  const live = bout.match.state === "live", at = bout.match.playAt ?? bout.match.dueAt;
  return (
    <div className="board">
      <p>{live ? <b className="live">Live</b> : <b>Flag match</b>}</p>
      <div className="versus">{[bout.holder, bout.challenger].map((p) => <span key={p.entryId}><Crest name={p.name} look={p.look} size={52} />{p.name}</span>)}<i>v</i></div>
      {!live && at && <><Countdown to={at.toISOString()} late="Result coming soon" label="Time left to play" /><p>{whenText(bout.match)}</p></>}
      {!mine && <Link className="btn line" href={`/matches/${bout.match.id}`}>Match page</Link>}
    </div>
  );
}

// The broadcast-style card over the stadium.
export function Scoreboard({ view }: { view: CupView }) {
  const m = spotlight(view);
  if (view.champion && view.cup.status === "finished") return <div className="board win"><Trophy size={64} /><p>Champion</p><strong>{view.champion.name}</strong></div>;
  if (!m?.home || !m.away) return (
    <div className="board"><p>{view.cup.status === "open" ? "Places confirmed" : "Players confirmed"}</p><strong>{view.players.length} <small>of {view.cup.capacity}</small></strong>
      {isOverdue(view.cup) ? <p className="count-late">New date coming soon</p> : view.cup.startsAt && <><Countdown to={view.cup.startsAt.toISOString()} /><p>{formatWhen(view.cup.startsAt)}</p></>}</div>
  );
  const live = m.state === "live";
  return (
    <div className="board">
      <p>{live ? <b className="live">Live</b> : <b>Next match</b>} {m.label}</p>
      <div className="versus">{[m.home, m.away].map((p) => <span key={p.id}><Crest name={p.name} look={p.look} size={52} />{p.name}</span>)}<i>v</i></div>
      {!live && m.playAt ? <><Countdown to={m.playAt.toISOString()} /><p>{formatWhen(m.playAt)}</p></> : !live && m.dueAt && <><Countdown to={m.dueAt.toISOString()} late="Result coming soon" label="Time left to play" /><p>{whenText(m)}</p></>}
      <Link className="btn" href={`/matches/${m.id}`}>{live ? "Watch and chat" : "Match page"}</Link>
    </div>
  );
}
