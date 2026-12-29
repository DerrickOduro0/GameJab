"use client";
import { tiktokId } from "@/lib/video";
import { useCup } from "./CupProvider";
import Video from "./Video";

const SOON = ["YouTube: full match replays", "TikTok: goals of the round", "YouTube: the final"];

export default function Highlights() {
  const { clips } = useCup().cup;
  return (
    <section className="band" id="highlights">
      <div className="in">
        <h2>Highlights</h2>
        <p>Full matches from YouTube and the best goals from TikTok.</p>
        <div className="clips">
          {clips.map((c, i) => (
            <div className={tiktokId(c.url) ? "clip tk" : "clip"} key={c.url + i}>
              <div className="v"><Video url={c.url} title={c.title} /></div>
              <p>{c.title}</p>
            </div>
          ))}
          {clips.length === 0 && SOON.map((t) => (
            <div className="clip" key={t}>
              <div className="v">
                <svg width="70" height="70" viewBox="0 0 70 70" aria-hidden><circle cx="35" cy="35" r="33" fill="#fff" /><path d="M28 20l24 15-24 15z" fill="#05301c" /></svg>
              </div>
              <p>{t}<br /><span className="plain">Coming soon</span></p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
