"use client";
import { players, ROUNDS, winner, winnerSide } from "@/lib/cup";
import { useCup } from "./CupProvider";

export default function Bracket() {
  const { scores } = useCup().cup;
  const champion = winner(scores, 3, 0);
  return (
    <section className="band" id="bracket">
      <div className="in">
        <h2>The bracket</h2>
        <p>Sample players and results, until the first real cup starts. Swipe sideways for later rounds.</p>
        <div className="br" tabIndex={0} role="region" aria-label="Knockout bracket">
          {ROUNDS.map((round, r) => (
            <div className="col" key={round.name}>
              <h3>{round.name}</h3>
              <span>{round.date}</span>
              <div className="ms">
                {scores[r].map((score, i) => (
                  <div className="m" key={i}>
                    {players(scores, r, i).map((name, k) => (
                      <div key={k} className={!name ? "tbd" : winnerSide(score) === k ? "w" : undefined}>
                        <span>{name ?? "To be decided"}</span>
                        <span>{score?.[k]}{score?.length === 4 && <small> ({score[k + 2]} pens)</small>}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {r === 3 && champion && <div className="champ">Champion: {champion}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
