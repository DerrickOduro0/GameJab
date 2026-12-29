import Link from "next/link";
import { formatDay } from "@/lib/format";
import type { Cup } from "@/lib/db/schema";
import { isOverdue, STATUS } from "@/lib/status";

// One line in a list of cups.
export default function CupCard({ cup, players, champion, href, note }: { cup: Cup; players: number; champion?: string | null; href: string; note?: string }) {
  return (
    <li><Link href={href}>
      <span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>
      <div><h3>{cup.name}{cup.sample && " (sample)"}</h3><p>{note ?? (champion ? `Won by ${champion}` : cup.status === "live" ? "Being played now" : isOverdue(cup) ? "New date coming soon" : cup.startsAt ? `Starts ${formatDay(cup.startsAt)}` : "Date to be set")}{!note && cup.prize && `. Prize: ${cup.prize}`}</p></div>
      <p className="count"><b>{players}/{cup.capacity}</b> players</p>
    </Link></li>
  );
}
