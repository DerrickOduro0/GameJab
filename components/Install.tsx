"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Share } from "./Live";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Phone = "iphone" | "android" | "computer";
type Where = { phone: Phone; inside: boolean; installed: boolean; offer: InstallEvent | null };
// The browser makes its offer once, soon after the page opens, so it's kept here for whichever button needs it.
let now: Where | null = null;
const listeners = new Set<() => void>();
const set = (next: Partial<Where>) => { now = { ...now!, ...next }; for (const f of listeners) f(); };
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const useWhere = () => useSyncExternalStore(listen, () => now, () => null);

// Sits in the layout: registers the service worker and notes what kind of phone this is.
export function InstallWatch() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register(process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev").catch(() => {});
    const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    set({ phone: apple ? "iphone" : /Android/.test(ua) ? "android" : "computer", inside: /FBAN|FBAV|Instagram|TikTok|musical_ly|Bytedance|Snapchat|; wv\)/i.test(ua), offer: now?.offer ?? null,
      installed: matchMedia("(display-mode: standalone)").matches || Boolean((navigator as { standalone?: boolean }).standalone) });
    const offer = (e: Event) => { e.preventDefault(); set({ offer: e as InstallEvent }); };
    const done = () => set({ installed: true, offer: null });
    addEventListener("beforeinstallprompt", offer); addEventListener("appinstalled", done);
    return () => { removeEventListener("beforeinstallprompt", offer); removeEventListener("appinstalled", done); };
  }, []);
  return null;
}
async function install(offer: InstallEvent) {
  await offer.prompt();
  const { outcome } = await offer.userChoice;
  set({ offer: null, ...(outcome === "accepted" ? { installed: true } : {}) }); // an offer only works once
}

// One line on the home page, until it's installed or closed. Closing it hides it for two weeks.
export function InstallStrip() {
  const w = useWhere(), [closed, setClosed] = useState(true);
  useEffect(() => { try { setClosed(Number(localStorage.getItem("app-later")) > Date.now()); } catch { setClosed(false); } }, []);
  if (!w || w.installed || closed || (w.phone === "computer" && !w.offer)) return null;
  const words = <><img src="/icons/icon-192.png" alt="" width={36} height={36} /><span><b>Get the app</b><small>{w.phone === "iphone" ? "iPhones need it for match alerts" : "Match alerts, one tap from your home screen"}</small></span><i>{w.offer ? "Install" : "Show me"}</i></>;
  return (
    <div className="getapp">
      {w.offer ? <button type="button" className="card strip" onClick={() => install(w.offer!)}>{words}</button> : <Link className="card strip" href="/app">{words}</Link>}
      <button type="button" className="later" aria-label="Hide this" onClick={() => { setClosed(true); try { localStorage.setItem("app-later", String(Date.now() + 14 * 86_400_000)); } catch {} }}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </div>
  );
}

// A drawing of the bar at the bottom of Safari, older and newer, with the button to tap in yellow.
const SafariBar = () => <div className="bars">
  <figure><svg viewBox="0 0 220 44" role="img" aria-label="Older iPhones: the share button is in the middle of the bottom bar"><rect width="220" height="44" rx="10" /><path d="M30 15l-7 7 7 7M66 15l7 7-7 7M150 15h7a4 4 0 0 1 4 4v11h-7a4 4 0 0 0-4-4zM172 15h-7a4 4 0 0 0-4 4v11M192 19h12v12h-12zM196 19v-4h12v12h-4" /><g className="hit"><circle cx="110" cy="22" r="17" /><path d="M110 26V13M106 17l4-4 4 4M105 20h-3v11h16V20h-3" /></g></svg><figcaption>Most iPhones</figcaption></figure>
  <figure><svg viewBox="0 0 220 44" role="img" aria-label="Newest iPhones: tap the three dots at the bottom right, then Share"><rect x="40" width="136" height="44" rx="22" /><circle cx="18" cy="22" r="16" className="round" /><path d="M21 15l-7 7 7 7M70 22h76" /><g className="hit"><circle cx="200" cy="22" r="17" /><path d="M192 22h.01M200 22h.01M208 22h.01" /></g></svg><figcaption>Newest iPhones: the dots, then Share</figcaption></figure>
</div>;
const S = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
const SHARE = "M12 15V4M8 7.500L12 3.500l4 4M7 11H5.500v9.500h13V11H17", ADD = "M4.500 4.500h15v15h-15zM12 8.500v7M8.500 12h7", DOTS = "M12 5.500h.01M12 12h.01M12 18.500h.01", OK = "M5 12.500l4.500 4.500L19 7.500", DOWN = "M12 4v11M7.500 11L12 15.500 16.500 11M5 20h14";
const STEPS: Record<"iphone" | "android", [string, string, string][]> = {
  iphone: [
    [SHARE, "Tap the Share button", "It's the square with an arrow, at the bottom of Safari."],
    [ADD, "Tap “Add to Home Screen”", "Scroll down the list to find it. On some iPhones it's under “View more”."],
    [OK, "Tap Add", "GameJab is now on your home screen. Open it from there and turn on alerts."],
  ],
  android: [
    [DOTS, "Tap the three dots", "They're at the top right in Chrome."],
    [DOWN, "Tap “Add to Home screen” or “Install app”", "The words depend on your phone. If it asks, choose Install."],
    [OK, "Tap Install", "GameJab is now with your other apps. Open it from there and turn on alerts."],
  ],
};

// The page to send to anyone who can't find it.
export function InstallHelp({ url }: { url: string }) {
  const w = useWhere(), [pick, setPick] = useState<"iphone" | "android" | null>(null);
  const kind = pick ?? (w?.phone === "android" ? "android" : "iphone");
  if (w?.installed && !pick) return <div className="card"><h3>You have the app</h3><p>This is it. Send this page to a friend who wants it too.</p><Share title="Get the GameJab app" path="/app" className="btn" label="Share this page" /></div>;
  return <>
    {kind === "iphone" && <p className="tip">Apple doesn&apos;t let websites show an install button on iPhones, so you add it yourself. It takes about 10 seconds.</p>}
    {w?.inside && <p className="tip">You opened this inside another app, which can&apos;t install it. Open {url.replace(/^https?:\/\//, "")} in {w.phone === "iphone" ? "Safari" : "Chrome"} first.</p>}
    {w?.offer && <div className="card"><h3>Your phone is ready</h3><p>One tap and it&apos;s done. No app store needed.</p><button type="button" className="btn" onClick={() => install(w.offer!)}>Install GameJab</button></div>}
    <div className="halves">{(["iphone", "android"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setPick(k)}>{k === "iphone" ? "iPhone" : "Android"}</button>)}</div>
    <ol className="appsteps">{STEPS[kind].map(([d, t, more]) => <li key={t}><S d={d} /><div><h3>{t}</h3><p>{more}</p>{d === SHARE && <SafariBar />}</div></li>)}</ol>
    <div className="acts"><Share title="Get the GameJab app" path="/app" className="btn line" label="Send this to a friend" /></div>
  </>;
}
