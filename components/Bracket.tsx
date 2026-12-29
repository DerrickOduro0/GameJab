"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Column = { name: string; active: boolean; boxes: ReactNode[]; gold: boolean[] };

export default function Bracket({ columns, prize }: { columns: Column[]; prize: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const active = Math.max(0, columns.findIndex((c) => c.active));
  // Open on the round being played, with the one before it still in view.
  useEffect(() => { const col = scroller.current?.children[Math.max(0, active - 1)] as HTMLElement | undefined; if (col) scroller.current!.scrollLeft = col.offsetLeft; }, [active]);
  return (
    <div className="bracket">
      <div className="cols" ref={scroller} tabIndex={0} role="region" aria-label="Knockout bracket">
        {columns.map((c) => (
          <section key={c.name} aria-label={c.name}>
            <h3>{c.name}</h3>
            <div>{c.boxes.map((b, i) => <div className={c.gold[i] ? "slot gold" : "slot"} key={i}>{b}</div>)}</div>
          </section>
        ))}
        <section className="prize" aria-label="Winner"><h3>Winner</h3><div>{prize}</div></section>
      </div>
    </div>
  );
}
