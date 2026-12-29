"use client";
import { useEffect, useRef, useState } from "react";
import { picUrl, type Pic } from "@/lib/pictures";

// One picture, full screen. A tap makes it bigger, and then it can be dragged around.
export default function Zoom({ src, onClose }: { src: string | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [big, setBig] = useState(false);
  useEffect(() => { const d = box.current; if (src && !d?.open) { setBig(false); d?.showModal(); } }, [src]);
  return (
    <dialog ref={box} className="zoom" aria-label="Picture" onClose={onClose}>
      {src && <div className={big ? "big" : ""} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
        <img src={src} alt="" onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, pane = e.currentTarget.parentElement!;
          setBig(!big);
          if (!big) requestAnimationFrame(() => pane.scrollTo(pane.scrollWidth * x - pane.clientWidth / 2, pane.scrollHeight * y - pane.clientHeight / 2));
        }} /></div>}
      <button type="button" aria-label="Close" onClick={() => box.current?.close()}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </dialog>
  );
}

export function Gallery({ list }: { list: Pic[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return <>
    <div className={`gallery${list.length === 1 ? " one" : ""}`}>{list.map((p, i) => <button key={p.id} type="button" aria-label={`Open picture ${i + 1}`} onClick={() => setOpen(picUrl(p.id))}>
      <img src={picUrl(p.id, list.length > 1)} alt="" width={p.w} height={p.h} loading="lazy" /></button>)}</div>
    <Zoom src={open} onClose={() => setOpen(null)} />
  </>;
}
