import type { ReactNode } from "react";
import { STICKERS, type StickerKey } from "@/lib/stickers";

// GameJab's own stickers: a football with a face, and a few words. All drawn here.
const INK = "#17101f", P = { stroke: INK, strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
const Ball = ({ children, tint = "#fff", y = 0 }: { children: ReactNode; tint?: string; y?: number }) => <g transform={`translate(0 ${y})`}>
  <circle cx="60" cy="62" r="49" fill="#fff" /><circle cx="60" cy="62" r="43" fill={tint} stroke={INK} strokeWidth="5" />
  <g fill="#7a5cff" stroke={INK} strokeWidth="4" strokeLinejoin="round"><path d="M50 21l10 8 10-8a42 42 0 0 0-20 0z" /><path d="M20 49l9 9-4 13-7 2a42 42 0 0 1 2-24zM100 49l-9 9 4 13 7 2a42 42 0 0 0-2-24zM38 98l7-8h30l7 8a43 43 0 0 1-44 0z" /></g>{children}</g>;
const eyes = <g fill={INK}><circle cx="45" cy="56" r="5.500" /><circle cx="75" cy="56" r="5.500" /></g>;
const Words = ({ text, size, fill, y = 74, tilt = -7 }: { text: string; size: number; fill: string; y?: number; tilt?: number }) => <text x="60" y={y} textAnchor="middle" transform={`rotate(${tilt} 60 60)`} style={{ font: `900 ${size}px "Archivo Variable", system-ui, sans-serif`, fontStretch: "112%" }} fill={fill} stroke="#fff" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">{text}</text>;
const burst = "M60 4l11 16 18-9 2 20 20 1-8 18 16 12-16 12 8 18-20 1-2 20-18-9-11 16-11-16-18 9-2-20-20-1 8-18L1 62l16-12-8-18 20-1 2-20 18 9z";
const tears = <g fill="#4fb8ff" stroke={INK} strokeWidth="3"><path d="M40 64c-5 8-7 12-7 16a7 7 0 0 0 14 0c0-4-2-8-7-16zM80 64c-5 8-7 12-7 16a7 7 0 0 0 14 0c0-4-2-8-7-16z" /></g>;

const ART: Record<StickerKey, ReactNode> = {
  goal: <><path d={burst} fill="#ffd60a" stroke="#fff" strokeWidth="5" /><Words text="GOAL!" size={28} fill={INK} /></>,
  gg: <><rect x="8" y="22" width="104" height="76" rx="22" fill="#7a5cff" stroke="#fff" strokeWidth="6" transform="rotate(-6 60 60)" /><text x="60" y="82" textAnchor="middle" transform="rotate(-6 60 60)" style={{ font: '900 58px "Archivo Variable", system-ui, sans-serif' }} fill="#ffd60a" stroke={INK} strokeWidth="8" strokeLinejoin="round" paintOrder="stroke">GG</text></>,
  king: <Ball y={6}><path d="M30 34l-6-30 18 13L60-1l18 18L96 4l-6 30z" fill="#ffc531" stroke={INK} strokeWidth="5" strokeLinejoin="round" />{eyes}<path d="M44 71c8 11 24 11 32 0" {...P} /></Ball>,
  laugh: <Ball tint="#fff3b8"><path d="M36 57l9-7 9 7M66 57l9-7 9 7" {...P} /><path d="M38 67h44c0 15-10 22-22 22s-22-7-22-22z" fill="#d9262e" stroke={INK} strokeWidth="5" strokeLinejoin="round" /><path d="M42 69h36v6H42z" fill="#fff" /></Ball>,
  cool: <Ball><path d="M29 48h62l-3 13c-2 7-20 8-23 0l-2-6h-6l-2 6c-3 8-21 7-23 0z" fill={INK} /><path d="M37 52l8 0M72 52l8 0" stroke="#8fdcff" strokeWidth="4" strokeLinecap="round" /><path d="M46 76c8 7 20 6 28-3" {...P} /></Ball>,
  shock: <Ball tint="#dff3ff"><g fill="#fff" stroke={INK} strokeWidth="4"><circle cx="44" cy="54" r="11" /><circle cx="76" cy="54" r="11" /></g><g fill={INK}><circle cx="44" cy="54" r="4" /><circle cx="76" cy="54" r="4" /></g><ellipse cx="60" cy="80" rx="8" ry="11" fill={INK} /></Ball>,
  cry: <Ball><path d="M36 50l14 6M84 50l-14 6" {...P} />{tears}<path d="M47 86c7-9 19-9 26 0" {...P} /></Ball>,
  angry: <Ball tint="#ff8a80"><path d="M34 45l18 9M86 45l-18 9" {...P} /><g fill={INK}><circle cx="46" cy="61" r="5.500" /><circle cx="74" cy="61" r="5.500" /></g><path d="M44 84h32M51 79v10M60 79v10M69 79v10" {...P} strokeWidth={4} /></Ball>,
  love: <Ball><g fill="#ff3d6e" stroke={INK} strokeWidth="4" strokeLinejoin="round"><path d="M44 68C24 54 34 40 44 49c10-9 20 5 0 19zM76 68C56 54 66 40 76 49c10-9 20 5 0 19z" /></g><path d="M47 77c7 8 19 8 26 0" {...P} /></Ball>,
  sleep: <><Ball y={5}><path d="M36 57h16M68 57h16" {...P} /><ellipse cx="60" cy="78" rx="7" ry="6" fill={INK} /></Ball><g fill="#8fdcff" stroke={INK} strokeWidth="3.500" strokeLinejoin="round" paintOrder="stroke" style={{ font: '900 26px "Archivo Variable", sans-serif' }}><text x="86" y="26">Z</text><text x="104" y="14" fontSize="17">z</text></g></>,
  fire: <><path d="M62 2c4 20 32 28 40 58 7 30-14 56-42 56S12 92 18 62c3-14 12-20 14-32 8 4 12 10 13 18C56 38 62 22 62 2z" fill="#ff7a1a" stroke="#fff" strokeWidth="6" strokeLinejoin="round" /><path d="M61 46c4 13 23 20 23 39 0 15-10 25-24 25S36 100 36 86c0-10 6-14 9-22 5 3 7 6 8 10 5-7 8-15 8-28z" fill="#ffd60a" /><g fill={INK}><circle cx="51" cy="86" r="4.500" /><circle cx="69" cy="86" r="4.500" /></g><path d="M52 96c5 5 11 5 16 0" {...P} strokeWidth={4} /></>,
  red: <><g transform="rotate(12 60 60)"><rect x="30" y="8" width="60" height="88" rx="9" fill="#e5232f" stroke="#fff" strokeWidth="6" /><path d="M40 20l20 0" stroke="#ff9b95" strokeWidth="6" strokeLinecap="round" /></g><Words text="OFF!" size={34} fill={INK} y={94} /></>,
  rematch: <><path d="M60 14a44 44 0 1 1-42 31l-12-3 22-20 9 28-10-2a33 33 0 1 0 33-23z" fill="#35d0c8" stroke="#fff" strokeWidth="5" strokeLinejoin="round" /><Words text="REMATCH?" size={17} fill={INK} y={68} /></>,
  save: <><path d="M32 108V72L16 52c-5-8 5-15 11-8l9 9V22c0-9 13-9 13 0v-8c0-9 14-9 14 0v8c0-8 13-8 13 0v8c0-7 12-7 12 1v42c0 12-6 19-10 25v10z" fill="#ffd60a" stroke="#fff" strokeWidth="11" strokeLinejoin="round" /><path d="M32 108V72L16 52c-5-8 5-15 11-8l9 9V22c0-9 13-9 13 0v-8c0-9 14-9 14 0v8c0-8 13-8 13 0v8c0-7 12-7 12 1v42c0 12-6 19-10 25v10z" fill="#ffd60a" stroke={INK} strokeWidth="5" strokeLinejoin="round" /><path d="M49 24v26M63 20v30M76 26v24M33 92h46" {...P} /><Words text="SAVED" size={26} fill="#7a5cff" y={86} /></>,
  luck: <><g fill="#38c172" stroke="#fff" strokeWidth="6" strokeLinejoin="round"><path d="M60 58C30 62 18 40 32 30c8-6 16-2 18 4-2-20 22-22 24-6 0 4-2 8-4 10 8-4 20 2 18 14-3 14-16 12-28 6zM60 58c18 8 16 30 2 32-10 1-16-6-12-14-8 8-24 4-22-8 2-10 16-14 32-10z" /></g><path d="M62 62c8 18 14 32 30 44" {...P} stroke="#1c7a45" /><Words text="LUCKY" size={27} fill={INK} y={108} tilt={-4} /></>,
  flag: <><path d="M26 114V10" stroke="#fff" strokeWidth="13" strokeLinecap="round" /><path d="M26 114V10" stroke={INK} strokeWidth="7" strokeLinecap="round" /><path d="M29 14c22-9 38 11 64 1l14-3-12 27 12 25c-28 11-46-9-78 2z" fill="#ffd60a" stroke="#fff" strokeWidth="9" strokeLinejoin="round" /><path d="M29 14c22-9 38 11 64 1l14-3-12 27 12 25c-28 11-46-9-78 2z" fill="#ffd60a" stroke={INK} strokeWidth="5" strokeLinejoin="round" /><text x="63" y="50" textAnchor="middle" style={{ font: '900 23px "Archivo Variable", sans-serif' }} fill={INK}>MINE</text></>,
};

export default function Sticker({ name, size = 104 }: { name: StickerKey; size?: number }) {
  return <svg className="sticker" width={size} height={size} viewBox="-3 -5 126 126" role="img" aria-label={`Sticker: ${STICKERS[name]}`}>{ART[name]}</svg>;
}
