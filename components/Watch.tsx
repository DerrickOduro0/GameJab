"use client";
import { players, ROUNDS, winner } from "@/lib/cup";
import { useCup } from "./CupProvider";
import Video from "./Video";

export default function Watch() {
  const { cup } = useCup();
  const round = cup.scores.findIndex((r) => r.includes(null));
  const champion = winner(cup.scores, 3, 0);
  return (
    <section className="band" id="watch">
      <div className="in">
        <h2>Match stream</h2>
        <div className="two">
          <div>
            <div className="screen">
              {cup.live ? <Video url={cup.live} title="Match stream" /> : (
                <><h3>No stream right now</h3><p>The match will play here when the organiser goes live.</p></>
              )}
            </div>
            {cup.tiktok && (
              <p className="lead"><a className="btn" href={cup.tiktok} target="_blank" rel="noopener">Watch live on TikTok</a></p>
            )}
          </div>
          <div className="next">
            {round < 0 ? (
              <><h3>Champion</h3><div className="champ">{champion}</div></>
            ) : (
              <>
                <h3>Next up: {ROUNDS[round].name.toLowerCase()}, {ROUNDS[round].date}</h3>
                <div>
                  {cup.scores[round].map((score, i) => {
                    if (score) return null;
                    const [a, b] = players(cup.scores, round, i);
                    return <div className="fx" key={i}><span>{a ?? "To be decided"}</span><i>v</i><span>{b ?? "To be decided"}</span></div>;
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
