import Link from "next/link";
import { roundName } from "@/lib/cup";
import { formatDay, formatTime } from "@/lib/format";
import type { ScoreCard } from "@/lib/queries";
import { whenText } from "./Match";
import { Crest } from "./Crest";

export default function Strip({ cards }: { cards: ScoreCard[] }) {
  if (!cards.length) return null;
  return (
    <section className="strip" aria-label="Scores"><ul>{cards.map(({ match: m, cup, rounds }) => (
      <li key={m.id}><Link href={`/matches/${m.id}`} className={m.state}>
        <p><b>{m.state === "live" ? "Live" : m.state === "done" ? (m.homePens !== null ? "Penalties" : "Full time") : m.playAt ? `${formatDay(m.playAt)}, ${formatTime(m.playAt).slice(0, 5)}` : whenText(m)}</b></p>
        {(["home", "away"] as const).map((side) => {
          const p = m[side]!;
          return <div key={side} className={m.winnerId ? (m.winnerId === p.id ? "won" : "lost") : undefined}><Crest name={p.name} look={p.look} size={20} /><span>{p.name}</span><b>{side === "home" ? m.homeScore : m.awayScore}</b></div>;
        })}
        <small>{roundName(m.round, rounds)}, {cup}</small>
      </Link></li>
    ))}</ul></section>
  );
}
