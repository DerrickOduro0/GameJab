import { deleteBanner, showBanner } from "@/app/actions/banners";
import BannerForm from "@/components/BannerForm";
import Organiser from "@/components/Organiser";
import { ActionButton } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { PLACES, SLIDES } from "@/lib/banner";
import { listBanners } from "@/lib/banners";
import { picUrl } from "@/lib/pictures";

export default async function Page() {
  await requireCupStaff();
  const list = await listBanners();
  return (
    <Organiser title="Home banner">
      <p>The cup and the flag show in the banner by themselves. Add your own pictures here.</p>
      {list.map((b) => <div className="card" key={`${b.id}-${b.pictureId}`}>
        <div className="bannerrow"><img src={picUrl(b.pictureId, true)} alt="" style={{ objectPosition: b.focus }} /><div><b>{b.title || "Your picture"}</b><small>{b.shown ? PLACES.find(([v]) => v === b.place)![1] : "Hidden"}</small></div></div>
        <div className="acts"><ActionButton className="btn small line" action={showBanner.bind(null, b.id, !b.shown)}>{b.shown ? "Hide" : "Show"}</ActionButton><ActionButton className="btn small line" action={deleteBanner.bind(null, b.id)} confirm="Tap to remove">Remove</ActionButton></div>
        <details className="fold"><summary>Change it</summary><BannerForm banner={b} /></details>
      </div>)}
      {list.length < SLIDES ? <div className="card" key={`new-${list.length}`}><h2>Add a picture</h2><BannerForm /></div> : <p className="calm">That&apos;s {SLIDES} pictures. Remove one to add another.</p>}
    </Organiser>
  );
}
