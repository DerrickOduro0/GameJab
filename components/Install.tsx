"use client";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Registers the service worker and offers to put GameJab on the home screen.
export default function Install() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "ready" | "iphone">("hidden");
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register(process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev").catch(() => {});
    if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return;
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isApple) setMode("iphone");
    const offer = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); setMode("ready"); };
    const hide = () => setMode("hidden");
    addEventListener("beforeinstallprompt", offer);
    addEventListener("appinstalled", hide);
    return () => { removeEventListener("beforeinstallprompt", offer); removeEventListener("appinstalled", hide); };
  }, []);

  if (mode === "hidden") return null;
  return (
    <section className="install" aria-label="Install the app">
      <img src="/icons/icon-192.png" alt="" width={48} height={48} />
      <div>
        <h3>Get GameJab on your phone</h3>
        {steps
          ? <ol><li>Tap the Share button in your browser.</li><li>Choose “Add to Home Screen”.</li><li>Tap Add.</li></ol>
          : <p>Brackets and live scores, one tap from your home screen.</p>}
      </div>
      {!steps && <button type="button" className="btn" onClick={async () => {
        if (mode === "iphone") return setSteps(true);
        await event?.prompt();
        if ((await event?.userChoice)?.outcome === "accepted") setMode("hidden");
      }}>Install</button>}
    </section>
  );
}
