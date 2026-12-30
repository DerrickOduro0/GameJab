"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { VOICE_SECONDS } from "@/lib/pictures";
import { MicProblem, record, type Recorded, type Recorder } from "@/lib/recorder";
import { hush, long } from "./VoiceNote";

const LOCK = 64, CANCEL = 110; // how far to slide up or left
const HOLD = "Hold the microphone to record, and let go to send.";
type Phase = "idle" | "wait" | "hold" | "lock" | "paused";
const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
const D = { mic: "M12 3.500a2.700 2.700 0 0 0-2.700 2.700v5.300a2.700 2.700 0 0 0 5.400 0V6.200A2.700 2.700 0 0 0 12 3.500zM6 11.500a6 6 0 0 0 12 0M12 17.500v3", send: "M3 4l18 8-18 8 3-8zM6 12h8", bin: "M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7", pause: "M9 6v12M15 6v12", lock: "M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3", up: "M7 14l5-5 5 5", left: "M14 7l-5 5 5 5" };

// Hold to record and let go to send. Slide up to lock it and talk hands-free, or slide left to throw it away.
// With a mouse or a keyboard, one click starts it locked.
export default function Mic({ onStart, onSend, onProblem }: { onStart: () => void; onSend: (v: Recorded) => void; onProblem: (text: string) => void }) {
  const [phase, setPhase] = useState<Phase>("idle"), [at, setAt] = useState(0), [bars, setBars] = useState<number[]>([]), [slide, setSlide] = useState({ x: 0, y: 0 });
  const is = useRef<Phase>("idle"), rec = useRef<Recorder | null>(null), from = useRef({ x: 0, y: 0 }), held = useRef(false), began = useRef<Phase>("idle"), touch = useRef(false), gone = useRef(false);
  const to = useCallback((p: Phase) => { is.current = p; setPhase(p); }, []);
  const reset = useCallback(() => { held.current = false; rec.current = null; setSlide({ x: 0, y: 0 }); to("idle"); }, [to]);
  const drop = useCallback(() => { rec.current?.cancel(); reset(); }, [reset]);
  const pause = useCallback(() => { rec.current?.pause(); held.current = false; setSlide({ x: 0, y: 0 }); to("paused"); }, [to]);

  async function start(locked: boolean) {
    to("wait"); setAt(0); setBars([]); onStart(); hush();
    try {
      const r = await record();
      // They let go before it was ready, usually to answer the phone's question about the microphone.
      if (gone.current || (!locked && !held.current)) { r.cancel(); reset(); if (!gone.current) onProblem(HOLD); return; }
      rec.current = r; navigator.vibrate?.(15); to(locked ? "lock" : "hold");
    } catch (e) { reset(); onProblem(e instanceof MicProblem ? e.message : "The microphone didn't start. Try again."); }
  }
  async function finish() {
    const r = rec.current;
    if (!r) return;
    if (r.seconds() < 0.8) { drop(); onProblem(HOLD); return; }
    rec.current = null;
    const v = await r.stop();
    reset(); onSend(v);
  }
  useEffect(() => {
    if (phase !== "hold" && phase !== "lock") return;
    const t = setInterval(() => {
      const r = rec.current;
      if (!r) return;
      const n = r.level(); setAt(r.seconds()); setBars((b) => [...b.slice(-27), n]);
      if (r.seconds() >= VOICE_SECONDS) pause();
    }, 90);
    return () => clearInterval(t);
  }, [phase, pause]);
  useEffect(() => {
    gone.current = false;
    const away = () => { if (document.hidden && (is.current === "hold" || is.current === "lock")) pause(); };
    document.addEventListener("visibilitychange", away);
    return () => { gone.current = true; document.removeEventListener("visibilitychange", away); rec.current?.cancel(); rec.current = null; };
  }, [pause]);

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault(); // keeps the keyboard as it is
    began.current = is.current; touch.current = e.pointerType !== "mouse";
    if (!touch.current || is.current !== "idle") return;
    held.current = true; from.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    start(false);
  };
  const move = (e: PointerEvent) => {
    if (!held.current || is.current !== "hold") return;
    const x = Math.min(0, e.clientX - from.current.x), y = Math.min(0, e.clientY - from.current.y);
    if (-y > LOCK && -y > -x) { held.current = false; navigator.vibrate?.(20); setSlide({ x: 0, y: 0 }); to("lock"); }
    else if (-x > CANCEL) { navigator.vibrate?.(20); drop(); }
    else setSlide(-y > -x ? { x: 0, y } : { x, y: 0 });
  };
  const up = () => { if (!held.current) return; held.current = false; if (is.current === "hold") finish(); };
  const lost = () => { if (!held.current) return; held.current = false; setSlide({ x: 0, y: 0 }); if (is.current === "hold") to("lock"); }; // the phone took the finger away, so nothing is lost
  const click = (e: { detail: number }) => {
    const keys = e.detail === 0;
    if (is.current === "idle" && (keys || (!touch.current && began.current === "idle"))) start(true);
    else if ((is.current === "lock" || is.current === "paused") && (keys || began.current === "lock" || began.current === "paused")) finish();
  };
  const on = phase === "hold" || phase === "lock" || phase === "paused", free = phase === "lock" || phase === "paused";
  return <>
    {on && <div className="recbar">
      {free ? <button type="button" className="tool" aria-label="Throw it away" onClick={drop}><I d={D.bin} /></button> : <i className="reddot" />}
      <b role="timer">{long(at)}</b>
      {free ? <><span className="livewave" aria-hidden>{bars.map((n, i) => <i key={i} style={{ height: `${12 + n * 88}%` }} />)}</span>
        {at < VOICE_SECONDS && <button type="button" className="tool" aria-label={phase === "paused" ? "Keep recording" : "Pause"} onClick={() => { if (phase === "paused") { rec.current?.resume(); to("lock"); } else pause(); }}><I d={phase === "paused" ? D.mic : D.pause} /></button>}</>
        : <span className="slide-off" style={{ transform: `translateX(${slide.x * 0.6}px)`, opacity: 1 + slide.x / (CANCEL * 1.3) }}><I d={D.left} />Slide to cancel</span>}
    </div>}
    {phase === "hold" && <span className="lockup" aria-hidden style={{ "--up": Math.min(1, -slide.y / LOCK) } as CSSProperties}><I d={D.lock} /><I d={D.up} /></span>}
    <button type="button" className={`tool send mic${phase === "hold" || phase === "wait" ? " holding-mic" : ""}`} aria-label={free ? "Send voice note" : "Record a voice note"} style={phase === "hold" ? { transform: `translate(${slide.x * 0.25}px, ${slide.y * 0.5}px) scale(1.45)` } : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={lost} onClick={click} onMouseDown={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}><I d={free ? D.send : D.mic} /></button>
  </>;
}
