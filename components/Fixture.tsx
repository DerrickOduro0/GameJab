import Link from "next/link";
import type { MatchView } from "@/lib/queries";
import { Crest } from "./Crest";
import { name, note } from "./Match";

// A match drawn like a matchday poster: crests on the ends, the score or VS in the middle.
export default function Fixture({ m }: { m: MatchView }) {
  const side = (s: "home" | "away") => {
    const p = m[s], id = s === "home" ? m.homeId : m.awayId;
    return <span className={`side${m.winnerId && m.winnerId !== id ? " lost" : ""}`}><i>{p ? <Crest name={p.name} look={p.look} size={22} /> : <u />}</i><b>{name(m, s)}</b></span>;
  };
  const text = note(m);
  const inside = <>{text !== "Full time" && <small>{text}</small>}<span className="bar">{side("home")}<strong>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "VS"}</strong>{side("away")}</span></>;
  return <li>{m.home && m.away ? <Link className={`fx ${m.state}`} href={`/matches/${m.id}`}>{inside}</Link> : <div className="fx">{inside}</div>}</li>;
}
