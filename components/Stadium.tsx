import Ball from "./Ball";

// The night stadium behind the home page heading.
const crowd = Array.from({ length: 260 }, (_, i) => ({ x: (i * 97) % 1440, y: 262 + ((i * 53) % 92), c: ["#1b2f8a", "#2a46b8", "#101c56", "#ffd60a", "#ffe9dc"][(i * 7) % 23 === 0 ? 3 : (i * 5) % 19 === 0 ? 4 : i % 3] }));
const mast = (x: number, flip: number) => (
  <g transform={`translate(${x} 60) scale(${flip} 1)`}>
    <path d="M0 40 L-60 720 L520 720 Z" fill="url(#beam)" />
    <path d="M-3 40h6l5 230h-16z" fill="#03050f" />
    <g transform="rotate(8)"><rect x="-44" y="-22" width="88" height="56" rx="4" fill="#03050f" />
      {[0, 1, 2].flatMap((c) => [0, 1].map((r) => <circle key={`${c}${r}`} cx={-28 + c * 28} cy={-8 + r * 27} r="10" fill="#fffbe8" />))}</g>
  </g>
);

export default function Stadium() {
  return (
    <svg className="stadium" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000000" /><stop offset=".42" stopColor="#08125a" /><stop offset=".64" stopColor="#1c3df0" /><stop offset=".72" stopColor="#4f7bff" /></linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffbe8" stopOpacity=".34" /><stop offset="1" stopColor="#fffbe8" stopOpacity="0" /></linearGradient>
        <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1231c0" /><stop offset="1" stopColor="#050f52" /></linearGradient>
        <pattern id="net" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 0L16 16M16 0L0 16" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" /></pattern>
        <clipPath id="field"><path d="M0 380H1440V760H0Z" /></clipPath>
      </defs>
      <path d="M0 0H1440V400H0Z" fill="url(#sky)" />
      <path d="M0 250Q720 190 1440 250V380H0Z" fill="#070b22" />
      {crowd.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4.2" fill={p.c} />)}
      <path d="M0 236Q720 176 1440 236V252Q720 192 0 252Z" fill="#03050f" />
      <path d="M0 352H1440V384H0Z" fill="#03050f" />{["#2342ff", "#f7f8fa", "#ffd60a", "#5cc4ff"].flatMap((c, i) => [0, 1, 2].map((k) => <path key={`${i}${k}`} d={`M${(i + k * 4) * 120 + 6} 358h108v20h-108z`} fill={c} opacity=".85" />))}
      <g clipPath="url(#field)">
        <path d="M0 380H1440V760H0Z" fill="url(#grass)" />
        {[-5, -3, -1, 1, 3, 5].map((i) => <path key={i} d={`M${720 + i * 150 - 75} 380h150L${720 + i * 330 + 165} 760h-330z`} fill="#fff" opacity=".05" />)}
        <path d="M0 424H1440" stroke="#fff" strokeWidth="4" opacity=".85" />
        <path d="M770 424L640 560H1420L1290 424" fill="none" stroke="#fff" strokeWidth="5" opacity=".85" />
        <path d="M900 560Q1030 632 1160 560" fill="none" stroke="#fff" strokeWidth="5" opacity=".85" />
      </g>
      <g><path d="M880 424V282H1180V424L1150 400V304H910V400Z" fill="url(#net)" /><path d="M910 304H1150V400H910Z" fill="url(#net)" />
        <path d="M880 426V280H1180V426" fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" /></g>
      {mast(150, 1)}{mast(1290, -1)}
      <svg x="610" y="480" width="290" height="250" viewBox="215 100 380 350"><Ball /></svg>
    </svg>
  );
}
