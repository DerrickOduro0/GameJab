"use client";
import { useRef, useState } from "react";

// Shows a ready-made poster, to share or save.
export default function Picture({ src, title, label = "Get picture" }: { src: string; title: string; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null), [url, setUrl] = useState(""), [bad, setBad] = useState(false);
  const open = async () => {
    dialog.current!.showModal();
    setBad(false);
    try {
      const r = await fetch(src);
      if (!r.ok) throw new Error();
      const f = new File([await r.blob()], `${title.replace(/[^\w ]+/g, "").trim().replace(/ +/g, "-") || "GameJab"}.png`, { type: "image/png" });
      setFile(f); setUrl(URL.createObjectURL(f));
    } catch { setBad(true); }
  };
  const close = () => { URL.revokeObjectURL(url); setUrl(""); setFile(null); };
  return <>
    <button type="button" className="btn small line" onClick={open}>{label}</button>
    <dialog className="picture" ref={dialog} aria-label={title} onClose={close} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={title} /> : <p role="status">{bad ? "The picture didn't load. Close this and try again." : "Making the picture…"}</p>}
      <div className="acts">
        {file && navigator.canShare?.({ files: [file] }) && <button type="button" className="btn small" onClick={() => navigator.share({ files: [file], title }).catch(() => {})}>Share</button>}
        {file && <a className="btn small line" href={url} download={file.name}>Save</a>}
        <button type="button" className="btn small ghost" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  </>;
}
