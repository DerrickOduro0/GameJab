import Link from "next/link";
import { headToHead } from "@/lib/record";

// Everything these two have played against each other. Scores are written from the first one's side.
export default async function HeadToHead({ a, b, names, now }: { a: number; b: number; names: [string, string]; now?: number }) {
  const r = await headToHead(a, b), n = r.won + r.drawn + r.lost;
  if (!n) return now ? <p className="first-meet">First time they meet</p> : null;
  return (
    <div className="card h2h"><h2>{names[0]} v {names[1]}</h2>
      <dl><div><dd>{r.won}</dd><dt>{names[0]}</dt></div><div><dd>{r.drawn}</dd><dt>{r.drawn === 1 ? "draw" : "draws"}</dt></div><div><dd>{r.lost}</dd><dt>{names[1]}</dt></div></dl>
      <div className="h2h-bar" aria-hidden>{r.won > 0 && <i style={{ flex: r.won }} />}{r.drawn > 0 && <i className="d" style={{ flex: r.drawn }} />}{r.lost > 0 && <i className="l" style={{ flex: r.lost }} />}</div>
      <ul>{r.recent.map((m) => <li key={m.id}><Link href={`/matches/${m.id}`} aria-current={m.id === now ? "true" : undefined}><small>{m.where}</small><b className={m.how.toLowerCase()}>{m.score}</b></Link></li>)}</ul>
    </div>
  );
}
