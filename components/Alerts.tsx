"use client";
import { useEffect, useState } from "react";
import { removeDevice, saveDevice } from "@/app/actions/alerts";

const FLAG = "gamejab-alerts"; // remembers who turned alerts on here
const flag = { get: () => { try { return localStorage.getItem(FLAG); } catch { return null; } }, set: (v: string | null) => { try { if (v) localStorage.setItem(FLAG, v); else localStorage.removeItem(FLAG); } catch {} } };
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

// Re-links this phone after a new sign-in, but only for the person who turned alerts on.
export function AlertSync({ username }: { username: string }) {
  useEffect(() => {
    if (!supported() || Notification.permission !== "granted" || flag.get() !== username) return;
    current().then((sub) => sub && saveDevice(sub.toJSON() as never, false)).catch(() => {});
  }, [username]);
  return null;
}

function useAlerts(username: string, publicKey: string) {
  const [state, setState] = useState<"loading" | "off" | "on" | "blocked" | "iphone" | "none" | "busy">("loading");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!supported()) {
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      return setState(apple ? "iphone" : "none");
    }
    if (Notification.permission === "denied") return setState("blocked");
    setState(flag.get() === username && Notification.permission === "granted" ? "on" : "off");
  }, [username]);

  async function turnOn() {
    setState("busy"); setNote("");
    try {
      const answer = await Notification.requestPermission();
      if (answer !== "granted") return setState(answer === "denied" ? "blocked" : "off");
      const { pushManager } = await navigator.serviceWorker.ready;
      await (await pushManager.getSubscription())?.unsubscribe(); // start clean on a shared phone
      const sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      const saved = await saveDevice(sub.toJSON() as never, true);
      if (!saved?.ok) throw new Error(saved?.message);
      flag.set(username);
      setState("on");
    } catch (error) { setNote((error as Error).message || "That didn't work. Try again."); setState("off"); }
  }
  async function turnOff() {
    setState("busy");
    try { const sub = await current(); if (sub) { await removeDevice(sub.endpoint); await sub.unsubscribe(); } } catch {}
    flag.set(null);
    setState("off");
  }

  return { state, note, turnOn, turnOff };
}

const IPHONE = "On iPhone, add GameJab to your Home Screen first: tap Share, then “Add to Home Screen”. Open it from there and turn alerts on.";

// Shown right when alerts matter, such as just after joining a cup. It's gone once they're on.
export function AlertNudge({ username, publicKey, why }: { username: string; publicKey: string; why: string }) {
  const { state, note, turnOn } = useAlerts(username, publicKey), [was, setWas] = useState(false);
  if (state === "on") return was ? <p className="nudge good">Alerts are on for this phone.</p> : null;
  if (state !== "off" && state !== "busy" && state !== "iphone") return null;
  return <div className="nudge"><p><b>Turn on phone alerts {why}.</b>{state === "iphone" && ` ${IPHONE}`}</p>{note && <p className="msg bad" role="status">{note}</p>}{state !== "iphone" && <button type="button" className="btn small" disabled={state === "busy"} onClick={() => { setWas(true); turnOn(); }}>{state === "busy" ? "One moment…" : "Turn on alerts"}</button>}</div>;
}

export default function Alerts({ username, publicKey }: { username: string; publicKey: string }) {
  const { state, note, turnOn, turnOff } = useAlerts(username, publicKey);
  const text = {
    loading: "", busy: "One moment…", off: "Get an alert on this device when your match is close, a score needs you, or someone writes in your cups or replies to you.",
    on: "Alerts are on for this device.", blocked: "Alerts are blocked for this site. Allow notifications for it in your browser or phone settings, then come back.",
    iphone: IPHONE, none: "This browser can't show alerts. Try Chrome, Edge, Firefox or Safari.",
  }[state];
  return (
    <div className="card alerts"><h3>Phone alerts</h3><p>{text}</p>{note && <p className="msg bad" role="status">{note}</p>}
      {state === "off" && <button className="btn" onClick={turnOn}>Turn on alerts</button>}{state === "on" && <button className="btn small line" onClick={turnOff}>Turn off</button>}</div>
  );
}
