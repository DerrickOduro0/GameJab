import Link from "next/link";
import { isBye, roundName } from "@/lib/cup";
import { formatWhen } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { Crest } from "./Crest";

export const name = (m: MatchView, side: "home" | "away") => m[side]?.name ?? (isBye(m) ? "Bye" : "To be decided");

const note = (m: MatchView) =>
  isBye(m) ? "Straight through" : m.state === "live" ? "Live" : m.walkover ? "No-show" : m.homePens !== null ? `Penalties ${m.homePens}–${m.awayPens}`
    : m.state === "done" ? "Full time" : m.playAt ? formatWhen(m.playAt) : "Time to be set";

export function MatchBox({ m }: { m: MatchView }) {
  const inside = <>
    {(["home", "away"] as const).map((side) => {
      const id = side === "home" ? m.homeId : m.awayId;
      return (
        <div key={side} className={id === null ? "tbd" : m.winnerId === id ? "won" : m.winnerId ? "lost" : undefined}>
          {m[side] ? <Crest name={m[side]!.name} look={m[side]!.look} size={18} /> : <i className="blank" />}<span>{name(m, side)}</span><b>{side === "home" ? m.homeScore : m.awayScore}</b>
        </div>
      );
    })}
    <small>{note(m)}</small>
  </>;
  return m.home && m.away ? <Link href={`/matches/${m.id}`} className={`box ${m.state}`}>{inside}</Link> : <div className={`box ${m.state}`}>{inside}</div>;
}

export function MatchRow({ m, rounds }: { m: MatchView; rounds?: number }) {
  const side = (s: "home" | "away") => <span className={`team ${m.winnerId && m.winnerId === (s === "home" ? m.homeId : m.awayId) ? "won" : ""}`}>{m[s] && <Crest name={m[s]!.name} look={m[s]!.look} size={22} />}{name(m, s)}</span>;
  const inside = <>{side("home")}<b>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "v"}</b>{side("away")}<small>{rounds ? `${roundName(m.round, rounds)}, ${note(m)}` : note(m)}</small></>;
  return <li>{m.home && m.away ? <Link className={`row ${m.state}`} href={`/matches/${m.id}`}>{inside}</Link> : <div className="row">{inside}</div>}</li>;
}
