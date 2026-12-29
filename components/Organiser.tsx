"use client";
import { useState, type FormEvent } from "react";
import { players, ROUNDS, sampleState, withScore, type Score } from "@/lib/cup";
import { isTiktokProfile, tiktokId, youtubeId } from "@/lib/video";
import { useCup } from "./CupProvider";

function ScoreForm() {
  const { cup, update } = useCup();
  const [picked, setPicked] = useState("");
  const [message, setMessage] = useState("");
  const matches = ROUNDS.flatMap((round, r) =>
    cup.scores[r].flatMap((score, i) => {
      const [a, b] = players(cup.scores, r, i);
      return a && b ? [{ id: `${r}-${i}`, r, i, a, b, score, round: round.name }] : [];
    }),
  );
  const match = matches.find((m) => m.id === picked) ?? matches.find((m) => !m.score) ?? matches[0];

  function store(score: Score | null) {
    setPicked(match.id);
    const saved = update({ scores: withScore(cup.scores, match.r, match.i, score) });
    setMessage(!saved ? "Updated here, but this browser would not save it." : score ? "Score saved. Bracket updated." : "Score cleared.");
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const num = (k: string) => (data.get(k) === "" ? null : Number(data.get(k)));
    const [a, b, pa, pb] = [num("a") ?? 0, num("b") ?? 0, num("pa"), num("pb")];
    if (a !== b) return store([a, b]);
    if (pa === null || pb === null || pa === pb) return setMessage("Level score: enter penalties with a winner.");
    store([a, b, pa, pb]);
  }

  const box = (name: string, label: string, value?: number, required = false) => (
    <label>{label}<input name={name} type="number" min={0} max={30} inputMode="numeric" defaultValue={value} required={required} /></label>
  );
  return (
    <form onSubmit={submit}>
      <h3 className="mb">Enter a score</h3>
      <label>Match
        <select value={match.id} onChange={(e) => { setPicked(e.target.value); setMessage(""); }}>
          {matches.map((m) => <option key={m.id} value={m.id}>{m.round}: {m.a} v {m.b}</option>)}
        </select>
      </label>
      <div className="sc" key={match.id + JSON.stringify(match.score)}>
        {box("a", `${match.a} goals`, match.score?.[0], true)}
        {box("b", `${match.b} goals`, match.score?.[1], true)}
        {box("pa", "Penalties, if level", match.score?.[2])}
        {box("pb", "Penalties, if level", match.score?.[3])}
      </div>
      <div className="acts">
        <button className="btn">Save score</button>
        <button className="btn line" type="button" onClick={() => store(null)}>Clear score</button>
      </div>
      <p className="msg" role="status">{message}</p>
    </form>
  );
}

function VideoForm() {
  const { cup, update } = useCup();
  const [message, setMessage] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const url = String(data.get("url")).trim();
    const where = data.get("where");
    if (where === "live" && !youtubeId(url)) return setMessage("Use a YouTube video or live link.");
    if (where === "clip" && !youtubeId(url) && !tiktokId(url))
      return setMessage("Use a YouTube link, or a full TikTok link with /video/ in it. Short vm.tiktok.com links do not work.");
    if (where === "tiktok" && !isTiktokProfile(url))
      return setMessage("Use your TikTok profile link, starting https://www.tiktok.com/@");
    const title = String(data.get("title")).trim() || "Highlight";
    const saved = update(where === "live" ? { live: url } : where === "tiktok" ? { tiktok: url } : { clips: [{ url, title }, ...cup.clips] });
    form.reset();
    setMessage(saved ? "Added to the site." : "Added here, but this browser would not save it.");
  }

  const row = (key: string, label: string, remove: () => void) => (
    <li key={key}><span>{label}</span><button className="x" type="button" aria-label={`Remove ${label}`} onClick={remove}>Remove</button></li>
  );
  return (
    <div>
      <form onSubmit={submit}>
        <h3 className="mb">Add a video</h3>
        <label>Show it in
          <select name="where">
            <option value="live">Match stream (YouTube)</option>
            <option value="clip">Highlights (YouTube or TikTok)</option>
            <option value="tiktok">TikTok live button (your profile link)</option>
          </select>
        </label>
        <label>Link<input name="url" type="url" placeholder="https://" required /></label>
        <label>Title<input name="title" maxLength={60} /></label>
        <button className="btn">Add link</button>
        <p className="msg" role="status">{message}</p>
      </form>
      <ul className="list">
        {cup.live && row("live", "Match stream", () => update({ live: "" }))}
        {cup.tiktok && row("tiktok", "TikTok button", () => update({ tiktok: "" }))}
        {cup.clips.map((c, i) => row(`${i}`, c.title, () => update({ clips: cup.clips.filter((_, j) => j !== i) })))}
      </ul>
    </div>
  );
}

export default function Organiser() {
  const { cup, update } = useCup();
  const [sure, setSure] = useState(false);
  return (
    <section className="band" id="organiser">
      <div className="in">
        <h2>Organiser panel</h2>
        <p>Changes here are saved on this device only.</p>
        <div className="panel org">
          <ScoreForm />
          <VideoForm />
          <div>
            <h3>Entries on this device</h3>
            <ul className="list">
              {cup.entries.length === 0 && <li>No entries yet.</li>}
              {cup.entries.map((e, i) => (
                <li key={e.efootballId}>
                  <span>{e.name}, ID {e.efootballId}, {e.phone}</span>
                  <button className="x" aria-label={`Remove ${e.name}`} onClick={() => update({ entries: cup.entries.filter((_, j) => j !== i) })}>Remove</button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Start over</h3>
            <p className="mb">Puts back the sample bracket and removes saved videos and entries.</p>
            <button className="btn line" onBlur={() => setSure(false)} onClick={() => { if (sure) update(sampleState()); setSure(!sure); }}>
              {sure ? "Tap again to reset" : "Reset everything"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
