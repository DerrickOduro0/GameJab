"use client";
import { useRef, useState } from "react";
import { saveBanner } from "@/app/actions/banners";
import { FOCUS, GOES, PLACES } from "@/lib/banner";
import type { Banner } from "@/lib/banners";
import { picUrl } from "@/lib/pictures";
import { PictureProblem, shrink } from "@/lib/shrink";
import { ActionForm, Field } from "./ui";

const goesOf = (href = "") => (GOES.some(([v]) => v === href) ? href : "own");

export default function BannerForm({ banner }: { banner?: Banner }) {
  const [url, setUrl] = useState(banner ? picUrl(banner.pictureId) : ""), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [place, setPlace] = useState<string>(banner?.place ?? "first"), [focus, setFocus] = useState<string>(banner?.focus ?? "top"), [goes, setGoes] = useState(goesOf(banner?.href));
  const [title, setTitle] = useState(banner?.title ?? ""), [body, setBody] = useState(banner?.body ?? ""), [label, setLabel] = useState(banner?.label ?? "");
  const full = useRef<HTMLInputElement>(null), small = useRef<HTMLInputElement>(null);
  const own = place === "first" || place === "last";
  async function pick(f?: File) {
    if (!f) return;
    setBusy(true); setNote("");
    try {
      const p = await shrink(f, false, true), a = new DataTransfer(), b = new DataTransfer();
      a.items.add(p.full); if (p.small) b.items.add(p.small);
      full.current!.files = a.files; small.current!.files = b.files;
      setUrl(p.url);
    } catch (e) { setNote(e instanceof PictureProblem ? e.message : "That picture couldn't be read. Try another."); }
    setBusy(false);
  }
  return (
    <ActionForm action={saveBanner.bind(null, banner?.id ?? null)} submit={banner ? "Save changes" : "Put it on the home page"} className="bannerform">
      <div className="field"><span>Picture</span>
        <label className={url ? "bannerpick has" : "bannerpick"}>
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          {url && <img src={url} alt="" style={{ objectPosition: focus }} />}
          {url && own && (title || body || goes) && <span className="over">{title && <b>{title}</b>}{body && <small>{body}</small>}{goes && <i>{label || "See more"}</i>}</span>}
          <em>{busy ? "Getting it ready…" : url ? "Change picture" : "Choose a picture"}</em>
        </label>
        <small>{note || "A wide picture fits best. Use ones you made or are allowed to use."}</small>
        <input ref={full} type="file" name="full" hidden tabIndex={-1} /><input ref={small} type="file" name="small" hidden tabIndex={-1} />
      </div>
      <Field label="Where it goes"><select name="place" value={place} onChange={(e) => setPlace(e.target.value)}>{PLACES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="If it has to be cut, keep"><select name="focus" value={focus} onChange={(e) => setFocus(e.target.value)}>{FOCUS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      {own && <>
        <Field label="Heading" hint="Optional. Leave it empty if the picture already has words on it."><input name="title" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Line under it" hint="Optional."><input name="body" maxLength={110} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <Field label="Button goes to"><select name="goes" value={goes} onChange={(e) => setGoes(e.target.value)}>{GOES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
        {goes === "own" && <Field label="Link"><input name="link" type="url" placeholder="https://" defaultValue={goesOf(banner?.href) === "own" ? banner?.href : ""} /></Field>}
        {goes && <Field label="Words on the button"><input name="label" maxLength={24} placeholder="See more" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>}
      </>}
    </ActionForm>
  );
}
