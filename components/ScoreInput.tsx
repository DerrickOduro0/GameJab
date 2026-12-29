"use client";
import { useState, type ReactNode } from "react";

type Side = { name: string; crest: ReactNode; goals?: number | null; pens?: number | null };
const Stepper = ({ field, label, value, set, required }: { field: string; label: string; value: string; set: (v: string) => void; required?: boolean }) => {
  const step = (by: number) => set(String(Math.min(99, Math.max(0, (value === "" ? 0 : Number(value)) + by))));
  return (
    <div className="stepper">
      <button type="button" aria-label={`${label}, one less`} onClick={() => step(-1)}>−</button>
      <input name={field} type="number" min={0} max={99} inputMode="numeric" aria-label={label} placeholder="0" required={required} value={value} onChange={(e) => set(e.target.value)} />
      <button type="button" aria-label={`${label}, one more`} onClick={() => step(1)}>+</button>
    </div>
  );
};

// The score, set with big buttons. Penalties are only asked for when a knockout match is level.
export default function ScoreInput({ home, away, knockout }: { home: Side; away: Side; knockout: boolean }) {
  const text = (n?: number | null) => (n === null || n === undefined ? "" : String(n));
  const [h, setH] = useState(text(home.goals)), [a, setA] = useState(text(away.goals));
  const [hp, setHp] = useState(text(home.pens)), [ap, setAp] = useState(text(away.pens));
  const level = knockout && h !== "" && a !== "" && Number(h) === Number(a);
  return (
    <div className="scorein">
      {([[home, "home", h, setH], [away, "away", a, setA]] as const).map(([s, field, v, set]) => <div key={field}>{s.crest}<b>{s.name}</b><Stepper field={field} label={`${s.name} goals`} value={v} set={set} required /></div>)}
      {level && <><p>It&apos;s level. Who won on penalties?</p>
        <div><Stepper field="homePens" label={`${home.name} penalties`} value={hp} set={setHp} /></div><div><Stepper field="awayPens" label={`${away.name} penalties`} value={ap} set={setAp} /></div></>}
    </div>
  );
}
