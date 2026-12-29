"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Asks the server for fresh scores while the page is on screen.
export function LiveRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(check, seconds * 1000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [router, seconds]);
  return null;
}

export function Countdown({ to, late = "Kick-off is due", label = "Time to kick-off", line = false }: { to: string; late?: string; label?: string; line?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  const left = now === null ? null : Math.floor((new Date(to).getTime() - now) / 1000);
  if (left !== null && left <= 0) return <p className="count-late">{late}</p>;
  const parts = left === null ? ["–", "–", "–", "–"]
    : [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  if (line) { // one short line instead of four boxes
    const [d, h, m] = parts;
    return <p className="left" role="timer" aria-label={label}>{left === null ? "…" : Number(d) ? `${d} ${d === 1 ? "day" : "days"} ${h} ${h === 1 ? "hour" : "hours"} left` : Number(h) ? `${h} ${h === 1 ? "hour" : "hours"} ${m} min left` : `${m} min left`}</p>;
  }
  return (
    <dl className="count" role="timer" aria-label={label}>
      {["days", "hrs", "min", "sec"].map((unit, i) => <div key={unit}><dd>{String(parts[i]).padStart(2, "0")}</dd><dt>{unit}</dt></div>)}
    </dl>
  );
}

export function Share({ title, path, className = "btn ghost", label = "Share" }: { title: string; path?: string; className?: string; label?: string }) {
  const [note, setNote] = useState(label);
  return (
    <button type="button" className={className} onClick={async () => {
      const url = path ? location.origin + path : location.href.split("#")[0];
      try {
        if (navigator.share) return await navigator.share({ title, url });
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
        setTimeout(() => setNote(label), 2500);
      } catch {}
    }}>{note}</button>
  );
}
