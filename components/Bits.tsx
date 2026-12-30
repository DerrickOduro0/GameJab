import type { Cup } from "@/lib/db/schema";
import { picUrl } from "@/lib/pictures";
import Link from "next/link";
import type { Topic } from "@/lib/forms";
import { hash, type Look } from "@/lib/look";
import FlagMark from "./Flag";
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

const ART = [["#2342ff", "#0a1470"], ["#f2b800", "#8a5a00"], ["#1a9bff", "#0b3fa8"], ["#4a5168", "#0b0d13"], ["#5b7cff", "#101c70"]];
export const cupColours = (name: string) => ART[hash(name) % ART.length];
// A cup's own picture, or the drawn trophy when it has none.
export const CupFace = ({ cup, tile }: { cup: Pick<Cup, "name" | "status" | "pictureId" | "pictureFocus">; tile?: boolean }) => (cup.pictureId ? <img className="art photo" src={picUrl(cup.pictureId, tile)} alt="" style={{ objectPosition: cup.pictureFocus }} /> : <CupArt name={cup.name} done={cup.status === "finished"} tile={tile} />);
export function CupArt({ name, done, tile = false }: { name: string; done?: boolean; tile?: boolean }) {
  const n = hash(name);
  const [a, b] = ART[n % ART.length];
  const id = `art${n}`;
  return (
    <svg className="art" viewBox={tile ? "218 10 142 130" : "0 0 400 150"} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      <path d="M0 0h400v150H0z" fill={`url(#${id})`} />
      <g fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="3"><circle cx={60 + (n % 90)} cy="75" r="52" /><path d={`M${60 + (n % 90)} -5v160M400 28h-76v94h76M400 52h-34v46h34`} /></g>
      <g fill="#fff" opacity=".1">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${i * 120 - 40} 150l70-150h52l-70 150z`} />)}</g>
      <g transform="translate(232 18) scale(2.4)"><ellipse cx="24" cy="45" rx="19" ry="3" fill="#000" opacity=".25" /><path d="M12 9H5c0 9 4 14 10 15M36 9h7c0 9-4 14-10 15" fill="none" stroke={done ? "#d99512" : "#fff"} strokeWidth="3.4" strokeLinecap="round" /><path d="M11 5h26c0 15-4 24-13 26C15 29 11 20 11 5zM21.500 30h5v6h-5zM15 36h18l2 7H13z" fill={done ? "#ffd666" : "#fff"} /><path d="M24 5h13c0 15-4 24-13 26zM24 36h9l2 7H24z" fill="#000" opacity=".14" /></g>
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
  return <Link className="author" href={`/players/${name}`}><Avatar name={name} look={look} size={26} />{name}<FlagMark username={name} /><Role role={role} /></Link>;
}

const UNITS = [["y", 31_536_000], ["mo", 2_592_000], ["d", 86_400], ["h", 3600], ["min", 60]] as const;
export function Ago({ date }: { date: Date }) {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  const unit = UNITS.find(([, size]) => seconds >= size);
  return <time dateTime={date.toISOString()}>{unit ? `${Math.floor(seconds / unit[1])} ${unit[0]} ago` : "just now"}</time>;
}
