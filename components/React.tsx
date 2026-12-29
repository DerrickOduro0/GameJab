"use client";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import { react } from "@/app/actions/community";
import { REACTIONS, type Reacted, type Reaction } from "@/lib/stickers";

// Quick reactions. One each: tapping yours again takes it back, and tapping another swaps it.
export default function React({ kind, id, list, off, part }: { part?: "chips" | "add"; kind: "post" | "comment"; id: number; list: Reacted; off?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [now, change] = useOptimistic(list, (all, pick: Reaction) => {
    const had = all.find((r) => r.mine)?.kind;
    const rest = all.map((r) => (r.mine ? { ...r, n: r.n - 1, mine: false } : r)).filter((r) => r.n > 0);
    if (had === pick) return rest;
    return rest.some((r) => r.kind === pick) ? rest.map((r) => (r.kind === pick ? { ...r, n: r.n + 1, mine: true } : r)) : [...rest, { kind: pick, n: 1, mine: true }];
  });
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const tap = (k: Reaction) => { setOpen(false); startTransition(async () => { change(k); await react(kind, id, k, location.pathname + location.search); }); };
  return (
    <div className="react" ref={box}>
      {part !== "add" && now.map((r) => <button key={r.kind} type="button" className="chip" aria-pressed={r.mine} disabled={off} aria-label={`${r.kind}, ${r.n}`} onClick={() => tap(r.kind)}><span aria-hidden>{REACTIONS[r.kind]}</span>{r.n}</button>)}
      {!off && part !== "chips" && <button type="button" className="chip add" aria-label="React" aria-expanded={open} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" aria-hidden><path d="M19.500 11a8.500 8.500 0 1 1-6.500-7M8.500 10v1M14.500 10v1M8 14.500c2 2.500 5.500 2.500 7.500 0M19 2v6M16 5h6" /></svg></button>}
      {open && <div className="picks" role="menu">{(Object.keys(REACTIONS) as Reaction[]).map((k) => <button key={k} type="button" role="menuitem" aria-label={k} aria-pressed={now.some((r) => r.mine && r.kind === k)} onClick={() => tap(k)}>{REACTIONS[k]}</button>)}</div>}
    </div>
  );
}
