"use client";
import { useEffect, useRef, useState } from "react";

export const long = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
let playing: HTMLAudioElement | null = null; // one at a time
export const hush = () => playing?.pause();
const SPEEDS = [1, 1.5, 2];

// `ready` is false for a moment after a long press or a swipe, so letting go doesn't start the sound.
export default function VoiceNote({ url, seconds, wave, ready = () => true }: { url: string; seconds: number; wave: string; ready?: () => boolean }) {
  const audio = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [at, setAt] = useState(0), [speed, setSpeed] = useState(1), [bad, setBad] = useState(false);
  useEffect(() => {
    if (!on) return;
    let id = requestAnimationFrame(function tick() { if (audio.current) setAt(audio.current.currentTime); id = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(id);
  }, [on]);
  useEffect(() => { const a = audio.current; return () => { a?.pause(); if (playing === a) playing = null; }; }, []);
  const play = async (from?: number) => {
    const a = audio.current;
    if (!a || !ready()) return;
    if (from === undefined && !a.paused) return a.pause();
    if (playing !== a) hush();
    playing = a; a.playbackRate = speed; setBad(false);
    try { if (from !== undefined) { a.currentTime = from; setAt(from); } if (a.paused) await a.play(); } catch (e) { if ((e as Error).name !== "AbortError") setBad(true); }
  };
  const part = Math.min(1, at / seconds);
  return (
    <div className="voice">
      <button type="button" className="voice-play" aria-label={on ? "Pause" : "Play voice note"} onClick={() => play()}><svg viewBox="0 0 24 24" aria-hidden><path d={on ? "M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" : "M8 5l11 7-11 7z"} /></svg></button>
      <div><button type="button" className="wave" aria-label="Skip to a part of it" onClick={(e) => { if (!e.detail) return play(); const b = e.currentTarget.getBoundingClientRect(); play(Math.max(0, Math.min(0.98, (e.clientX - b.left) / b.width)) * seconds); }}>
        {[...wave].map((n, i) => <i key={i} className={(i + 0.5) / wave.length <= part && at > 0 ? "done" : undefined} style={{ height: `${14 + Number(n) * 9.5}%` }} />)}</button>
        <small>{bad ? "It won't play on this phone." : long(on || at > 0 ? Math.min(at, seconds) : seconds)}</small></div>
      {(on || at > 0) && <button type="button" className="speed" aria-label={`Speed ${speed}`} onClick={() => { const n = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; setSpeed(n); if (audio.current) audio.current.playbackRate = n; }}>{speed}×</button>}
      <audio ref={audio} src={url} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setAt(0); if (audio.current) audio.current.currentTime = 0; }} />
    </div>
  );
}
