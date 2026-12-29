import Link from "next/link";
import type { CSSProperties } from "react";
import { bracketShape } from "@/lib/shape";
import { isBye } from "@/lib/cup";
import type { CupView, MatchView } from "@/lib/queries";
import Bracket from "./Bracket";
import { cupColours, Trophy } from "./Bits";
import { Crest } from "./Crest";
import { name, whenText } from "./Match";

// One tie: a crest, a name and a score for each player.
function Tie({ m }: { m: MatchView }) {
  const note = m.state === "live" ? "Live" : m.walkover && !isBye(m) ? "No-show" : m.homePens !== null ? `Pens ${m.homePens}–${m.awayPens}` : null;
  const inside = <>
    {(["home", "away"] as const).map((side) => {
      const p = m[side], id = side === "home" ? m.homeId : m.awayId, score = side === "home" ? m.homeScore : m.awayScore;
      return <span key={side} className={!p ? "tbd" : m.winnerId === id ? "won" : m.winnerId ? "lost" : undefined}>
        <i>{p ? <Crest name={p.name} look={p.look} size={24} /> : <u />}{score !== null && <b>{score}</b>}</i><em>{p ? p.name : isBye(m) ? "Bye" : "TBD"}</em>
      </span>;
    })}
    {note && <small>{note}</small>}
  </>;
  return m.home && m.away ? <Link href={`/matches/${m.id}`} className={`tile ${m.state}`} title={`${name(m, "home")} v ${name(m, "away")}`}>{inside}</Link> : <div className="tile">{inside}</div>;
}

export default function CupBracket({ view }: { view: CupView }) {
  const { sides, final, champion, rounds } = bracketShape(view);
  const current = rounds.flat().find((m) => m.state !== "done" && m.home && m.away);
  const gold = (m?: MatchView) => !!champion && !!m && m.winnerId === (final.winnerId);
  const [a, b] = cupColours(view.cup.name);
  const half = (side: "left" | "right") => {
    const columns = sides[side].map((c) => (
      <section key={c.round} aria-label={c.semi ? `${c.list[0].label} and ${c.semi.label.toLowerCase()}` : c.list[0].label} className={c.semi ? "merged" : undefined}>
        {c.list.map((m) => <div key={m.id} className={`slot${gold(m) ? " gold" : ""}`}><Tie m={m} /></div>)}
        {c.semi && <div className={`semi${gold(c.list[0]) ? " up" : ""}${gold(c.list[1]) ? " down" : ""}${gold(c.semi) ? " gold" : ""}`}><Tie m={c.semi} /></div>}
      </section>));
    return <div className={`half ${side === "left" ? "west" : "east"}`}>{side === "left" ? columns : columns.reverse()}</div>;
  };
  return (
    <div className="arena" style={{ "--c1": a, "--c2": b } as CSSProperties}>
      {champion && final.id && view.cup.status === "finished" && <div className="confetti" aria-hidden>{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.13}s`, background: ["#ffd60a", "#ff5d47", "#5cc4ff", "#ff7ac0", "#b998ff", "#fff"][i % 6] }} />)}</div>}
      <h2>{view.days ? "Knockout" : "Bracket"}</h2>
      <p>{champion ? `${champion.name} won it` : current ? `${current.label} now. ${whenText(current)}` : "The road to the trophy"}</p>
      <Bracket>
        {sides.left.length > 0 && half("left")}
        <section className="centre" aria-label="Final">
          <div><h3>Final</h3><Tie m={final} /></div>
          <Trophy size={64} tone={champion ? "gold" : "silver"} />
          <div>{champion ? <><Crest name={champion.name} look={champion.look} size={30} /><b>{champion.name}</b><small className="champ">Champion</small></> : <small>Who will lift it?</small>}</div>
        </section>
        {sides.right.length > 0 && half("right")}
      </Bracket>
    </div>
  );
}
