import { useId } from "react";
import { COLOURS, lookOf, type Look } from "@/lib/look";

export const OUTLINES = [
  "M3 5c6 0 12-1 17-4 5 3 11 4 17 4v19c0 9-7 15-17 19C10 39 3 33 3 24z",
  "M20 3a19 19 0 1 1 0 38 19 19 0 0 1 0-38z",
  "M3 3h34v21L20 43 3 24z",
  "M7 3h26a4 4 0 0 1 4 4v24a8 8 0 0 1-8 8H11a8 8 0 0 1-8-8V7a4 4 0 0 1 4-4z",
  "M20 2l17 9v22l-17 9-17-9V11z",
];
export const FILLS = [
  "", "M20 0h20v44H20z", "M9 0h7v44H9zM24 0h7v44h-7z", "M0 8h40v7H0zM0 23h40v7H0z", "M0 0h13l27 34v10h-5L0 10z",
  "M0 16l20 13 20-13v11L20 40 0 27z", "M0 0h20v21H0zM20 21h20v23H20z", "M15 0h10v44H15zM0 15h40v9H0z",
];
export const SYMBOLS = [
  "", "M20 11l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L20 27.600l-6.500 3.500 1.300-7.300-5.300-5.100 7.300-1z", "M10 29l-2-14 7 6 5-9 5 9 7-6-2 14zM10 31h20v3H10z",
  "M23 9L12 24h7l-3 12 13-17h-8z", "M20 9c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 1-4 0-8 2-12z",
  "M20 12a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 5.500l-4.500 3.300 1.700 5.300h5.600l1.700-5.300z", "M7 32l9-16 5 8 3-5 9 13z", "M19 34c0-7 0-10 1-14-4-1-7 0-9 3 0-5 3-7 7-6-2-3-5-3-7-2 3-4 8-3 9 1 2-4 7-4 9 0-3-1-5 0-7 2 4 0 7 2 6 7-2-3-4-5-7-4-1 4-1 8 0 13z",
];

// A player's club crest. All the artwork is our own.
export function Crest({ name, look, size = 32 }: { name: string; look?: Look | null; size?: number }) {
  const l = lookOf(name, look);
  const id = useId(); // one each: a shared one breaks when its first copy is in a closed section
  return (
    <svg className="crest" width={size} height={size * 1.1} viewBox="0 0 40 44" aria-hidden>
      <clipPath id={id}><path d={OUTLINES[l.shape]} /></clipPath>
      <g clipPath={`url(#${id})`}><path d="M0 0h40v44H0z" fill={COLOURS[l.a]} /><path d={FILLS[l.pattern]} fill={COLOURS[l.b]} /></g>
      <path d={OUTLINES[l.shape]} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" />
      {l.symbol === 0 ? <text x="20" y="29.5" textAnchor="middle" className="letter">{[...name][0]?.toUpperCase()}</text>
        : <path d={SYMBOLS[l.symbol]} fill="#fff" fillRule="evenodd" stroke="#16101f" strokeWidth="2.6" strokeLinejoin="round" paintOrder="stroke" />}
    </svg>
  );
}

export const shirtPattern = (l: Look) => FILLS[l.pattern];
