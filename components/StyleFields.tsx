"use client";
import { useState, type ReactNode } from "react";
import { drawProblem, explain, matchCount, type Format, type Kind } from "@/lib/league";
import { Field } from "./ui";

const STYLES: [Kind, string, string][] = [
  ["knockout", "Knockout", "Lose and you're out"],
  ["league", "League", "Everyone plays everyone"],
  ["groups_knockout", "Groups, then knockout", "Like the World Cup"],
  ["swiss", "Champions League style", "One big table, then knockout"],
  ["groups", "Groups only", "Each group has its own winner"],
];
const REPORT = "Both players report the score on the match page, with a screenshot.";
const LATE = "If the day ends and only one player said they were ready, that player wins 3–0.";
const rulesFor = (k: Kind) => (k === "knockout"
  ? ["One match per round. The winner goes through.", "If it's level at full time, penalties decide it.", REPORT, "If you don't play by the deadline, your opponent goes through if they said they were ready."]
  : ["A draw counts, so league and group matches have no penalties.", ...(k === "league" || k === "groups" ? [] : ["In the knockout, penalties decide a level match."]), REPORT, LATE, "If neither player was ready, both lose the match."]).join("\n");

const Pick = ({ name, label, value, set, options, hint }: { name: string; label: string; value: number | string; set: (v: string) => void; options: [number | string, string][]; hint?: string }) =>
  <Field label={label} hint={hint}><select name={name} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>;
const nums = (list: number[], text: (n: number) => string = String): [number, string][] => list.map((n) => [n, text(n)]);

export default function StyleFields({ sizes, capacity, format, rules: saved, styleName, children, extra }: { children: ReactNode; extra: ReactNode; sizes: number[]; capacity: number; format: Format; rules?: string; styleName: string }) {
  const [kind, setKind] = useState<Kind>(format.kind);
  const [more, setMore] = useState(false);
  const [size, setSize] = useState(capacity);
  const [f, setF] = useState({ legs: format.legs, groups: format.kind === "groups" || format.kind === "groups_knockout" ? format.groups : 4, groupThrough: format.kind === "groups_knockout" ? format.through : 2, tableThrough: format.kind === "swiss" ? format.through : 8, games: format.games || 5, win: format.win, draw: format.draw, loss: format.loss, tie: format.tie, misses: format.misses });
  const [rules, setRules] = useState<string | null>(saved ?? null); // null until someone edits them, so they follow the style
  const n = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: Number(v) });
  const inGroups = kind === "groups" || kind === "groups_knockout", table = kind !== "knockout";
  const full: Format = { ...f, kind, legs: kind === "swiss" ? 1 : f.legs, groups: inGroups ? f.groups : 1, through: kind === "swiss" ? f.tableThrough : kind === "groups_knockout" ? f.groupThrough : 0 };
  const problem = drawProblem(full, size), total = matchCount(full, size);
  return (
    <>
      <fieldset className="styles"><legend>Style</legend><div>{STYLES.map(([k, title, text]) => (
        <label key={k}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} /><span><b>{title}</b><small>{text}</small></span></label>
      ))}</div></fieldset>
      <Pick name="capacity" label="Places" value={size} set={(v) => setSize(Number(v))} options={nums(sizes, (x) => `${x} players`)} />
      {inGroups && <Pick name="groups" label="Groups" value={f.groups} set={n("groups")} options={nums([2, 3, 4, 5, 6, 8, 10, 12, 16], (x) => `${x} groups`)} />}
      {kind === "groups_knockout" && <Pick name="groupThrough" label="Go through from each group" value={f.groupThrough} set={n("groupThrough")} options={nums([1, 2, 3, 4], (x) => (x === 1 ? "The winner" : `Top ${x}`))} />}
      {kind === "swiss" && <Pick name="games" label="Matches each" hint="Against different players, picked by the draw." value={f.games} set={n("games")} options={nums([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], (x) => `${x} matches`)} />}
      {kind === "swiss" && <Pick name="tableThrough" label="Go through to the knockout" value={f.tableThrough} set={n("tableThrough")} options={nums([2, 4, 6, 8, 12, 16, 24, 32], (x) => `Top ${x}`)} />}
      {(kind === "league" || inGroups) && <Pick name="legs" label="Play each other" value={f.legs} set={(v) => setF({ ...f, legs: v === "2" ? 2 : 1 })} options={[[1, "Once"], [2, "Twice, home and away"]]} />}
      <p className={problem ? "explain bad" : "explain"} role="status">{problem ?? `${explain(full, size)} That's ${total} ${total === 1 ? "match" : "matches"} if it fills up.`}</p>
      {children}
      <details className="more-style" open={more} onToggle={(e) => setMore(e.currentTarget.open)} onInvalidCapture={() => setMore(true)}><summary>More options: {table && "points, "}rules, prize, stream</summary><div className="grid2">
        {table && <><div className="three">{(["win", "draw", "loss"] as const).map((k) => <Field key={k} label={{ win: "Win", draw: "Draw", loss: "Loss" }[k]}><input name={k} type="number" min={0} max={10} inputMode="numeric" required value={f[k]} onChange={(e) => n(k)(e.target.value)} /></Field>)}</div>
        <Pick name="tie" label="Level on points" value={f.tie} set={(v) => setF({ ...f, tie: v === "head" ? "head" : "goals" })} options={[["goals", "Goal difference decides"], ["head", "Matches between them decide"]]} />
        <Pick name="misses" label="Take a player out after" hint="Their unplayed matches go to their opponents." value={f.misses} set={n("misses")} options={nums([0, 2, 3, 4, 5], (x) => (x ? `${x} missed matches` : "Never"))} /></>}
        <Field label="Rules" hint="One per line."><textarea name="rules" rows={5} maxLength={3000} value={rules ?? rulesFor(kind)} onChange={(e) => setRules(e.target.value)} /></Field>
        {extra}
        <div className="stylename"><Field label="Name for this style" hint="Optional. Players see it, like “Friday Blitz”."><input name="styleName" maxLength={30} defaultValue={styleName} /></Field>
          <label className="tick"><input type="checkbox" name="saveStyle" /> <span>Save this style to use again</span></label></div>
      </div></details>
    </>
  );
}
