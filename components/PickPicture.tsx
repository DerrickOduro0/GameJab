"use client";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cut, PictureProblem, type Part } from "@/lib/shrink";

const FRAME = 1.5, ZOOM = 4; // the shape that's kept, and how far in you can go
type View = { x: number; y: number; zoom: number }; // the middle of the frame, as a fraction of the picture
type Pic = { url: string; shape: number; bits: ImageBitmap };
export type Place = { name: string; shape: number; over?: ReactNode; small?: boolean };

const hold = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const size = (shape: number, zoom: number) => (shape > FRAME ? { w: FRAME / shape / zoom, h: 1 / zoom } : { w: 1 / zoom, h: shape / FRAME / zoom });
const inside = (v: View, shape: number): View => { const zoom = hold(v.zoom, 1, ZOOM), { w, h } = size(shape, zoom); return { zoom, x: hold(v.x, w / 2, 1 - w / 2), y: hold(v.y, h / 2, 1 - h / 2) }; };
const partOf = (v: View, shape: number): Part => { const { w, h } = size(shape, v.zoom); return { x: v.x - w / 2, y: v.y - h / 2, w, h }; };
// The middle of what's kept, in another shape: just what the site shows there.
const middle = (p: Part, shape: number): Part => (shape < FRAME ? { ...p, x: p.x + (p.w * (1 - shape / FRAME)) / 2, w: (p.w * shape) / FRAME } : { ...p, y: p.y + (p.h * (1 - FRAME / shape)) / 2, h: (p.h * FRAME) / shape });
const show = (p: Part): CSSProperties => ({ width: `${100 / p.w}%`, height: `${100 / p.h}%`, left: `${(-p.x / p.w) * 100}%`, top: `${(-p.y / p.h) * 100}%` });

// Chooses one picture, lets you move and zoom it, and shows how it will look in every place it goes.
export default function PickPicture({ had, focus = "center", places }: { had?: string; focus?: string; places: Place[] }) {
  const [pic, setPic] = useState<Pic | null>(null), [view, setView] = useState<View>({ x: 0.5, y: 0.5, zoom: 1 }), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const box = useRef<HTMLDivElement>(null), full = useRef<HTMLInputElement>(null), small = useRef<HTMLInputElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>()), latest = useRef({ pic, view, changed: false });
  const set = (v: View, p = latest.current.pic) => { if (!p) return; const next = inside(v, p.shape); latest.current = { pic: p, view: next, changed: true }; setView(next); };

  async function open(source: Blob, fresh: boolean) {
    const bits = await createImageBitmap(source).catch(() => null);
    if (!bits) throw new PictureProblem("That picture couldn't be read. Try another.");
    const p = { url: URL.createObjectURL(source), shape: bits.width / bits.height, bits };
    setPic(p); set({ x: 0.5, y: fresh || focus === "center" ? 0.5 : focus === "top" ? 0 : 1, zoom: 1 }, p);
    latest.current.changed = fresh;
  }
  async function pick(f?: File) {
    if (!f) return;
    setBusy(true); setNote("");
    try { await open(f, true); } catch (e) { setNote(e instanceof PictureProblem ? e.message : "That picture couldn't be read. Try another."); }
    setBusy(false);
  }
  useEffect(() => { if (had) fetch(had).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => open(b, false)).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The cut is made when the form is sent, so it's always the one on the screen.
  useEffect(() => {
    const form = full.current?.form;
    if (!form) return;
    let ready = false;
    const send = (e: Event) => {
      const { pic: p, view: v, changed } = latest.current;
      if (ready || !p || !changed) { ready = false; return; }
      e.preventDefault(); e.stopPropagation(); setBusy(true);
      cut(p.bits, partOf(v, p.shape), FRAME).then((s) => {
        const a = new DataTransfer(), b = new DataTransfer();
        a.items.add(s.full); if (s.small) b.items.add(s.small);
        full.current!.files = a.files; small.current!.files = b.files;
        URL.revokeObjectURL(s.url); ready = true; form.requestSubmit();
      }).catch(() => setNote("That picture couldn't be read. Try another.")).finally(() => setBusy(false));
    };
    form.addEventListener("submit", send);
    return () => form.removeEventListener("submit", send);
  }, []);

  // One finger moves it, two zoom it.
  const down = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e: PointerEvent) => {
    const was = fingers.current.get(e.pointerId), { view: v, pic: p } = latest.current;
    if (!was || !p) return;
    const now = { x: e.clientX, y: e.clientY }, other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1], r = box.current!.getBoundingClientRect(), { w, h } = size(p.shape, v.zoom);
    const grow = other ? Math.hypot(now.x - other.x, now.y - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)) : 1, half = other ? 0.5 : 1;
    fingers.current.set(e.pointerId, now);
    set({ zoom: v.zoom * grow, x: v.x - ((now.x - was.x) / r.width) * w * half, y: v.y - ((now.y - was.y) / r.height) * h * half });
  };
  const up = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  const keys = (e: KeyboardEvent) => {
    const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], v = latest.current.view;
    if (go) { e.preventDefault(); set({ ...v, x: v.x + (go[0] * 0.03) / v.zoom, y: v.y + (go[1] * 0.03) / v.zoom }); }
  };
  const part = pic && partOf(view, pic.shape);
  return (
    <div className="field cropper"><span>Picture</span>
      {pic && part ? <>
        <div ref={box} className="cropbox" tabIndex={0} role="group" aria-label="Move the picture with your finger or the arrow keys" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}><img src={pic.url} alt="" draggable={false} style={show(part)} /><i /></div>
        <label className="zoomer"><svg viewBox="0 0 24 24" aria-hidden><path d="M7 12h10" /></svg><input type="range" aria-label="Zoom" min={1} max={ZOOM} step={0.01} value={view.zoom} onChange={(e) => set({ ...latest.current.view, zoom: Number(e.target.value) })} /><svg viewBox="0 0 24 24" aria-hidden><path d="M6 12h12M12 6v12" /></svg></label>
        <small>Drag to move it. Pinch or use the slider to zoom.</small>
        <div className="previews"><b>How it will look</b>{places.map((p) => <figure key={p.name} className={p.small ? "tiny" : undefined}><div style={{ aspectRatio: p.shape }}><img src={pic.url} alt="" style={show(middle(part, p.shape))} />{p.over}</div><figcaption>{p.name}</figcaption></figure>)}</div>
      </> : null}
      <label className={pic ? "btn small line changepic" : "bannerpick"}><input type="file" accept="image/*" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />{pic ? (busy ? "Getting it ready…" : "Choose a different picture") : <em>{busy ? "Getting it ready…" : "Choose a picture"}</em>}</label>
      <small>{note || "Use pictures you made or are allowed to use."}</small>
      <input ref={full} type="file" name="full" hidden tabIndex={-1} /><input ref={small} type="file" name="small" hidden tabIndex={-1} />
    </div>
  );
}
