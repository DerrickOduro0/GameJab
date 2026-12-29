import Link from "next/link";
import { roundName } from "@/lib/cup";
import { formatDay, formatTime } from "@/lib/format";
import type { CupView, MatchView, Player } from "@/lib/queries";
import { isOverdue } from "@/lib/status";
import { Trophy } from "./Bits";
import { Crest } from "./Crest";
import { spotlight } from "./Watch";

const Team = ({ p, won, right }: { p: Player; won?: boolean; right?: boolean }) => <div className={`half ${right ? "right" : ""} ${won ? "won" : ""}`}><Crest name={p.name} look={p.look} size={58} /><b>{p.name}</b></div>;

function Tie({ m }: { m: MatchView }) {
  const live = m.state === "live";
  return (
    <>
      <Team p={m.home!} won={m.winnerId === m.homeId} />
      <div className="spot">{live ? <><b>v</b><b className="live">Live</b></> : m.homeScore !== null ? <><b>{m.homeScore}–{m.awayScore}</b><small>{m.homePens !== null ? `${m.homePens}–${m.awayPens} pens` : "Full time"}</small></> : m.playAt ? <><b>{formatTime(m.playAt).slice(0, 5)}</b><small>{formatDay(m.playAt)}</small></> : <><b>v</b><small>No time yet</small></>}</div>
      <Team p={m.away!} won={m.winnerId === m.awayId} right />
    </>
  );
}

// The top of the home page: a pitch, with the match in the centre circle and a team in each half.
export default function Stage({ view, member }: { view: CupView | null; member: boolean }) {
  const cup = view?.cup;
  const done = cup?.status === "finished";
  const m = view && (done ? view.matches.findLast((x) => x.home && x.away) ?? null : spotlight(view));
  const text = !view || !cup ? "Enter a knockout cup, play your matches on your phone, and watch the big ones live."
    : done ? `${view.champion?.name} won it.` : m ? `${roundName(m.round, view.rounds)}. ${m.state === "live" ? "Being played now." : "Next up."}` : cup.about || "Sign-ups are open. Take a place before the draw.";
  return (
    <section className="stage"><div className="in">
      <div className="words">
        <h1>{cup?.name ?? "eFootball Mobile cups"}</h1>
        <p>{done && <Trophy size={22} />}{text}</p>
        <div className="acts">
          {cup && m ? <Link className="btn" href={`/matches/${m.id}`}>{m.state === "live" ? "Watch the match" : "See the match"}</Link> : cup && <Link className="btn" href={`/cups/${cup.slug}`}>{cup.status === "open" ? "Enter this cup" : "See the cup"}</Link>}
          {cup && m && <Link className="btn line" href={`/cups/${cup.slug}`}>Bracket</Link>}
          {!member && <Link className={cup ? "btn line" : "btn"} href="/signup">Create an account</Link>}
          {cup?.sample && <span className="tag">Sample data</span>}
        </div>
      </div>
      <div className="pitch">
        {m?.home && m.away ? <Tie m={m} /> : view && cup ? <>
          <div className="half"><b>{cup.status === "open" ? "Sign-ups open" : "Sign-ups closed"}</b></div>
          <div className="spot"><b>{view.players.length}/{cup.capacity}</b><small>players in</small></div>
          <div className="half right"><b>{!cup.startsAt ? "Date to be set" : isOverdue(cup) ? "New date coming soon" : <>{formatDay(cup.startsAt)}<br />{formatTime(cup.startsAt)}</>}</b></div>
        </> : <><div className="half" /><div className="spot"><i /></div><div className="half right" /></>}
      </div>
    </div></section>
  );
}
