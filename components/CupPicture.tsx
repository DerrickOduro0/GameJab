"use client";
import { clearCupPicture, setCupPicture } from "@/app/actions/banners";
import { picUrl } from "@/lib/pictures";
import PickPicture from "./PickPicture";
import { ActionButton, ActionForm } from "./ui";

// The organiser's own picture for a cup, on its settings page.
export default function CupPicture({ id, name, pictureId, focus }: { id: number; name: string; pictureId: number | null; focus: string }) {
  return (
    <div className="card cuppic"><h3>Cup picture</h3><p>It shows on the cup&apos;s card, at the top of its page and in the home banner.</p>
      <ActionForm action={setCupPicture.bind(null, id)} submit="Save picture" className="bannerform">
        <PickPicture had={pictureId ? picUrl(pictureId) : undefined} focus={focus} places={[{ name: "Home banner", shape: 390 / 270, over: <span className="over"><b>{name}</b><i>Join the cup</i></span> }, { name: "Top of the cup page", shape: 390 / 118, over: <span className="over side"><b>{name}</b></span> }, { name: "Cup card", shape: 76 / 92, small: true }, { name: "Home banner on a computer", shape: 1280 / 360, over: <span className="over side"><b>{name}</b></span> }]} />
        <input type="hidden" name="focus" value="center" />
      </ActionForm>
      {pictureId && <ActionButton className="btn small line" action={clearCupPicture.bind(null, id)} confirm="Tap to use the trophy again">Use the trophy instead</ActionButton>}
    </div>
  );
}
