import Link from "next/link";
import type { Ranked } from "@/lib/ranking";
import FlagMark from "./Flag";
import { Trophy } from "./Bits";
import { Avatar } from "./Avatar";
import { Crest } from "./Crest";

const Name = ({ s }: { s: Ranked }) => (s.username ? <><Link href={`/players/${s.username}`}>{s.name}</Link><FlagMark username={s.username} /></> : <>{s.name}</>);
const TONES = ["gold", "silver", "bronze"] as const;
export const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

export function Podium({ rows }: { rows: Ranked[] }) {
  return (
    <ol className="podium">{rows.slice(0, 3).map((s, i) => (
      <li key={s.key} className={TONES[i]}><Avatar name={s.username ?? s.name} look={s.look} size={i ? 52 : 68} /><h3><Name s={s} /></h3><p>{points(s.points)}</p><div><b>{i + 1}</b></div></li>
    ))}</ol>
  );
}

export function TopPlayers({ rows }: { rows: Ranked[] }) {
  return <ol className="top5">{rows.slice(0, 5).map((s, i) => <li key={s.key}><b>{i + 1}</b><Crest name={s.name} look={s.look} size={20} /><span><Name s={s} /></span><small>{points(s.points)}</small>{s.titles > 0 && <Trophy size={18} />}</li>)}</ol>;
}

// One row a player, with where their points came from.
export default function Table({ rows, me }: { rows: Ranked[]; me?: number }) {
  const cell = (p: Ranked["cup"]) => <td className={p.played ? undefined : "nil"} title={p.played ? `${p.won} won of ${p.played}` : undefined}>{p.played || p.points ? p.points : "–"}</td>;
  return (
    <table className="table ranks">
      <thead><tr><th>#</th><th>Player</th><th>Cups</th><th>Flag</th><th>Friendly</th><th>Points</th></tr></thead>
      <tbody>{rows.map((s, i) => (
        <tr key={s.key} className={me && s.userId === me ? "mine" : undefined}><td>{i + 1}</td>
          <th scope="row"><span className="team"><Crest name={s.name} look={s.look} size={26} /><span><span className="nameline"><Name s={s} />{s.titles > 0 && <span className="cupsn" title={`${s.titles} won`}><Trophy size={15} />{s.titles > 1 && s.titles}</span>}</span><small>Won {s.won} of {s.played}</small></span></span></th>
          {cell(s.cup)}{cell(s.flag)}{cell(s.friendly)}<td><b>{s.points}</b></td></tr>
      ))}</tbody>
    </table>
  );
}
