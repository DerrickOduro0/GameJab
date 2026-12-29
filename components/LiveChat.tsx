"use client";
import { useEffect, useRef, useState } from "react";
import type { ChatLine } from "@/lib/db/schema";

// A stream's YouTube chat. With an API key, GameJab shows it everywhere. Without one, computers can open YouTube's own
// chat box, which YouTube doesn't offer on phones.
export default function LiveChat({ id, ready }: { id: string; ready: boolean }) {
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [state, setState] = useState<"load" | "on" | "off" | "wait">("load");
  const [own, setOwn] = useState<string | null>(null); // the address for YouTube's own box, once someone opens it
  const list = useRef<HTMLUListElement>(null);
  const follow = useRef(true); // stays at the newest message unless they scroll up

  useEffect(() => {
    if (!ready) return;
    let gone = false, timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      let next = 5000;
      if (!document.hidden) try {
        const res = await fetch(`/api/chat/${id}`);
        if (res.ok && !gone) { const chat = await res.json(); setState(chat.state); setLines(chat.lines); if (chat.state !== "on") next = 20_000; }
      } catch {}
      if (!gone) timer = setTimeout(load, next);
    };
    load();
    return () => { gone = true; clearTimeout(timer); };
  }, [id, ready]);
  useEffect(() => { if (follow.current && list.current) list.current.scrollTop = list.current.scrollHeight; }, [lines]);

  const link = <a className="btn small line" href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener">Chat on YouTube</a>;
  if (own) return <section className="chat own" aria-label="Live chat"><iframe src={own} title="YouTube live chat" /></section>;
  if (!ready || state === "off") return (
    <section className="chat small" aria-label="Live chat"><h3>Live chat</h3><p>{ready ? "This stream has no chat open right now." : "Join in with everyone watching."}</p>
      <div className="acts">{!ready && <button type="button" className="btn small pc" onClick={() => setOwn(`https://www.youtube.com/live_chat?v=${id}&embed_domain=${location.hostname}&dark_theme=1`)}>Show the chat here</button>}{link}</div></section>
  );
  return (
    <section className="chat" aria-label="Live chat">
      <div className="ends"><h3>Live chat</h3><small>from YouTube</small></div>
      {lines.length ? <ul ref={list} tabIndex={0} onScroll={(e) => { const x = e.currentTarget; follow.current = x.scrollHeight - x.scrollTop - x.clientHeight < 40; }}>
        {lines.map((l) => <li key={l.id}><b>{l.name}</b>{l.tag && <i>{l.tag}</i>} {l.text}</li>)}</ul>
        : <p className="quiet">{state === "load" ? "Loading the chat…" : state === "wait" ? "The chat can't be reached. We'll keep trying." : "No messages yet."}</p>}
      {link}
    </section>
  );
}
