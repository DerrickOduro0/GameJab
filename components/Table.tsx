import Link from "next/link";
import type { Standing } from "@/lib/queries";
import FlagMark from "./Flag";
import { Trophy } from "./Bits";
import { Avatar } from "./Avatar";
import { Crest } from "./Crest";

const Name = ({ s }: { s: Standing }) => (s.username ? <><Link href={`/players/${s.username}`}>{s.name}</Link><FlagMark username={s.username} /></> : <>{s.name}</>);
const TONES = ["gold", "silver", "bronze"] as const;

export function Podium({ rows }: { rows: Standing[] }) {
  return (
    <ol className="podium">{rows.slice(0, 3).map((s, i) => (
      <li key={s.name + i} className={TONES[i]}><Avatar name={s.name} look={s.look} size={i ? 64 : 84} /><h3><Name s={s} /></h3><p>{s.titles ? `${s.titles} ${s.titles === 1 ? "title" : "titles"}, ` : ""}{s.won} {s.won === 1 ? "win" : "wins"}</p><div><Trophy size={i ? 30 : 38} tone={TONES[i]} /><b>{i + 1}</b></div></li>
    ))}</ol>
  );
}

export function TopPlayers({ rows }: { rows: Standing[] }) {
  return <ol className="top5">{rows.slice(0, 5).map((s, i) => <li key={s.name + i}><b>{i + 1}</b><Crest name={s.name} look={s.look} size={24} /><span><Name s={s} /></span><small>{s.won} {s.won === 1 ? "win" : "wins"}</small>{s.titles > 0 && <Trophy size={18} />}</li>)}</ol>;
}

export default function Table({ rows }: { rows: Standing[] }) {
  return (
    <table className="table">
      <thead><tr><th>#</th><th>Player</th><th>Titles</th><th className="opt">Cups</th><th>Played</th><th>Won</th><th className="opt">Lost</th><th className="opt">Goals</th></tr></thead>
      <tbody>{rows.map((s, i) => (
        <tr key={s.name + i}><td>{i + 1}</td><th scope="row"><span className="team"><Crest name={s.name} look={s.look} size={22} /><Name s={s} /></span></th><td>{s.titles || "–"}</td><td className="opt">{s.cups}</td><td>{s.played}</td><td>{s.won}</td><td className="opt">{s.lost}</td><td className="opt">{s.scored}–{s.conceded}</td></tr>
      ))}</tbody>
    </table>
  );
}
