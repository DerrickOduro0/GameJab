import { COLOURS, HAIR_COLOURS, hash, lookOf, SKINS, type Look } from "@/lib/look";
import { shirtPattern } from "./Crest";

const CAP = "M36 49c-3-21 8-31 24-31s27 10 24 31c-3-8-5-12-8-14-10 3-22 3-32 0-3 2-5 6-8 14z";

// Hair is drawn in two parts, behind the head and in front of it.
function Hair({ style, c, back }: { style: number; c: string; back?: boolean }) {
  if (back) switch (style) {
    case 2: return <circle cx="60" cy="38" r="35" fill={c} />;
    case 4: return <g stroke={c} strokeWidth="7" strokeLinecap="round" fill="none"><path d="M38 34c-8 12-8 30-7 44M46 30c-5 18-6 34-4 50M82 34c8 12 8 30 7 44M74 30c5 18 6 34 4 50" /></g>;
    case 5: return <path d="M60 14c-24 0-31 18-30 40 1 16-3 28-7 38 12 4 62 4 74 0-4-10-8-22-7-38 1-22-6-40-30-40z" fill={c} />;
    case 6: return <circle cx="60" cy="13" r="12" fill={c} />;
    case 7: return <path d="M60 12c-26 0-34 20-32 44 1 16-2 26-8 36 16 8 64 8 80 0-6-10-9-20-8-36 2-24-6-44-32-44z" fill={c} />;
    default: return null;
  }
  switch (style) {
    case 0: return <><path d="M37 50c-1-9 0-15 2-20l5 3c-3 5-4 10-4 17zM83 50c1-9 0-15-2-20l-5 3c3 5 4 10 4 17z" fill={c} opacity=".45" /><path d="M39 36c-3-17 7-25 21-25s24 8 21 25c-4-5-6-6-9-7-8 2-16 2-24 0-3 1-5 2-9 7z" fill={c} /></>;
    case 1: case 4: case 6: return <path d={CAP} fill={c} />;
    case 2: return <path d="M36 46c0-18 9-26 24-26s24 8 24 26c-4-9-10-13-24-13s-20 4-24 13z" fill={c} />;
    case 3: return <g fill={c}>{[[40, 32, 9], [47, 22, 10], [60, 18, 11], [73, 22, 10], [80, 32, 9], [53, 29, 9], [67, 29, 9]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</g>;
    case 5: return <path d="M36 52c-3-24 9-35 24-35s27 11 24 35c-3-11-7-17-13-20-9 8-22 12-32 9-1 3-2 6-3 11z" fill={c} />;
    case 7: return <path d="M60 14c-21 0-28 17-27 36 1 20 13 32 27 32s26-12 27-32c1-19-6-36-27-36zm0 16c13 0 19 7 19 20 0 15-9 25-19 25s-19-10-19-25c0-13 6-20 19-20z" fill={c} fillRule="evenodd" />;
    default: return null;
  }
}

export function Avatar({ name, look, size = 40, framed = true }: { name: string; look?: Look | null; size?: number; framed?: boolean }) {
  const l = lookOf(name, look);
  const skin = SKINS[l.skin], hair = HAIR_COLOURS[l.hairColour], a = COLOURS[l.a], b = COLOURS[l.b];
  const id = `av${hash(JSON.stringify(l))}${framed ? "f" : ""}`;
  const face = "M37 46c0-18 9-27 23-27s23 9 23 27c0 17-10 31-23 31S37 63 37 46z";
  return (
    <svg className={framed ? "avatar framed" : "avatar"} width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <clipPath id={`${id}s`}><path d="M12 121c1-26 20-35 36-37h24c16 2 35 11 36 37z" /></clipPath><clipPath id={`${id}h`}><path d={face} /></clipPath>
      {framed && <path d="M0 0h120v120H0z" fill={b} />}{framed && <path d="M0 0h120L0 120z" fill="#fff" opacity=".14" />}
      <Hair style={l.hair} c={hair} back />
      <g clipPath={`url(#${id}s)`}><path d="M0 80h120v41H0z" fill={a} /><g transform="translate(10 78) scale(2.5 1.1)"><path d={shirtPattern(l)} fill={b} /></g><path d="M66 80h60v41H66z" fill="#000" opacity=".14" /></g>
      <path d="M49 68h22v16c0 7-22 7-22 0z" fill={skin} /><path d="M49 74c6 6 16 6 22 0v8c-6 5-16 5-22 0z" fill="#000" opacity=".22" /><path d="M46 85c5 9 23 9 28 0" fill="none" stroke="#fff" strokeWidth="3.4" opacity=".85" />
      {l.hair !== 7 && <><circle cx="36" cy="50" r="6" fill={skin} /><circle cx="84" cy="50" r="6" fill={skin} /></>}
      <path d={face} fill={skin} /><g clipPath={`url(#${id}h)`}><path d="M66 15h24v66H58c10-16 13-40 8-66z" fill="#000" opacity=".1" />
        {l.face === 1 && <path d="M36 56c6 6 9 5 14 3 6-3 14-3 20 0 5 2 8 3 14-3v24H36z" fill={hair} opacity=".32" />}
        {l.face === 2 && <path d="M36 50c4 9 8 10 14 8 6-3 14-3 20 0 6 2 10 1 14-8v32H36z" fill={hair} />}</g>
      <path d="M46 43c3-2 6-2 9-1M65 42c3-1 6-1 9 1" fill="none" stroke={l.hair === 7 ? "#2a1a12" : hair} strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="51" cy="49.500" rx="2.700" ry="3.300" fill="#1a1216" /><ellipse cx="69" cy="49.500" rx="2.700" ry="3.300" fill="#1a1216" /><circle cx="52" cy="48.400" r=".9" fill="#fff" /><circle cx="70" cy="48.400" r=".9" fill="#fff" />
      <path d="M60 51v7h-3" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="2" strokeLinecap="round" />
      {l.face === 3 && <path d="M50 63c4-4 8-3 10-1 2-2 6-3 10 1-4 1-7 1-10 0-3 1-6 1-10 0z" fill={hair} />}
      <path d="M53 65.500c4 4 10 4 14 0" fill={l.face === 2 ? "#fff" : "none"} stroke={l.face === 2 ? "none" : "#5a1f1c"} strokeWidth="2.600" strokeLinecap="round" />
      <Hair style={l.hair} c={hair} />
      {l.extra === 1 && l.hair !== 7 && <path d="M36.500 37c14-5 33-5 47 0l.5 6c-15-5-33-5-48 0z" fill={a} stroke="#0003" />}
      {l.extra === 2 && <g fill="#fff3" stroke="#16101f" strokeWidth="2.600"><circle cx="51" cy="50" r="8" /><circle cx="69" cy="50" r="8" /><path d="M59 50h2M43 49l-6-2M77 49l6-2" /></g>}
      {l.extra === 3 && <g><path d="M88 99l15 3-2 13-15-3z" fill="#ffc53d" /><text x="94" y="111.500" fontSize="10" fontWeight="700" textAnchor="middle" fill="#17131f">C</text></g>}
    </svg>
  );
}
