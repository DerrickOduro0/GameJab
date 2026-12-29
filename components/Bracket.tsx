"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Column = { name: string; active: boolean; boxes: ReactNode[] };

export default function Bracket({ columns }: { columns: Column[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const show = (i: number, behavior: ScrollBehavior) => {
    const col = scroller.current?.children[i] as HTMLElement | undefined;
    if (col) scroller.current!.scrollTo({ left: col.offsetLeft, behavior });
  };
  const active = Math.max(0, columns.findIndex((c) => c.active));
  useEffect(() => show(active, "auto"), [active]); // open on the round being played
  return (
    <div className="bracket">
      <div className="rounds" role="group" aria-label="Jump to a round">
        {columns.map((c, i) => <button type="button" key={c.name} onClick={() => show(i, "smooth")}>{c.name}</button>)}
      </div>
      <div className="cols" ref={scroller} tabIndex={0} role="region" aria-label="Knockout bracket">
        {columns.map((c) => (
          <section key={c.name} aria-label={c.name}>
            <h3>{c.name}</h3>
            <div>{c.boxes.map((b, i) => <div className="slot" key={i}>{b}</div>)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
