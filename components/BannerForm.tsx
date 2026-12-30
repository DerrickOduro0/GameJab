"use client";
import { useState } from "react";
import { saveBanner } from "@/app/actions/banners";
import { GOES, PLACES } from "@/lib/banner";
import type { Banner } from "@/lib/banners";
import { picUrl } from "@/lib/pictures";
import PickPicture from "./PickPicture";
import { ActionForm, Field } from "./ui";

const goesOf = (href = "") => (GOES.some(([v]) => v === href) ? href : "own");

export default function BannerForm({ banner }: { banner?: Banner }) {
  const [place, setPlace] = useState<string>(banner?.place ?? "first"), [goes, setGoes] = useState(goesOf(banner?.href));
  const [title, setTitle] = useState(banner?.title ?? ""), [body, setBody] = useState(banner?.body ?? ""), [label, setLabel] = useState(banner?.label ?? "");
  const own = place === "first" || place === "last";
  const over = own ? (title || body || goes) && <span className="over">{title && <b>{title}</b>}{body && <small>{body}</small>}{goes && <i>{label || "See more"}</i>}</span> : <span className="over"><b>{place === "cup" ? "Your cup" : "The flag"}</b><i>{place === "cup" ? "Join the cup" : "Challenge"}</i></span>;
  return (
    <ActionForm action={saveBanner.bind(null, banner?.id ?? null)} submit={banner ? "Save changes" : "Put it on the home page"} className="bannerform">
      <PickPicture had={banner && picUrl(banner.pictureId)} focus={banner?.focus} places={[{ name: "On a phone", shape: 390 / 270, over }, { name: "On a computer", shape: 1280 / 360, over }]} />
      <input type="hidden" name="focus" value="center" />
      <Field label="Where it goes"><select name="place" value={place} onChange={(e) => setPlace(e.target.value)}>{PLACES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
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
