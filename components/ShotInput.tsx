"use client";
import { useEffect, useRef, useState } from "react";

// Shrinks the chosen screenshot before it is sent. Redrawing it also drops hidden details such as location.
export default function ShotInput({ required = false, hint = "Optional. Only you, your opponent and the organiser can see it." }: { required?: boolean; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choose(file: File | undefined) {
    setNote(""); setPreview("");
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.72));
      if (!blob) throw new Error();
      const files = new DataTransfer();
      files.items.add(new File([blob], "score.jpg", { type: "image/jpeg" }));
      input.current!.files = files.files;
      setPreview(URL.createObjectURL(blob));
    } catch { input.current!.value = ""; setNote("That picture couldn't be read. Try another."); }
  }
  return (
    <div className="shot">
      <label className="field"><span>Screenshot of the final score</span><input ref={input} name="shot" type="file" accept="image/*" required={required} onChange={(e) => choose(e.target.files?.[0])} /><small>{hint}</small></label>
      {preview && <img src={preview} alt="Your screenshot" />}{note && <p className="msg bad">{note}</p>}
    </div>
  );
}
