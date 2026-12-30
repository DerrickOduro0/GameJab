import Link from "next/link";
import type { Banner } from "@/lib/banners";
import { picUrl } from "@/lib/pictures";

export const Backdrop = ({ banner }: { banner: { pictureId: number; focus: string } }) => <img className="backdrop" src={picUrl(banner.pictureId)} alt="" style={{ objectPosition: banner.focus }} />;

// One of the organiser's own pictures in the home banner. Its words are optional.
export default function OwnSlide({ banner: b }: { banner: Banner }) {
  const out = b.href.startsWith("https:"), more = out ? { target: "_blank", rel: "noopener" } : {};
  const words = b.title || b.body;
  return (
    <div className={words || b.href ? "bill ownshot" : "bill ownshot plain"}>
      <Backdrop banner={b} />
      <div className="in"><div>
        {b.title && <h1>{b.title}</h1>}
        {b.body && <p>{b.body}</p>}
        {b.href && <div className="acts"><Link className="btn" href={b.href} {...more}>{b.label}</Link></div>}
      </div></div>
    </div>
  );
}
