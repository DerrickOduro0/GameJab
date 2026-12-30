import Link from "next/link";
import { formatDay } from "@/lib/format";
import type { Cup } from "@/lib/db/schema";
import { isOverdue, STATUS } from "@/lib/status";
import { KIND } from "@/lib/league";
import { CupArt } from "./Bits";

export default function CupCard({ cup, players, champion, href, note, mine }: { cup: Cup; players: number; champion?: string | null; href: string; note?: string; mine?: string }) {
  return (
    <li className="cupcard"><Link href={href}>
      <div className="cover"><CupArt name={cup.name} done={cup.status === "finished"} tile /></div>
      <div className="cupinfo"><h3>{cup.name}</h3>
        <p><span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>{note ?? (champion ? `Won by ${champion}` : cup.status === "live" || cup.status === "finished" ? null : isOverdue(cup) ? "New date coming soon" : cup.startsAt ? `Starts ${formatDay(cup.startsAt)}` : "Date to be set")}{cup.sample && " (sample)"}</p>
        <div className="fill" role="img" aria-label={`${players} of ${cup.capacity} players`}><i style={{ width: `${Math.min(100, (players / cup.capacity) * 100)}%` }} /></div><small>{(mine === "approved" || mine === "pending") && <b className="inside">{mine === "approved" ? "You're in. " : "Waiting for a yes. "}</b>}{players} of {cup.capacity} players{cup.format.kind !== "knockout" && `, ${KIND[cup.format.kind]}`}</small></div>
    </Link></li>
  );
}
