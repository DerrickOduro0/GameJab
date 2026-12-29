import Link from "next/link";
import { straight, type Format } from "@/lib/league";
import type { TableView } from "@/lib/queries";
import FlagMark from "./Flag";
import { Crest } from "./Crest";

// One league or group table. The coloured edge marks who goes through.
export default function Standings({ table, format, me, title }: { title?: string; table: TableView; format: Format; me?: string }) {
  const through = format.kind === "swiss" || format.kind === "groups_knockout" ? format.through : 0;
  const skip = format.kind === "swiss" ? straight(through) : 0;
  const zone = (i: number, out: boolean) => (out || i >= through ? undefined : skip && i >= skip ? "maybe" : "through");
  return (
    <div className="standings">
      <table className="table">
        <thead><tr>{title ? <th colSpan={2} className="gname">{title}</th> : <><th>#</th><th>Player</th></>}<th><abbr title="Played">P</abbr></th><th><abbr title="Won">W</abbr></th><th><abbr title="Drawn">D</abbr></th><th><abbr title="Lost">L</abbr></th><th className="opt">Goals</th><th><abbr title="Goal difference">GD</abbr></th><th><abbr title="Points">Pts</abbr></th></tr></thead>
        <tbody>{table.rows.map((r, i) => (
          <tr key={r.id} className={[zone(i, r.out), r.player.username && r.player.username === me ? "mine" : ""].filter(Boolean).join(" ") || undefined}>
            <td>{i + 1}</td>
            <th scope="row"><span className="team"><Crest name={r.player.name} look={r.player.look} size={17} />{r.player.username ? <Link href={`/players/${r.player.username}`}>{r.player.name}</Link> : r.player.name}<FlagMark username={r.player.username} />{r.out && <small>out</small>}</span></th>
            <td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td className="opt">{r.scored}–{r.conceded}</td><td>{r.scored - r.conceded > 0 ? "+" : ""}{r.scored - r.conceded}</td><td><b>{r.points}</b></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function Key({ format }: { format: Format }) {
  if (format.kind !== "swiss" && format.kind !== "groups_knockout") return null;
  const skip = format.kind === "swiss" ? straight(format.through) : 0;
  return <p className="key"><span className="through">{skip ? "Straight through" : "Goes through"}</span>{skip > 0 && <span className="maybe">Play-off</span>}</p>;
}
