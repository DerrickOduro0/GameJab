"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { editMessage, pinMessage, say, seen, votePoll } from "@/app/actions/chat";
import { deleteComment, react, report } from "@/app/actions/community";
import { setMute, setRemoved } from "@/app/actions/moderation";
import { REASONS } from "@/lib/reasons";
import type { Look } from "@/lib/look";
import { EDIT_MINUTES, type Msg, type Person, type Room, type RoomData, type Poll, type Voice } from "@/lib/rooms";
import { isSticker, REACTIONS, STICKERS, type Reacted, type Reaction, type StickerKey } from "@/lib/stickers";
import { Avatar } from "./Avatar";
import Sticker from "./Sticker";
import { picUrl, type Pic } from "@/lib/pictures";
import { PictureProblem, shrink, type Shrunk } from "@/lib/shrink";
import Zoom from "./Zoom";
import PollForm from "./PollForm";
import Mic from "./Mic";
import VoiceNote from "./VoiceNote";
import type { Recorded } from "@/lib/recorder";

type Mine = { id: number; name: string; look: Look | null };
const PULL = 52; // how far a message has to be pulled before letting go answers it
const onlyEmoji = (t: string) => t.length < 24 && /^(?:\p{Extended_Pictographic}[\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]*\s?){1,6}$/u.test(t);
type Waiting = { key: number; text: string; shot: Shrunk | null; sticker: StickerKey | null; voice?: Recorded | null; quote: Msg["quote"]; error?: string; sent?: number };
const ICON = { plus: "M12 5v14M5 12h14", poll: "M5 20V10M12 20V4M19 20v-7", pin: "M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6", pen: "M5 19l1-4L16 5l3 3L9 18z", photo: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01", send: "M3 4l18 8-18 8 3-8zM6 12h8", face: "M12 3a9 9 0 1 0 9 9h-5a4 4 0 0 1-4-4zM14 3.300V8a2 2 0 0 0 2 2h4.700zM8.500 10.500v1M15.500 13.500c-1 2-5 2.500-7 .5", x: "M6 6l12 12M18 6L6 18", dots: "M5 12h.01M12 12h.01M19 12h.01", back: "M15 5l-7 7 7 7", reply: "M10 6L4 12l6 6M4 12h10a6 6 0 0 1 6 6v1", down: "M12 5v14M6 13l6 6 6-6" };
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
const Names = ({ text }: { text: string }) => <>{text.split(/((?<![\w.-])@[a-z0-9_.-]{3,30})/i).map((t, i) => (i % 2 ? <b key={i} className="at">{t}</b> : t))}</>;
const swap = (list: Reacted, pick: Reaction): Reacted => {
  const had = list.find((r) => r.mine)?.kind, rest = list.map((r) => (r.mine ? { ...r, n: r.n - 1, mine: false } : r)).filter((r) => r.n > 0);
  if (had === pick) return rest;
  return rest.some((r) => r.kind === pick) ? rest.map((r) => (r.kind === pick ? { ...r, n: r.n + 1, mine: true } : r)) : [...rest, { kind: pick, n: 1, mine: true }];
};

export default function Chat({ room, first, readTo, me, staff, path, empty, zone, inline, title }: { title: string; inline: boolean; room: Room; first: RoomData; readTo: number; me: Mine | null; staff: boolean; path: string; empty: string; zone: string }) {
  const [data, setData] = useState(first);
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [quote, setQuote] = useState<Msg | null>(null), [open, setOpen] = useState<Msg | null>(null), [why, setWhy] = useState(false), [note, setNote] = useState("");
  const [tray, setTray] = useState(false), [text, setText] = useState(""), [below, setBelow] = useState(0), [typing, setTyping] = useState(false);
  const [shot, setShot] = useState<Shrunk | null>(null), [busy, setBusy] = useState(false), [oops, setOops] = useState(""), [away, setAway] = useState(false), [asking, setAsking] = useState(false), [editing, setEditing] = useState<Msg | null>(null), [tip, setTip] = useState(false), [zoom, setZoom] = useState<string | null>(null);
  const files = useRef<HTMLInputElement>(null), mineUrls = useRef(new Map<number, string>()); // pictures sent from here show at once, without being fetched again
  const frame = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), input = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDialogElement>(null);
  const now = useRef(data), bottom = useRef(true), hold = useRef<ReturnType<typeof setTimeout>>(undefined), opened = useRef(0), keep = useRef<number | null>(null), key = useRef(0), read = useRef(readTo);
  const commit = useCallback((next: RoomData) => { now.current = next; setData(next); }, []);
  // Where they stopped reading, fixed for this visit.
  const [line] = useState(() => (readTo ? first.msgs.find((m) => m.id > readTo && m.by !== me?.id)?.id : undefined));
  const clock = useMemo(() => new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), [zone]);
  const dayOf = useMemo(() => { const f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short" }); return (d: Date) => f.format(d); }, [zone]);
  const named = (day: string) => (day === dayOf(new Date()) ? "Today" : day === dayOf(new Date(Date.now() - 86_400_000)) ? "Yesterday" : day);

  const down = useCallback((smooth = false) => { const e = list.current; if (e) e.scrollTo({ top: e.scrollHeight, behavior: smooth ? "smooth" : "instant" }); }, []);
  const centre = useCallback((e: HTMLElement | null) => { const l = list.current; if (e && l) l.scrollTop = e.offsetTop - (l.clientHeight - e.offsetHeight) / 2; }, []);
  const markSeen = useCallback(() => {
    const last = now.current.msgs.at(-1)?.id;
    if (!me || !last || last <= read.current || document.visibilityState !== "visible" || !bottom.current) return;
    read.current = last;
    seen(room, last).catch(() => {});
  }, [me, room]);

  // Asks for anything new. The latest messages replace the ones here, and older ones stay.
  // Two answers can arrive out of order, so one that's older than what is showing is thrown away.
  const load = useCallback(async () => {
    const r = await fetch(`/api/rooms/${room}?v=${now.current.v}`, { cache: "no-store" }).catch(() => null);
    if (r?.status === 200) {
      const fresh: RoomData = await r.json();
      const old = now.current;
      if (fresh.v < old.v) return true;
      const from = fresh.msgs[0]?.id ?? Infinity, last = old.msgs.at(-1)?.id ?? 0;
      const added = fresh.msgs.filter((m) => m.id > last && m.by !== me?.id).length;
      const kept = fresh.more ? old.msgs.filter((m) => m.id < from) : [];
      commit({ ...fresh, msgs: [...kept, ...fresh.msgs], people: { ...old.people, ...fresh.people }, more: kept.length ? old.more : fresh.more });
      if (!bottom.current && added) setBelow((n) => n + added);
    }
    return r !== null;
  }, [room, me?.id, commit]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, active = Date.now(), off = false;
    const tick = async () => {
      clearTimeout(timer);
      if (off) return;
      if (document.visibilityState === "visible") await load();
      if (!off) timer = setTimeout(tick, Date.now() - active < 120_000 ? 3000 : 12_000);
    };
    const wake = () => { active = Date.now(); if (document.visibilityState === "visible") tick(); };
    const touch = () => { active = Date.now(); };
    timer = setTimeout(tick, 3000);
    document.addEventListener("visibilitychange", wake); window.addEventListener("pointerdown", touch); window.addEventListener("keydown", touch);
    return () => { off = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); window.removeEventListener("pointerdown", touch); window.removeEventListener("keydown", touch); };
  }, [load]);

  // Shows one message, fetching older ones if it isn't here yet.
  const jump = useCallback(async (id: number) => {
    for (let tries = 0; tries < 8 && !now.current.msgs.some((m) => m.id === id) && now.current.more; tries++) if (!(await older())) break;
    requestAnimationFrame(() => {
      const e = document.getElementById(`c${id}`);
      if (!e) return;
      centre(e);
      if (inline) frame.current?.scrollIntoView({ block: "center" });
      e.classList.remove("flash"); void e.offsetWidth; e.classList.add("flash");
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function older() {
    const start = now.current.msgs[0]?.id;
    if (!start) return false;
    const r = await fetch(`/api/rooms/${room}?before=${start}`, { cache: "no-store" }).catch(() => null);
    if (r?.status !== 200) return false;
    const page: RoomData = await r.json();
    keep.current = list.current!.scrollHeight - list.current!.scrollTop;
    const next = { ...now.current, msgs: [...page.msgs, ...now.current.msgs.filter((m) => m.id >= start)], people: { ...page.people, ...now.current.people }, more: page.more };
    commit(next);
    return true;
  }

  // First view: the message a notification points at, then the unread line, then the newest.
  useLayoutEffect(() => {
    const id = Number(/^#c(\d+)$/.exec(location.hash)?.[1]);
    if (id) { bottom.current = false; jump(id); }
    else if (line) { centre(document.getElementById("unread")); const e = list.current!; bottom.current = e.scrollHeight - e.scrollTop - e.clientHeight < 60; }
    else down();
    const again = () => { const x = Number(/^#c(\d+)$/.exec(location.hash)?.[1]); if (x) jump(x); };
    window.addEventListener("hashchange", again);
    return () => window.removeEventListener("hashchange", again);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A sent message stays on screen until the real one takes its place.
  useEffect(() => { setWaiting((w) => (w.some((x) => x.sent && data.msgs.some((m) => m.id === x.sent)) ? w.filter((x) => !x.sent || !data.msgs.some((m) => m.id === x.sent)) : w)); }, [data]);
  const unsent = waiting.filter((w) => !w.sent || !data.msgs.some((m) => m.id === w.sent));
  useLayoutEffect(() => {
    if (keep.current !== null) { list.current!.scrollTop = list.current!.scrollHeight - keep.current; keep.current = null; }
    else if (bottom.current) down();
    markSeen();
  }, [data, waiting, down, markSeen]);

  // The chat fills the screen between the tabs and the menu. On a phone it takes the whole screen while someone is
  // typing, and stays exactly as tall as the part the keyboard leaves free. It never guesses whether the keyboard is up.
  useEffect(() => {
    const view = window.visualViewport;
    let frameId = 0;
    const fit = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const e = frame.current;
        if (!e) return;
        if (typing) { e.style.height = `${view?.height ?? window.innerHeight}px`; e.style.top = `${view?.offsetTop ?? 0}px`; }
        else {
          e.style.top = "";
          const nav = document.querySelector<HTMLElement>(".nav"), foot = nav && getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0;
          e.style.height = inline ? "" : `${Math.max(280, window.innerHeight - (e.getBoundingClientRect().top + window.scrollY) - foot)}px`;
        }
        if (bottom.current) down();
      });
    };
    fit();
    document.documentElement.classList.toggle("chat-typing", typing);
    view?.addEventListener("resize", fit); view?.addEventListener("scroll", fit); window.addEventListener("resize", fit);
    return () => { cancelAnimationFrame(frameId); document.documentElement.classList.remove("chat-typing"); view?.removeEventListener("resize", fit); view?.removeEventListener("scroll", fit); window.removeEventListener("resize", fit); };
  }, [down, inline, typing]);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const enter = () => { clearTimeout(leaving.current); setTray(false); if (matchMedia("(pointer: coarse)").matches) setTyping(true); };
  // A short wait, so moving between the box and its buttons doesn't make the screen jump.
  const leave = () => { clearTimeout(leaving.current); leaving.current = setTimeout(() => { if (document.activeElement !== input.current) setTyping(false); }, 180); };
  const stay = { onPointerDown: (e: PointerEvent) => e.preventDefault(), onMouseDown: (e: MouseEvent) => e.preventDefault() }; // keeps the keyboard up

  // The box isn't an ordinary text box, because phones only let the keyboard put GIFs and stickers into this kind.
  const write = (t: string) => {
    const e = input.current;
    if (!e) return;
    e.textContent = t; setText(t);
    if (document.activeElement === e) { const s = getSelection(); s?.selectAllChildren(e); s?.collapseToEnd(); }
  };
  async function pick(source: Blob | undefined | null, asIs = false) {
    if (files.current) files.current.value = "";
    if (!source) return;
    setOops(""); setBusy(true);
    try { setShot(await shrink(source, asIs)); } catch (e) { setOops(e instanceof PictureProblem ? e.message : "That picture couldn't be read. Try another."); }
    setBusy(false);
  }
  function typed() {
    const e = input.current!, images = [...e.querySelectorAll("img")];
    if (images.length) {
      const src = images[0].src;
      for (const i of images) i.remove();
      fetch(src).then((r) => r.blob()).then((b) => pick(b, true)).catch(() => setOops("That one can't be sent here. Try another."));
    }
    const t = e.innerText.replace(/\u00a0/g, " ").replace(/\n$/, "");
    if (!t.trim() && !t.includes("\n")) e.querySelectorAll("br").forEach((b) => b.remove());
    setText(t);
  }
  // Half-written words are still here after a look at another page, and the two gestures are explained once.
  useEffect(() => {
    if (!me) return;
    try {
      const draft = sessionStorage.getItem(`draft:${room}`);
      if (draft) write(draft);
      if (matchMedia("(pointer: coarse)").matches && now.current.msgs.length && !localStorage.getItem("chat-tip")) { localStorage.setItem("chat-tip", "1"); setTip(true); }
    } catch {}
    const t = setTimeout(() => setTip(false), 9000);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; return; } try { if (text) sessionStorage.setItem(`draft:${room}`, text); else sessionStorage.removeItem(`draft:${room}`); } catch {} }, [text, room]);
  const image = (d: DataTransfer) => [...d.files].find((f) => f.type.startsWith("image/"));

  async function send(what: { text: string; sticker: StickerKey | null; shot: Shrunk | null; voice?: Recorded | null }, q: Msg["quote"], old?: number) {
    const k = old ?? ++key.current;
    bottom.current = true; setBelow(0);
    setWaiting((w) => (old ? w.map((x) => (x.key === old ? { ...x, error: undefined } : x)) : [...w, { key: k, ...what, quote: q }]));
    let form: FormData | undefined;
    if (what.shot) { form = new FormData(); form.set("full", what.shot.full); if (what.shot.small) form.set("small", what.shot.small); }
    if (what.voice) { form = new FormData(); form.set("voice", what.voice.file); form.set("seconds", String(what.voice.seconds)); form.set("wave", what.voice.wave); }
    const r = await say(room, { text: what.text, sticker: what.sticker ?? undefined, quote: q?.id }, form).catch(() => ({ ok: false as const, message: "No connection." }));
    if (r?.ok) { const url = what.shot?.url ?? what.voice?.url; if (url) mineUrls.current.set(r.id, url); setWaiting((w) => w.map((x) => (x.key === k ? { ...x, sent: r.id } : x))); await load(); } else setWaiting((w) => w.map((x) => (x.key === k ? { ...x, error: r?.message ?? "It didn't send." } : x)));
  }
  const stopEditing = () => { setEditing(null); write(""); setOops(""); };
  const edit = (m: Msg) => { setQuote(null); setShot(null); setEditing(m); write(m.text); input.current?.focus(); write(m.text); };
  const vote = (m: Msg, i: number) => {
    if (Date.now() - opened.current < 700) return; // a long press or a swipe that ended here
    if (!me) return location.assign(`/login?next=${encodeURIComponent(path)}`);
    const was = m.poll!.mine, mine = was === i ? null : i;
    commit({ ...now.current, msgs: now.current.msgs.map((x) => (x.id === m.id ? { ...x, poll: { mine, options: m.poll!.options.map((o, j) => ({ ...o, n: o.n - Number(j === was) + Number(j === mine) })) } } : x)) });
    votePoll(m.id, i).catch(() => null).then((r) => { if (!r?.ok) setOops(r?.message ?? "Your vote didn't go through."); load(); });
  };
  const asQuote = (m: Msg | null): Msg["quote"] => m && { id: m.id, by: data.people[m.by ?? 0]?.name ?? null, text: isSticker(m.sticker) ? `Sticker: ${STICKERS[m.sticker]}` : m.text.slice(0, 90) || (m.spoken ? "Voice note" : "Picture") };
  function submit() {
    const t = text.trim();
    if ((!t && !shot) || busy) return;
    if (editing) {
      const id = editing.id, was = editing.text;
      stopEditing();
      if (t === was) return;
      const swapText = (x: string, e: boolean) => commit({ ...now.current, msgs: now.current.msgs.map((m) => (m.id === id ? { ...m, text: x, edited: e } : m)) });
      swapText(t, true);
      editMessage(id, t).catch(() => ({ ok: false, message: "No connection." })).then((r) => { if (r.ok) load(); else { swapText(was, editing.edited); setOops(r.message); } });
      return;
    }
    send({ text: t, sticker: null, shot }, asQuote(quote));
    write(""); setShot(null); setOops(""); setQuote(null); if (t) input.current?.focus();
  }

  const show = (m: Msg) => { setOpen(m); setWhy(false); setNote(""); opened.current = Date.now(); if (!sheet.current?.open) sheet.current?.showModal(); };
  const shut = () => sheet.current?.close();
  // Pulling a message to the right answers it, and two quick taps love it. The row is moved directly, so it follows the finger.
  const pull = useRef<{ x: number; y: number; row: HTMLElement; on: boolean; far: number } | null>(null), tapped = useRef({ id: 0, at: 0 });
  const reply = (m: Msg) => { if (editing) stopEditing(); setQuote(m); input.current?.focus(); };
  const rest = () => {
    const p = pull.current;
    pull.current = null;
    if (!p?.on) return 0;
    opened.current = Date.now(); // so letting go over a picture doesn't open it
    p.row.classList.remove("pulling"); p.row.style.transform = ""; p.row.style.removeProperty("--pull");
    return p.far;
  };
  const swipe = (m: Msg) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (me && e.pointerType === "touch" && e.isPrimary && e.clientX > 24) pull.current = { x: e.clientX, y: e.clientY, row: e.currentTarget, on: false, far: 0 }; },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = pull.current;
      if (!p) return;
      const x = e.clientX - p.x, y = Math.abs(e.clientY - p.y);
      if (!p.on) {
        if (x < -12 || (y > 12 && y > x)) { pull.current = null; return; }
        if (x < 12 || x < y * 1.4) return;
        p.on = true; clearTimeout(hold.current); p.row.classList.add("pulling"); p.row.setPointerCapture(e.pointerId);
      }
      const far = Math.max(0, Math.min(84, (x - 12) * 0.85));
      if (far >= PULL && p.far < PULL) navigator.vibrate?.(10);
      p.far = far;
      p.row.style.transform = `translateX(${far}px)`; p.row.style.setProperty("--pull", String(Math.min(1, far / PULL)));
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const swiped = pull.current?.on, far = rest();
      if (swiped) { if (far >= PULL) reply(m); return; }
      if (!me || e.pointerType !== "touch" || (e.target as HTMLElement).closest("a,button") || !(e.target as HTMLElement).closest(".bubble") || Date.now() - opened.current < 700) return;
      const twice = tapped.current.id === m.id && Date.now() - tapped.current.at < 320;
      tapped.current = { id: twice ? 0 : m.id, at: Date.now() };
      if (twice && !m.reactions.some((r) => r.mine && r.kind === "love")) act(m, "love");
    },
    onPointerCancel: () => { rest(); },
  });
  const press = (m: Msg) => ({
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); clearTimeout(hold.current); show(m); },
    onPointerDown: (e: PointerEvent) => { if (e.pointerType === "touch") hold.current = setTimeout(() => { navigator.vibrate?.(12); show(m); }, 420); },
    onPointerMove: (e: PointerEvent) => { if (Math.abs(e.movementY) + Math.abs(e.movementX) > 6) clearTimeout(hold.current); },
    onPointerUp: () => clearTimeout(hold.current), onPointerCancel: () => clearTimeout(hold.current),
  });
  const act = (m: Msg, pick: Reaction) => {
    shut();
    if (!me) return location.assign(`/login?next=${encodeURIComponent(path)}`);
    commit({ ...now.current, msgs: now.current.msgs.map((x) => (x.id === m.id ? { ...x, reactions: swap(x.reactions, pick) } : x)) });
    react("comment", m.id, pick, path).then(() => load());
  };
  const then = async (run: Promise<{ ok: boolean; message: string } | null>) => { const r = await run; if (r?.ok) { shut(); load(); } else setNote(r?.message ?? "That didn't work."); return r; };

  // Typing @ offers the names of people in this chat.
  const half = /(?:^|\s)@([a-z0-9_.-]{0,30})$/i.exec(text)?.[1]?.toLowerCase();
  const offers = half === undefined ? [] : Object.values(data.people).map((p) => p.name).filter((n) => n !== me?.name && n.startsWith(half) && n !== half).slice(0, 4);

  const bubble = (m: { id?: number; text: string; sticker: string | null; quote: Msg["quote"]; pic?: Pic | null; shot?: Shrunk | null; poll?: Poll | null; edited?: boolean; voice?: Recorded | Voice | null; spoken?: boolean }, stamp: string) => { const local = m.shot?.url ?? mineUrls.current.get(m.id ?? 0), p = m.pic ?? m.shot; return <>
    {m.quote && <button type="button" className="quote" onClick={() => { if (Date.now() - opened.current > 700) jump(m.quote!.id); }}>{m.quote.by && <b>{m.quote.by}</b>}<span>{m.quote.text}</span></button>}
    {p && <button type="button" className="pic" aria-label="Open the picture" style={{ aspectRatio: `${p.w} / ${p.h}`, width: Math.round(Math.max(130, Math.min(250, (300 * p.w) / p.h))) }} onClick={() => { if (Date.now() - opened.current > 700) setZoom(local ?? picUrl(m.pic!.id)); }}>
      <img src={local ?? picUrl(m.pic!.id, true)} alt="" draggable={false} /></button>}
    {m.voice && <VoiceNote url={"url" in m.voice ? m.voice.url : mineUrls.current.get(m.id!) ?? picUrl(m.voice.id)} seconds={m.voice.seconds} wave={m.voice.wave} ready={() => Date.now() - opened.current > 700} />}
    {m.voice ? null : isSticker(m.sticker) ? <Sticker name={m.sticker} size={112} /> : m.text ? <p className={onlyEmoji(m.text) ? "emoji" : undefined}><Names text={m.text} /></p> : !p && <p className="faded">{m.spoken ? "Voice note cleared" : "Picture cleared"}</p>}
    {m.poll && (() => { const all = m.poll.options.reduce((n, o) => n + o.n, 0); return <div className="poll">{m.poll.options.map((o, i) => <button key={i} type="button" aria-pressed={m.poll!.mine === i} onClick={() => vote(m as Msg, i)}><i style={{ width: `${all ? (o.n / all) * 100 : 0}%` }} /><span>{o.text}</span><b>{o.n}</b></button>)}<small>{all === 1 ? "1 vote" : `${all} votes`}</small></div>; })()}
    <time>{m.edited && "edited "}{stamp}</time></>; };

  let day = "", by: number | null | undefined, last = 0;
  return (
    <div className={`room${inline ? " inline-room" : ""}${typing ? " typing" : ""}`} ref={frame}>
      {typing && <div className="typing-bar"><button type="button" onClick={() => { input.current?.blur(); setTyping(false); }}><Icon d={ICON.back} />{title}</button></div>}
      {data.pinned && <button type="button" className="pinned" onClick={() => jump(data.pinned!.id)}><Icon d={ICON.pin} /><span>{data.pinned.by && <b>{data.pinned.by} </b>}{data.pinned.text}</span></button>}
      <div className="log-list" ref={list} role="log" aria-label="Messages" tabIndex={0} onScroll={(e) => {
        const t = e.currentTarget;
        bottom.current = t.scrollHeight - t.scrollTop - t.clientHeight < 60;
        clearTimeout(hold.current);
        setAway(t.scrollHeight - t.scrollTop - t.clientHeight > 400);
        if (bottom.current) { if (below) setBelow(0); markSeen(); }
      }}>
        {data.more && <button type="button" className="btn small line earlier" onClick={older}>Earlier messages</button>}
        {!data.msgs.length && !waiting.length && <p className="empty">{empty}</p>}
        {data.msgs.map((m) => {
          const at = new Date(m.at), d = dayOf(at), who: Person | undefined = data.people[m.by ?? 0], mine = me !== null && m.by === me.id;
          const newDay = d !== day, cont = !newDay && m.by === by && at.getTime() - last < 300_000 && m.id !== line;
          day = d; by = m.by; last = at.getTime();
          return (
            <Fragment key={m.id}>
              {newDay && <p className="day-line" suppressHydrationWarning>{named(d)}</p>}
              {m.id === line && <p className="unread-line" id="unread">New messages</p>}
              <div id={`c${m.id}`} className={`msg-row${mine ? " mine" : ""}${cont ? " cont" : ""}`} {...swipe(m)}>
                {me && <i className="pull" aria-hidden><Icon d={ICON.reply} /></i>}
                {!mine && (cont ? <i className="gap" /> : who ? <Link href={`/players/${who.name}`} aria-label={`${who.name}'s profile`}><Avatar name={who.name} look={who.look} size={30} /></Link> : <i className="gap" />)}
                <div className="stack">
                  {!mine && !cont && <p className="from">{who ? <Link href={`/players/${who.name}`}>{who.name}</Link> : "Deleted player"}{who?.flag && <small>holds the flag</small>}{who && who.role !== "player" && <small className="staff-tag">{who.role === "moderator" ? "Moderator" : who.role === "organiser" ? "Organiser" : "Co-organiser"}</small>}</p>}
                  <div className={`bubble${isSticker(m.sticker) ? " bare" : ""}${m.pic ? " withpic" : ""}${m.pic && !m.text ? " only" : ""}${m.poll ? " haspoll" : ""}${m.voice ? " hasvoice" : ""}${m.edited ? " edited" : ""}`} {...press(m)}>{bubble(m, clock.format(at))}</div>
                  {m.reactions.length > 0 && <div className="under">{m.reactions.map((r) => <button key={r.kind} type="button" className="chip" aria-pressed={r.mine} aria-label={`${r.kind}, ${r.n}`} onClick={() => act(m, r.kind)}><span aria-hidden>{REACTIONS[r.kind]}</span>{r.n}</button>)}</div>}
                </div>
                <button type="button" className="dots" aria-label="Message options" onClick={() => show(m)}><Icon d={ICON.dots} /></button>
              </div>
            </Fragment>
          );
        })}
        {unsent.map((w) => <div key={`w${w.key}`} className="msg-row mine"><div className="stack"><div className={`bubble${w.sticker ? " bare" : ""}${w.shot ? " withpic" : ""}${w.shot && !w.text ? " only" : ""}${w.voice ? " hasvoice" : ""}${w.error ? " failed" : " sending"}`}>{bubble(w, w.error ? "" : "Sending…")}</div>
          {w.error && <p className="oops" role="alert">{w.error} <button type="button" onClick={() => send(w, w.quote, w.key)}>Try again</button> <button type="button" onClick={() => { if (!text && !shot) { write(w.text); setShot(w.shot); } setWaiting((a) => a.filter((x) => x.key !== w.key)); }}>{w.text || w.shot ? "Edit" : "Remove"}</button></p>}</div></div>)}
      </div>

      {(below > 0 || away) && <button type="button" className={`newer${below ? "" : " plain"}`} aria-label={below ? undefined : "Go to the newest message"} onClick={() => { setBelow(0); down(true); }}><Icon d={ICON.down} />{below > 0 && `${below} new`}</button>}

      {me ? <form className="say" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {offers.length > 0 && <ul className="offers">{offers.map((n) => <li key={n}><button type="button" {...stay} onClick={() => { write(text.replace(/@[a-z0-9_.-]*$/i, `@${n} `)); input.current?.focus(); }}>@{n}</button></li>)}</ul>}
        {editing && <div className="answering"><span><b>Editing your message</b><small>{editing.text}</small></span><button type="button" aria-label="Stop editing" {...stay} onClick={stopEditing}><Icon d={ICON.x} /></button></div>}
        {quote && <div className="answering"><span><b>{data.people[quote.by ?? 0]?.name ?? "Deleted player"}</b><small>{asQuote(quote)!.text}</small></span><button type="button" aria-label="Stop replying" {...stay} onClick={() => setQuote(null)}><Icon d={ICON.x} /></button></div>}
        {tip && <p className="tip-line">Swipe a message to the right to reply. Tap it twice to love it.</p>}
        {oops && <p className="oops" role="alert">{oops}</p>}
        {(busy || shot) && <div className="holding">
          {shot && !busy ? <img src={shot.url} alt="Your picture" /> : <i />}<span>{busy ? "Getting it ready…" : "Add words if you like, then send"}</span>{shot && !busy && <button type="button" aria-label="Take the picture out" {...stay} onClick={() => setShot(null)}><Icon d={ICON.x} /></button>}</div>}
        <div className="line">
          {!editing && <button type="button" className="tool plus" aria-label="Picture, poll or sticker" aria-expanded={tray} onClick={() => { setTray(!tray); input.current?.blur(); }}><Icon d={ICON.plus} /></button>}
          <input ref={files} type="file" accept="image/*" hidden tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
          <div ref={input} className={`box${text ? "" : " blank"}`} data-hint="Message" role="textbox" aria-multiline aria-label="Message" contentEditable suppressContentEditableWarning enterKeyHint="send" onFocus={enter} onBlur={leave} onInput={typed}
            onPaste={(e) => { e.preventDefault(); const f = image(e.clipboardData); if (f) pick(f, true); else document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(image(e.dataTransfer)); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
          {!text.trim() && !shot && !busy && !editing ? <Mic onStart={() => { setTray(false); setOops(""); }} onProblem={setOops} onSend={(voice) => { send({ text: "", sticker: null, shot: null, voice }, asQuote(quote)); setQuote(null); }} />
            : <button type="submit" className="tool send" aria-label="Send" disabled={(!text.trim() && !shot) || busy} {...stay}><Icon d={ICON.send} /></button>}
        </div>
        {tray && !editing && <div className="tray-box">
          <div className="tray-top"><button type="button" onClick={() => { setTray(false); files.current?.click(); }}><Icon d={ICON.photo} />Picture</button><button type="button" onClick={() => { setTray(false); setAsking(true); }}><Icon d={ICON.poll} />Poll</button></div>
          <ul className="tray" aria-label="Stickers">{(Object.keys(STICKERS) as StickerKey[]).map((k) => <li key={k}><button type="button" title={STICKERS[k]} onClick={() => { setTray(false); send({ text: "", sticker: k, shot: null }, asQuote(quote)); setQuote(null); }}><Sticker name={k} size={62} /></button></li>)}</ul></div>}
      </form> : <div className="say"><Link className="btn" href={`/login?next=${encodeURIComponent(path)}`}>Sign in to chat</Link></div>}

      <PollForm open={asking} onClose={() => setAsking(false)} onAsk={async (q, options) => { const r = await say(room, { text: q, poll: options }).catch(() => null); if (!r?.ok) return r?.message ?? "No connection. Try again."; bottom.current = true; load(); return ""; }} />
      <Zoom src={zoom} onClose={() => setZoom(null)} />
      <dialog ref={sheet} className="msg-sheet" aria-label="Message options" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === sheet.current && Date.now() - opened.current > 500) shut(); }}>
        {open && <div>
          {why ? <><h3>What&apos;s wrong with it?</h3><ul>{REASONS.map((r) => <li key={r}><button type="button" onClick={() => { const f = new FormData(); f.set("reason", r); then(report("comment", open.id, null, f)); }}>{r}</button></li>)}</ul></> : <>
            <div className="pick-row">{(Object.keys(REACTIONS) as Reaction[]).map((k) => <button key={k} type="button" aria-label={k} aria-pressed={open.reactions.some((r) => r.mine && r.kind === k)} onClick={() => act(open, k)}>{REACTIONS[k]}</button>)}</div>
            <ul>
              {me && <li><button type="button" onClick={() => { const m = open; shut(); setTimeout(() => reply(m), 60); }}>Reply</button></li>}
              {open.text && <li><button type="button" onClick={() => { navigator.clipboard?.writeText(open.text); shut(); }}>Copy</button></li>}
              {me && open.by === me.id && open.text && !open.poll && Date.now() - new Date(open.at).getTime() < EDIT_MINUTES * 60_000 && <li><button type="button" onClick={() => { const m = open; shut(); setTimeout(() => edit(m), 60); }}>Edit</button></li>}
              {staff && <li><button type="button" onClick={() => then(pinMessage(open.id, data.pinned?.id !== open.id))}>{data.pinned?.id === open.id ? "Unpin" : "Pin for everyone"}</button></li>}
              {me && open.by === me.id && <li><button type="button" className="bad" onClick={() => then(deleteComment(open.id))}>Delete</button></li>}
              {me && open.by !== me.id && <li><button type="button" onClick={() => setWhy(true)}>Report</button></li>}
              {staff && open.by !== me!.id && <li><button type="button" className="bad" onClick={() => then(setRemoved("comment", open.id, true))}>Remove for everyone</button></li>}
              {staff && open.by && data.people[open.by]?.role === "player" && <li><button type="button" className="bad" onClick={async () => { const r = await setMute(open.by!, 1); setNote(r?.message ?? ""); }}>Mute {data.people[open.by].name} for a day</button></li>}
            </ul></>}
          {note && <p role="status" className="msg">{note}</p>}
          <button type="button" className="btn line" onClick={shut}>Close</button>
        </div>}
      </dialog>
    </div>
  );
}
