import Link from "next/link";
import { isBye } from "@/lib/cup";
import { groupName } from "@/lib/league";
import { lastDay } from "@/lib/days";
import { formatDay, formatWhen } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { Crest } from "./Crest";

export const name = (m: MatchView, side: "home" | "away") => m[side]?.name ?? (isBye(m) ? "Bye" : "To be decided");

// When it's played: an agreed or set time if there is one, or else the last day.
export const whenText = (m: Pick<MatchView, "playAt" | "dueAt">) => (m.playAt ? formatWhen(m.playAt) : m.dueAt ? `Play by ${formatDay(lastDay(m.dueAt))}` : "Time to be set");
const note = (m: MatchView) =>
  m.stage === "ko" && isBye(m) ? "Straight through" : m.state === "live" ? "Live" : m.walkover ? (m.winnerId ? "No-show" : "Not played") : m.homePens !== null ? `Penalties ${m.homePens}–${m.awayPens}`
    : m.state === "done" ? "Full time" : whenText(m);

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

export function MatchRow({ m, where = false, group = false, cup }: { m: MatchView; where?: boolean; group?: boolean; cup?: string }) {
  const side = (s: "home" | "away") => <span className={`team ${m.winnerId && m.winnerId === (s === "home" ? m.homeId : m.awayId) ? "won" : ""}`}>{m[s] && <Crest name={m[s]!.name} look={m[s]!.look} size={22} />}{name(m, s)}</span>;
  const inside = <>{side("home")}<b>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "v"}</b>{side("away")}<small>{cup ? `${cup}, ${note(m)}` : where ? `${m.label}, ${note(m)}` : group && m.stage === "table" ? `${groupName(m.grp)}, ${note(m)}` : note(m)}</small></>;
  return <li>{m.home && m.away ? <Link className={`row ${m.state}`} href={`/matches/${m.id}`}>{inside}</Link> : <div className="row">{inside}</div>}</li>;
}
