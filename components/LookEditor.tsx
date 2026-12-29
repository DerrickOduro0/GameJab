"use client";
import { useState, type ReactNode } from "react";
import { saveLook } from "@/app/actions/account";
import { CHAMPION, COLOUR_NAMES, COLOURS, EXTRAS, FACES, HAIR_COLOUR_NAMES, HAIR_COLOURS, HAIRS, PATTERNS, SCENES, SHAPES, SKINS, SYMBOLS, type Look } from "@/lib/look";
import { Avatar } from "./Avatar";
import { Crest } from "./Crest";
import Scene from "./Scene";
import { ActionForm, Field } from "./ui";

const TABS = ["Avatar", "Crest", "Background"] as const;

function Choice({ title, value, set, options, draw, off }: { title: string; value: number; set: (i: number) => void; options: readonly string[]; draw: (i: number) => ReactNode; off?: (i: number) => boolean }) {
  return (
    <fieldset className="choice"><legend>{title}: <b>{options[value]}</b></legend><div>
      {options.map((label, i) => <button type="button" key={label} aria-label={label} title={label} aria-pressed={i === value} disabled={off?.(i)} onClick={() => set(i)}>{draw(i)}</button>)}
    </div></fieldset>
  );
}
const swatch = (list: readonly string[]) => function Swatch(i: number) { return <i className="swatch" style={{ background: list[i] }} />; };

export default function LookEditor({ username, start, team: firstTeam, club, champion }: { username: string; start: Look; team: string; club: string; champion: boolean }) {
  const [look, setLook] = useState(start);
  const [team, setTeam] = useState(firstTeam);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Avatar");
  const set = (key: keyof Look) => (i: number) => setLook((l) => ({ ...l, [key]: i }));
  const name = team.trim() || username;
  const skins = SKINS.map((_, i) => `Skin tone ${i + 1}`);
  const mini = (change: Partial<Look>) => <Avatar name={username} look={{ ...look, ...change }} size={52} />;
  const badge = (change: Partial<Look>) => <Crest name={name} look={{ ...look, ...change }} size={38} />;
  const shuffle = () => {
    const r = (list: readonly unknown[]) => Math.floor(Math.random() * list.length);
    const a = r(COLOURS), b = (a + 1 + Math.floor(Math.random() * (COLOURS.length - 1))) % COLOURS.length;
    setLook((l) => tab === "Avatar" ? { ...l, hair: r(HAIRS), hairColour: r(HAIR_COLOURS), face: r(FACES), extra: r(EXTRAS) }
      : tab === "Crest" ? { ...l, shape: r(SHAPES), pattern: r(PATTERNS), symbol: r(SYMBOLS), a, b } : { ...l, scene: Math.floor(Math.random() * CHAMPION) });
  };
  return (
    <div className="studio">
      <div className="showcase"><Scene name={username} look={look} /><Avatar name={username} look={look} size={230} framed={false} /><div><Crest name={name} look={look} size={58} /><p><b>{username}</b>{team.trim() || "Your team"}</p></div></div>
      <div className="card">
        <div className="studiotabs" role="group" aria-label="What to change">{TABS.map((t) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}<button type="button" className="mix" onClick={shuffle}>Surprise me</button></div>
        {tab === "Avatar" && <>
          <Choice title="Skin" value={look.skin} set={set("skin")} options={skins} draw={swatch(SKINS)} />
          <Choice title="Hair" value={look.hair} set={set("hair")} options={HAIRS} draw={(i) => mini({ hair: i })} />
          <Choice title={look.hair === 7 ? "Headscarf colour" : "Hair colour"} value={look.hairColour} set={set("hairColour")} options={HAIR_COLOUR_NAMES} draw={swatch(HAIR_COLOURS)} />
          <Choice title="Facial hair" value={look.face} set={set("face")} options={FACES} draw={(i) => mini({ face: i })} />
          <Choice title="Extra" value={look.extra} set={set("extra")} options={EXTRAS} draw={(i) => mini({ extra: i })} />
          <p>Your shirt uses your crest&apos;s colours.</p>
        </>}
        {tab === "Crest" && <>
          <Choice title="Main colour" value={look.a} set={set("a")} options={COLOUR_NAMES} draw={swatch(COLOURS)} />
          <Choice title="Second colour" value={look.b} set={set("b")} options={COLOUR_NAMES} draw={swatch(COLOURS)} />
          <Choice title="Pattern" value={look.pattern} set={set("pattern")} options={PATTERNS} draw={(i) => badge({ pattern: i })} />
          <Choice title="Shape" value={look.shape} set={set("shape")} options={SHAPES} draw={(i) => badge({ shape: i })} />
          <Choice title="Symbol" value={look.symbol} set={set("symbol")} options={SYMBOLS} draw={(i) => badge({ symbol: i })} />
        </>}
        {tab === "Background" && <>
          <Choice title="Background" value={look.scene} set={set("scene")} options={SCENES} off={(i) => i === CHAMPION && !champion} draw={(i) => <span className="mini"><Scene name={username} look={{ ...look, scene: i }} /></span>} />
          {!champion && <p>Win a cup to unlock the Champion background.</p>}
        </>}
        <ActionForm action={saveLook} submit="Save my look">
          <input type="hidden" name="look" value={JSON.stringify(look)} readOnly />
          <div className="grid2">
            <Field label="Your team name" hint="Your own team, like Accra Stars."><input name="team" maxLength={28} value={team} onChange={(e) => setTeam(e.target.value)} /></Field>
            <Field label="Club you support" hint="Optional. Shown as text on your profile."><input name="club" maxLength={40} defaultValue={club} /></Field>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
