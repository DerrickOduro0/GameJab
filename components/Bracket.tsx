"use client";
import { useEffect, useRef, type ReactNode } from "react";

// The bracket fits a phone up to 16 players. A bigger one opens on the trophy and slides both ways.
export default function Bracket({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const e = box.current!; e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2; }, []);
  return <div className="bracket" ref={box} tabIndex={0} role="region" aria-label="Knockout bracket"><div>{children}</div></div>;
}
