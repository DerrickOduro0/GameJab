"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="copylink" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2500); } catch {} }}><span>{url.replace(/^https?:\/\//, "")}</span><b>{done ? "Copied" : "Copy"}</b></button>;
}
