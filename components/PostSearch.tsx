"use client";
import { useState } from "react";
import Link from "next/link";

// A search button that opens the box on its own line when it's needed.
export default function PostSearch({ q }: { q: string }) {
  const [open, setOpen] = useState(q !== "");
  return <>
    <button type="button" className="iconbtn" aria-label={open ? "Close search" : "Search posts"} aria-expanded={open} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" aria-hidden><path d={open ? "M5 5l14 14M19 5L5 19" : "M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5"} /></svg>
    </button>
    {open && <form className="search findbar" action="/community/posts" role="search"><input name="q" type="search" enterKeyHint="search" autoFocus={!q} defaultValue={q} maxLength={80} placeholder="Search posts" aria-label="Search posts" />{q ? <Link className="btn line" href="/community/posts" onClick={() => setOpen(false)}>Clear</Link> : <button className="btn">Search</button>}</form>}
  </>;
}
