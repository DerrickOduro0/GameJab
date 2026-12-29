import Link from "next/link";
import type { Topic } from "@/lib/forms";
import type { Look } from "@/lib/look";
import { Avatar } from "./Avatar";

export function Trophy({ size = 40, tone = "gold" }: { size?: number; tone?: "gold" | "silver" | "bronze" }) {
  const [light, dark] = { gold: ["#ffd666", "#d99512"], silver: ["#e4e8f0", "#98a2b5"], bronze: ["#f0a672", "#a8592a"] }[tone];
  return (
    <svg className="trophy" width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path d="M12 9H5c0 9 4 14 10 15M36 9h7c0 9-4 14-10 15" fill="none" stroke={dark} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M11 5h26c0 15-4 24-13 26C15 29 11 20 11 5z" fill={light} /><path d="M24 5h13c0 15-4 24-13 26z" fill={dark} opacity=".55" />
      <path d="M21.500 30h5v6h-5z" fill={dark} /><path d="M15 36h18l2 7H13z" fill={light} /><path d="M24 36h9l2 7H24z" fill={dark} opacity=".55" />
    </svg>
  );
}

const TOPIC_ICONS: Record<Topic, string> = {
  chat: "M3 4h18v12h-9l-5 5v-5H3z", tactics: "M4 4l5 5M9 4L4 9M15 15l5 5M20 15l-5 5M6 20c0-8 12-4 12-12M15 8l3-3 3 3", squad: "M7 3l5 3 5-3 4 4-3 4v10H6V11L3 7z",
  goals: "M3 19V6h18v13M3 11h18M8 6v13M13 6v13M18 6v13", match: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v4l3 2",
};
export function TopicIcon({ topic }: { topic: Topic }) {
  return <svg className="ticon" viewBox="0 0 24 24" aria-hidden><path d={TOPIC_ICONS[topic]} /></svg>;
}

export function Role({ role }: { role: string | null }) {
  return role && role !== "player" ? <b className={`role ${role}`}>{role === "organiser" ? "Organiser" : role === "co_organiser" ? "Co-organiser" : "Moderator"}</b> : null;
}
export function Author({ name, role, look }: { name: string | null; role: string | null; look?: Look | null }) {
  if (!name) return <span>Deleted player</span>;
  return <Link className="author" href={`/players/${name}`}><Avatar name={name} look={look} size={26} />{name}<Role role={role} /></Link>;
}

const UNITS = [["y", 31_536_000], ["mo", 2_592_000], ["d", 86_400], ["h", 3600], ["min", 60]] as const;
export function Ago({ date }: { date: Date }) {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  const unit = UNITS.find(([, size]) => seconds >= size);
  return <time dateTime={date.toISOString()}>{unit ? `${Math.floor(seconds / unit[1])} ${unit[0]} ago` : "just now"}</time>;
}
