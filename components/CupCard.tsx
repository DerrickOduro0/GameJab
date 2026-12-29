import Link from "next/link";
import { formatDay } from "@/lib/format";
import type { Cup } from "@/lib/db/schema";
import { isOverdue, STATUS } from "@/lib/status";
import { KIND } from "@/lib/league";
import { CupArt } from "./Bits";

export default function CupCard({ cup, players, champion, href, note }: { cup: Cup; players: number; champion?: string | null; href: string; note?: string }) {
  return (
    <li className="cupcard"><Link href={href}>
      <div className="cover"><CupArt name={cup.name} done={cup.status === "finished"} /><span className={`status ${cup.status}`}>{STATUS[cup.status]}</span></div>
      <h3>{cup.name}</h3>
      <p>{note ?? (champion ? `Won by ${champion}` : cup.status === "live" ? "Being played now" : isOverdue(cup) ? "New date coming soon" : cup.startsAt ? `Starts ${formatDay(cup.startsAt)}` : "Date to be set")}{cup.sample && " (sample)"}</p>
      <div className="fill" role="img" aria-label={`${players} of ${cup.capacity} players`}><i style={{ width: `${Math.min(100, (players / cup.capacity) * 100)}%` }} /></div><small>{players} of {cup.capacity} players{cup.format.kind !== "knockout" && `, ${KIND[cup.format.kind]}`}</small>
    </Link></li>
  );
}
