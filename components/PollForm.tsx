"use client";
import { useEffect, useRef, useState } from "react";
import { POLL_MAX } from "@/lib/rooms";

// Asks a question with a few answers to pick from. An empty line is always waiting for one more.
export default function PollForm({ open, onClose, onAsk }: { open: boolean; onClose: () => void; onAsk: (question: string, options: string[]) => Promise<string> }) {
  const box = useRef<HTMLDialogElement>(null), [q, setQ] = useState(""), [list, setList] = useState(["", ""]), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { if (open && !box.current?.open) { setQ(""); setList(["", ""]); setNote(""); box.current?.showModal(); } }, [open]);
  const set = (i: number, v: string) => setList((l) => { const next = l.map((x, j) => (j === i ? v : x)); return next.every((x) => x.trim()) && next.length < POLL_MAX ? [...next, ""] : next; });
  return (
    <dialog ref={box} className="msg-sheet" aria-label="Make a poll" onClose={onClose}>
      <form className="pollform" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const bad = await onAsk(q.trim(), list.map((x) => x.trim()).filter(Boolean)); setBusy(false); setNote(bad); if (!bad) box.current?.close(); }}>
        <h3>Make a poll</h3>
        <label className="field"><span>Question</span><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} required placeholder="Which day for the next cup?" /></label>
        <div className="field"><span>Answers</span>{list.map((x, i) => <input key={i} value={x} onChange={(e) => set(i, e.target.value)} maxLength={60} required={i < 2} aria-label={`Answer ${i + 1}`} placeholder={i < 2 ? `Answer ${i + 1}` : "One more, if you like"} />)}</div>
        {note && <p className="msg bad" role="alert">{note}</p>}
        <div className="acts"><button className="btn" disabled={busy}>{busy ? "Asking…" : "Ask"}</button><button type="button" className="btn line" onClick={() => box.current?.close()}>Cancel</button></div>
      </form>
    </dialog>
  );
}
