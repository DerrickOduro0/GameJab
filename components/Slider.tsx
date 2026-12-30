"use client";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

// The banner on the home page. It moves on by itself until someone touches it, and stays still for people who turned motion off.
export default function Slider({ children }: { children: ReactNode }) {
  const slides = Children.toArray(children), n = slides.length;
  const track = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), [held, setHeld] = useState(false);
  const now = Math.min(at, n - 1);
  const go = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    if (held || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => { if (!document.hidden) go((now + 1) % n); }, 7000);
    return () => clearTimeout(t);
  }, [now, held, n]);
  return (
    <section className="hero" aria-label="What's on" aria-roledescription="carousel" onPointerDown={() => setHeld(true)} onFocus={() => setHeld(true)} onWheel={() => setHeld(true)}>
      <div className="track" ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {slides.map((s, i) => <div key={i} className="slide" inert={i !== now} role="group" aria-label={`${i + 1} of ${n}`}>{s}</div>)}
      </div>
      {n > 1 && <div className="herodots">{slides.map((_, i) => <button key={i} type="button" aria-label={`Slide ${i + 1}`} aria-current={i === now || undefined} onClick={() => go(i)} />)}</div>}
    </section>
  );
}
