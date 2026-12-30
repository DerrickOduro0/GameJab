import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { FILLS, OUTLINES, SYMBOLS } from "@/components/Crest";
import { cupColours } from "@/components/Bits";
import { note } from "@/components/Match";
import { isBye } from "./cup";
import { COLOURS, lookOf } from "./look";
import type { CupView, MatchView, Player, TableView } from "./queries";
import { bracketShape, groupColour } from "./shape";

const W = 1080, INK = "#14101e", GOLD = "#f2c14e";
const uri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

function Badge({ p, size }: { p: Player | null; size: number }) {
  if (!p) return <div style={{ display: "flex", width: size, height: size, borderRadius: size, background: "#ffffff2e" }} />;
  const l = lookOf(p.name, p.look), edge = OUTLINES[l.shape];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="176" viewBox="0 0 40 44"><clipPath id="c"><path d="${edge}"/></clipPath><g clip-path="url(#c)"><path d="M0 0h40v44H0z" fill="${COLOURS[l.a]}"/>${l.pattern ? `<path d="${FILLS[l.pattern]}" fill="${COLOURS[l.b]}"/>` : ""}</g><path d="${edge}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.6"/>${l.symbol ? `<path d="${SYMBOLS[l.symbol]}" fill="none" stroke="#16101f" stroke-width="2.6" stroke-linejoin="round"/><path d="${SYMBOLS[l.symbol]}" fill="#fff" fill-rule="evenodd"/>` : `<circle cx="20" cy="21.500" r="9.500" fill="#16101f"/>`}</svg>`;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size * 1.1 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={uri(svg)} width={size} height={size * 1.1} alt="" />
      {l.symbol === 0 && <div style={{ position: "absolute", left: 0, top: size * 0.27, width: size, height: size * 0.54, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.42, fontWeight: 700, lineHeight: 1, color: "#fff" }}>{[...p.name][0]?.toUpperCase()}</div>}
    </div>
  );
}

const trophy = (won: boolean) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 48 48"><path d="M12 9H5c0 9 4 14 10 15M36 9h7c0 9-4 14-10 15" fill="none" stroke="${won ? "#d99512" : "#98a2b5"}" stroke-width="3.400" stroke-linecap="round"/><path d="M11 5h26c0 15-4 24-13 26C15 29 11 20 11 5zM15 36h18l2 7H13z" fill="${won ? "#ffd666" : "#e4e8f0"}"/><path d="M24 5h13c0 15-4 24-13 26zM24 36h9l2 7H24zM21.500 30h5v6h-5z" fill="${won ? "#d99512" : "#98a2b5"}" opacity=".6"/></svg>`);
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// Our own backdrop: floodlight beams, a pitch corner and the cup's two colours.
const backdrop = (h: number, [a, b]: string[]) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b1038"/><stop offset=".55" stop-color="#2b1457"/><stop offset="1" stop-color="#130b28"/></linearGradient><radialGradient id="a" cx="0" cy="0" r="1"><stop stop-color="${a}" stop-opacity=".8"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient><radialGradient id="b" cx="1" cy="1" r="1"><stop stop-color="${b}" stop-opacity=".9"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs>
<path d="M0 0h${W}v${h}H0z" fill="url(#g)"/><path d="M0 0h820v700H0z" fill="url(#a)"/><path d="M200 ${h - 760}h880v760H200z" fill="url(#b)"/>
<g fill="#fff" opacity=".05"><path d="M700 0h110L330 ${h}H190zM900 0h70L560 ${h}h-90z"/></g>
<g fill="none" stroke="#fff" opacity=".1" stroke-width="5"><path d="M${W} 130H880v300h200M${W} 205h-90v150h90"/><circle cx="0" cy="${h - 90}" r="170"/><circle cx="0" cy="${h - 90}" r="6"/></g>
<path d="M0 0h210L120 26H0zM${W} ${h}H870l90-26h120z" fill="#ffd60a"/></svg>`);

async function poster(view: CupView, title: string, sub: string, h: number, body: ReactNode, host: string) {
  const [semi, bold] = await Promise.all([600, 700].map((w) => readFile(join(process.cwd(), `assets/barlow-${w}.ttf`))));
  return new ImageResponse(
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width: W, height: h, color: "#fff", fontFamily: "Barlow", fontWeight: 600 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={backdrop(h, cupColours(view.cup.name))} width={W} height={h} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", height: 250, paddingTop: 44 }}>
        <div style={{ display: "flex", fontSize: 38 }}>{cut(view.cup.name, 44)}</div>
        <div style={{ display: "flex", fontSize: title.length > 16 ? 92 : 124, lineHeight: 1, fontWeight: 700, color: GOLD }}>{title.toUpperCase()}</div>
        {sub && <div style={{ display: "flex", fontSize: 32, color: "#e3dcf3" }}>{sub}</div>}
      </div>
      {body}
      <div style={{ position: "absolute", left: 0, bottom: 34, width: W, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32 }}>
        <div style={{ display: "flex", width: 22, height: 22, borderRadius: 11, background: "#ff5d47" }} /><div style={{ display: "flex", width: 18, height: 18, borderRadius: 9, background: "#ffd60a", marginLeft: -7, marginRight: 12 }} />
        <div style={{ display: "flex", fontWeight: 700, marginRight: 18 }}>GameJab</div><div style={{ display: "flex", color: "#d8cfec" }}>{host}</div>
      </div>
    </div>,
    { width: W, height: h, fonts: [{ name: "Barlow", data: semi, weight: 600 }, { name: "Barlow", data: bold, weight: 700 }], headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } });
}

export function bracketPoster(view: CupView, host: string) {
  const { sides, final, champion } = bracketShape(view);
  const cols = sides.left.length, most = sides.left[0]?.list.length ?? 0;
  const mid = 210, gap = 26, edge = 34, w = cols ? Math.min(170, (W - edge * 2 - mid - gap * 2 * cols) / (cols * 2)) : 0;
  // Boxes shrink as the bracket grows. The picture gets taller only past 32 players.
  const box = Math.max(112, Math.min(214, (most > 4 ? 1000 : 960) / Math.max(1, most) - 26)), area = Math.max(960, most * (box + 14)), h = 250 + area + 140;
  const lit = "#ffd60a", dim = "#cfc3ee", gold = (m: MatchView) => !!champion && m.winnerId === final.winnerId;
  const line = (key: string, x: number, y: number, width: number, height: number, on: boolean) => <div key={key} style={{ position: "absolute", left: x, top: y, width: Math.max(3, width), height: Math.max(3, height), display: "flex", background: on ? lit : dim }} />;
  const tile = (m: MatchView, x: number, y: number, width: number, height: number) => (
    <div key={m.id} style={{ position: "absolute", left: x, top: y, width, height, display: "flex", flexDirection: "column", borderRadius: 14, background: "#0b0718", border: "2px solid #ffffff38" }}>
      {(["home", "away"] as const).map((s, i) => {
        const p = m[s], id = s === "home" ? m.homeId : m.awayId, score = s === "home" ? m.homeScore : m.awayScore, small = height < 130;
        return (
          <div key={s} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderTop: i ? "2px solid #ffffff24" : "none", opacity: m.winnerId && m.winnerId !== id ? 0.5 : 1 }}>
            <div style={{ display: "flex", alignItems: "center" }}><Badge p={p} size={small ? 26 : Math.min(54, height / 4)} />{score !== null && <div style={{ display: "flex", marginLeft: 10, fontSize: small ? 26 : 38, fontWeight: 700, lineHeight: 1 }}>{score}</div>}</div>
            <div style={{ display: "flex", fontSize: small ? 18 : 23, lineHeight: 1.15 }}>{p ? cut(p.name, Math.floor(width / (small ? 8.4 : 10.8))) : isBye(m) ? "Bye" : "TBD"}</div>
          </div>
        );
      })}
    </div>
  );
  const parts: ReactNode[] = [], tiles: ReactNode[] = [], middle = area / 2;
  for (const right of [false, true]) {
    const flip = (x: number, width: number) => (right ? W - x - width : x);
    (right ? sides.right : sides.left).forEach((c, i) => {
      const x = (W - mid) / 2 - (cols - i) * (w + gap), step = area / c.list.length;
      c.list.forEach((m, j) => {
        const y = step * (j + 0.5);
        tiles.push(tile(m, flip(x, w), y - box / 2, w, box));
        const key = `${right}${i}-${j}`;
        if (c.semi) parts.push(line(key, flip(x + w / 2, 3), Math.min(y, middle), 3, Math.abs(middle - y), gold(m)));
        else if (i < cols - 1) {
          const to = step * (Math.floor(j / 2) * 2 + 1), on = gold(m);
          parts.push(line(`${key}a`, flip(x + w, gap / 2), y, gap / 2, 3, on), line(`${key}b`, flip(x + w + gap / 2, 3), Math.min(y, to), 3, Math.abs(to - y) + 3, on), line(`${key}c`, flip(x + w + gap / 2, gap / 2), to, gap / 2, 3, on || !!champion && gold(c.list[j ^ 1])));
        }
      });
      if (c.semi) tiles.push(tile(c.semi, flip(x, w), middle - box / 2, w, box));
      if (i === cols - 1) parts.push(line(`${right}end`, flip(x + w, gap + 30), middle, gap + 30, 3, gold(c.semi ?? c.list[0])));
    });
  }
  const finalBox = 200;
  return poster(view, view.days ? "Knockout" : "Bracket", champion ? `Won by ${champion.name}` : view.cup.prize ? cut(`Playing for ${view.cup.prize}`, 60) : "The road to the trophy", h,
    <div style={{ position: "relative", display: "flex", width: W, height: area }}>{parts}{tiles}
      <div style={{ position: "absolute", left: (W - mid) / 2, top: middle - 90 - finalBox - 62, width: mid, display: "flex", justifyContent: "center", fontSize: 40, fontWeight: 700, color: GOLD }}>FINAL</div>
      {tile(final, (W - 180) / 2, middle - 100 - finalBox, 180, finalBox)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={trophy(!!champion)} width={170} height={170} alt="" style={{ position: "absolute", left: (W - 170) / 2, top: middle - 85 }} />
      <div style={{ position: "absolute", left: (W - 300) / 2, top: middle + 98, width: 300, display: "flex", flexDirection: "column", alignItems: "center" }}>{champion ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}><Badge p={champion} size={64} /><div style={{ display: "flex", fontSize: 38, fontWeight: 700, marginTop: 6 }}>{cut(champion.name, 16)}</div><div style={{ display: "flex", fontSize: 30, color: lit }}>Champion</div></div> : <div style={{ display: "flex", fontSize: 28 }}>Who will lift it?</div>}</div>
    </div>, host);
}

const cell = (text: ReactNode, width: number, bold = false) => <div style={{ display: "flex", width, justifyContent: "center", fontWeight: bold ? 700 : 600 }}>{text}</div>;
function TableCard({ t, i, wide }: { t: TableView; i: number; wide: boolean }) {
  const n = wide ? 84 : 58;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: wide ? 1000 : 488, marginBottom: 26, borderRadius: 18, overflow: "hidden", background: "#0b0718" }}>
      <div style={{ display: "flex", alignItems: "center", height: 50, paddingLeft: 20, paddingRight: 8, background: wide ? GOLD : groupColour(i), color: INK, fontSize: 28, fontWeight: 700 }}><div style={{ display: "flex", flex: 1 }}>{wide ? "PLAYER" : t.name.toUpperCase()}</div>{cell("P", n)}{wide && cell("W", n)}{wide && cell("D", n)}{wide && cell("L", n)}{cell("GD", n)}{cell("PTS", n)}</div>
      {t.rows.map((r, j) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", height: 56, paddingLeft: 14, paddingRight: 8, fontSize: 28, borderTop: j ? "1px solid #ffffff1f" : "none" }}>
          {wide && <div style={{ display: "flex", width: 44 }}>{j + 1}</div>}<Badge p={r.player} size={36} /><div style={{ display: "flex", flex: 1, marginLeft: 12 }}>{cut(r.player.name, wide ? 28 : 18)}</div>
          {cell(r.played, n)}{wide && cell(r.won, n)}{wide && cell(r.drawn, n)}{wide && cell(r.lost, n)}{cell(`${r.scored > r.conceded ? "+" : ""}${r.scored - r.conceded}`, n)}{cell(r.points, n, true)}
        </div>
      ))}
    </div>
  );
}
export function tablePoster(view: CupView, host: string) {
  const wide = view.tables.length === 1, rows = Array.from({ length: Math.ceil(view.tables.length / 2) }, (_, i) => view.tables.slice(i * 2, i * 2 + 2));
  const need = wide ? 76 + view.tables[0].rows.length * 57 : rows.reduce((n, r) => n + 76 + Math.max(...r.map((t) => t.rows.length)) * 57, 0);
  return poster(view, wide ? "Table" : "Groups", view.cup.prize ? cut(`Playing for ${view.cup.prize}`, 60) : "", Math.max(1080, 250 + need + 110),
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: wide ? "center" : "space-between", alignContent: "flex-start", paddingLeft: 40, paddingRight: 40, marginTop: 14 }}>{view.tables.map((t, i) => <TableCard key={t.name} t={t} i={i} wide={wide} />)}</div>, host);
}

export function fixturesPoster(view: CupView, name: string, list: MatchView[], colour: string | null, host: string) {
  const two = list.length > 10, width = two ? 490 : 900, high = two ? 66 : 78, lines = Math.ceil(list.length / (two ? 2 : 1)), step = high + (two ? 52 : 56);
  const done = list.every((m) => m.state === "done");
  const side = (m: MatchView, s: "home" | "away", tint: string) => {
    const p = m[s], id = s === "home" ? m.homeId : m.awayId, badge = <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: two ? 62 : 104, height: high, background: `${tint}` }}><Badge p={p} size={two ? 38 : 52} /></div>;
    const text = <div style={{ display: "flex", flex: 1, justifyContent: s === "home" ? "flex-end" : "flex-start", padding: "0 14px", fontSize: two ? 24 : 38, fontWeight: 700, color: INK, opacity: m.winnerId && m.winnerId !== id ? 0.5 : 1 }}>{cut(p?.name ?? "TBD", two ? 13 : 18)}</div>;
    return s === "home" ? <div style={{ display: "flex", flex: 1, alignItems: "center" }}>{badge}{text}</div> : <div style={{ display: "flex", flex: 1, alignItems: "center" }}>{text}{badge}</div>;
  };
  return poster(view, done && list.length ? "Results" : "Fixtures", name, Math.max(1080, 250 + lines * step + 130),
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: two ? "space-between" : "center", alignContent: "flex-start", paddingLeft: 40, paddingRight: 40, marginTop: 10 }}>{list.map((m) => {
      const tint = colour ?? (view.tables.length > 1 && m.stage === "table" ? groupColour(m.grp ?? 0) : GOLD), text = note(m);
      return (
        <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", width, height: step }}>
          <div style={{ display: "flex", alignItems: "center", height: 32, paddingLeft: 26, paddingRight: 26, borderTopLeftRadius: 12, borderTopRightRadius: 12, background: text === "Full time" ? "transparent" : tint, color: INK, fontSize: 24, fontWeight: 700 }}>{text === "Full time" ? "" : text}</div>
          <div style={{ display: "flex", alignItems: "center", width, height: high, background: "#f6f3fb", borderRadius: 10, overflow: "hidden" }}>
            {side(m, "home", tint)}<div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: two ? 74 : 118, height: high, background: "#2b1457", fontSize: two ? 30 : 44, fontWeight: 700, color: "#fff", transform: "skewX(-8deg)" }}>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "VS"}</div>{side(m, "away", tint)}
          </div>
        </div>
      );
    })}</div>, host);
}

// One result, tall enough for a phone status.
export function resultPoster(view: CupView, m: MatchView, host: string) {
  const plain = view.cup.format.kind === "flag" || view.cup.format.kind === "friendly", final = view.champion !== null && m.stage === "ko" && m.round === view.rounds - 1 && m.winnerId === view.cup.championId;
  const winner = m.winnerId === m.homeId ? m.home : m.winnerId === m.awayId ? m.away : null;
  const side = (s: "home" | "away") => {
    const p = m[s]!, won = winner?.id === p.id;
    return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 380, opacity: winner && !won ? 0.55 : 1 }}><Badge p={p} size={230} /><div style={{ display: "flex", marginTop: 26, fontSize: p.name.length > 13 ? 42 : 56, fontWeight: 700, color: won ? "#ffd60a" : "#fff" }}>{cut(p.name, 18)}</div></div>;
  };
  const line = m.homePens !== null ? `${m.homePens}–${m.awayPens} on penalties` : m.stage === "flag" ? (winner ? `${winner.name} ${winner.id === m.homeId ? "keeps" : "takes"} the flag` : `${m.home!.name} keeps the flag`) : "Full time";
  return poster(view, final ? "Champion" : winner ? "Winner" : "Draw", winner ? cut(winner.name, 30) : "", 1350,
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: W, height: 960 }}>
      {final && <img src={trophy(true)} width={210} height={210} alt="" />}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W, marginTop: final ? 30 : 130 }}>{side("home")}<div style={{ display: "flex", justifyContent: "center", width: 260, fontSize: m.homeScore! + m.awayScore! > 18 ? 110 : 150, fontWeight: 700, lineHeight: 1 }}>{`${m.homeScore}–${m.awayScore}`}</div>{side("away")}</div>
      <div style={{ display: "flex", marginTop: 60, fontSize: 40, color: "#e3dcf3" }}>{line}</div>
      {!plain && <div style={{ display: "flex", marginTop: 26, padding: "10px 34px", borderRadius: 30, background: GOLD, color: INK, fontSize: 34, fontWeight: 700 }}>{m.label}</div>}
    </div>, host);
}
