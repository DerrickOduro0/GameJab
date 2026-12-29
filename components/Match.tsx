import Link from "next/link";
import { isBye } from "@/lib/cup";
import { groupName } from "@/lib/league";
import { byWhen } from "@/lib/days";
import { formatWhen } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { Crest } from "./Crest";

export const name = (m: MatchView, side: "home" | "away") => m[side]?.name ?? (isBye(m) ? "Bye" : "To be decided");

// When it's played: an agreed or set time if there is one, or else the last day.
export const whenText = (m: Pick<MatchView, "playAt" | "dueAt">) => (m.playAt ? formatWhen(m.playAt) : m.dueAt ? `Play by ${byWhen(m.dueAt).replace("the end of ", "")}` : "Time to be set");
export const note = (m: MatchView) =>
  m.stage === "ko" && isBye(m) ? "Straight through" : m.state === "live" ? "Live" : m.walkover ? (m.winnerId ? "No-show" : "Not played") : m.homePens !== null ? `Penalties ${m.homePens}–${m.awayPens}`
    : m.state === "done" ? "Full time" : whenText(m);

export function MatchRow({ m, where = false, group = false, cup }: { m: MatchView; where?: boolean; group?: boolean; cup?: string }) {
  const side = (s: "home" | "away") => <span className={`team ${m.winnerId && m.winnerId === (s === "home" ? m.homeId : m.awayId) ? "won" : ""}`}>{m[s] && <Crest name={m[s]!.name} look={m[s]!.look} size={18} />}<span>{name(m, s)}</span></span>;
  const inside = <>{side("home")}<b>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "v"}</b>{side("away")}{(cup || where || group || note(m) !== "Full time") && <small>{[cup ?? (where ? m.label : group && m.stage === "table" ? groupName(m.grp) : null), note(m) === "Full time" ? null : note(m)].filter(Boolean).join(", ")}</small>}</>;
  return <li>{m.home && m.away ? <Link className={`row ${m.state}`} href={`/matches/${m.id}`}>{inside}</Link> : <div className="row">{inside}</div>}</li>;
}
