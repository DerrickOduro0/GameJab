"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/lib/forms";
import { STICKERS, type StickerKey } from "@/lib/stickers";
import Sticker from "./Sticker";

// The box for writing a message. A sticker sends as soon as it's tapped.
export default function Composer({ action, submit, reply = false }: { action: (s: FormState, d: FormData) => Promise<FormState>; submit: string; reply?: boolean }) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  const [tray, setTray] = useState(false);
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  const sticker = (key: StickerKey) => { const d = new FormData(); d.set("sticker", key); setTray(false); startTransition(() => run(d)); };
  return (
    <form ref={form} action={run} className="write" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => run(d)); }}>
      <textarea name="body" required maxLength={2000} rows={2} aria-label={reply ? "Your reply" : "Your comment"} placeholder={reply ? "Write a reply" : "Write a message"} />
      <div className="sendrow">
        <button type="submit" className="btn small" disabled={pending}>{pending ? "Sending…" : submit}</button>
        <button type="button" className="btn small line" aria-expanded={tray} onClick={() => setTray(!tray)}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3a9 9 0 1 0 9 9h-5a4 4 0 0 1-4-4zM14 3.300V8a2 2 0 0 0 2 2h4.700zM8.500 10.500v1M15.500 13.500c-1 2-5 2.500-7 .5" /></svg>Stickers</button>
        <p role="status" className={state?.ok ? "msg good" : "msg bad"}>{state?.message}</p>
      </div>
      {tray && <ul className="tray" aria-label="Stickers">{(Object.keys(STICKERS) as StickerKey[]).map((k) => <li key={k}><button type="button" disabled={pending} title={STICKERS[k]} onClick={() => sticker(k)}><Sticker name={k} size={66} /></button></li>)}</ul>}
    </form>
  );
}
