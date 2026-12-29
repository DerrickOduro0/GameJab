"use client";
import { useRef, useState } from "react";
import { picUrl, POST_PICTURES, type Pic } from "@/lib/pictures";
import { PictureProblem, shrink, type Shrunk } from "@/lib/shrink";

// Up to four pictures for a post. Each is made small on the phone, then travels with the form.
export default function PicturesInput({ had = [] }: { had?: Pic[] }) {
  const [list, setList] = useState<Shrunk[]>([]), [dropped, setDropped] = useState<number[]>([]), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const full = useRef<HTMLInputElement>(null), small = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const kept = had.filter((p) => !dropped.includes(p.id)), room = POST_PICTURES - kept.length - list.length;
  function put(next: Shrunk[]) {
    const a = new DataTransfer(), b = new DataTransfer();
    for (const p of next) { a.items.add(p.full); b.items.add(p.small ?? new File([], "none")); }
    full.current!.files = a.files; small.current!.files = b.files;
    setList(next);
  }
  async function add(files: File[]) {
    setNote(files.length > room ? `Up to ${POST_PICTURES} pictures.` : ""); setBusy(true);
    const next = [...list];
    for (const f of files.slice(0, room)) try { next.push(await shrink(f)); } catch (e) { setNote(e instanceof PictureProblem ? e.message : "That picture couldn't be read. Try another."); }
    put(next); setBusy(false);
    if (pick.current) pick.current.value = "";
  }
  const cell = (key: string | number, src: string, off: () => void) => <li key={key}>
    <img src={src} alt="" /><button type="button" aria-label="Take this picture out" onClick={off}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button></li>;
  return (
    <div className="field"><span>Pictures</span>
      <ul className="pic-row">
        {kept.map((p) => cell(p.id, picUrl(p.id, true), () => setDropped([...dropped, p.id])))}
        {list.map((p) => cell(p.url, p.url, () => put(list.filter((x) => x !== p))))}
        {room > 0 && <li><label className="addpic"><input ref={pick} type="file" accept="image/*" multiple disabled={busy} onChange={(e) => add([...(e.target.files ?? [])])} /><svg viewBox="0 0 24 24" aria-hidden><path d="M12 5v14M5 12h14" /></svg>{busy ? "Getting it ready…" : "Add"}</label></li>}
      </ul>
      <small>{note || `Optional. Up to ${POST_PICTURES}.`}</small>
      <input ref={full} type="file" name="full" multiple hidden tabIndex={-1} /><input ref={small} type="file" name="small" multiple hidden tabIndex={-1} />
      {dropped.map((id) => <input key={id} type="hidden" name="drop" value={id} />)}
    </div>
  );
}
