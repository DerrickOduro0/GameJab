import { eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { reportScore } from "@/app/actions/scores";
import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { entries, scoreReports } from "@/lib/db/schema";
import type { MatchView } from "@/lib/queries";
import { sameScore, sayScore } from "@/lib/results";
import { name } from "./Match";
import { Crest } from "./Crest";
import ScoreInput from "./ScoreInput";
import ShotInput from "./ShotInput";
import { ActionForm } from "./ui";

// On the match page, for the two players only.
export default async function ScorePanel({ m }: { m: MatchView }) {
  const me = await getMe();
  if (!me || m.state === "done" || m.homeId === null || m.awayId === null) return null;
  const db = await getDb();
  const people = await db.select({ id: entries.id, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
  if (!people.some((p) => p.userId === me.id)) return null;
  const { id, userId, noShow, home, away, homePens, awayPens } = scoreReports;
  const hasShot = sql<boolean>`${scoreReports.shot} is not null`;
  const reports = await db.select({ id, userId, noShow, home, away, homePens, awayPens, hasShot }).from(scoreReports).where(eq(scoreReports.matchId, m.id));
  const mine = reports.find((r) => r.userId === me.id);
  const theirs = reports.find((r) => r.userId !== me.id);
  const rival = people.find((p) => p.userId === me.id)!.id === m.homeId ? name(m, "away") : name(m, "home");
  if (!m.dueAt && m.playAt && m.state !== "live" && m.playAt.getTime() > Date.now()) return <div className="card"><h3>Report the score</h3><p>Come back here after kick-off. Streaming it? <Link href={`/watch/live?match=${m.id}`}>Add your stream</Link></p></div>;

  const friendly = m.stage === "friendly";
  const action = reportScore.bind(null, m.id);
  return (
    <div className="card score">
      <h3>{theirs && !mine ? `${rival} reported ${sayScore(theirs)}` : mine ? `You reported ${sayScore(mine)}` : "Report the score"}</h3>
      {theirs && !mine && !theirs.noShow && <>
        <p>{name(m, "home")} {theirs.home}–{theirs.away} {name(m, "away")}. If that&apos;s right, confirm it and it counts.</p>
        {theirs.hasShot && <a className="proof" href={`/api/shots/${theirs.id}`} target="_blank"><img src={`/api/shots/${theirs.id}`} alt={`Screenshot from ${rival}`} loading="lazy" /></a>}
        <ActionForm action={action} submit="Yes, that's the score"><input type="hidden" name="home" value={theirs.home!} /><input type="hidden" name="away" value={theirs.away!} /><input type="hidden" name="homePens" value={theirs.homePens ?? ""} /><input type="hidden" name="awayPens" value={theirs.awayPens ?? ""} /></ActionForm>
      </>}
      {mine && <p>{!theirs ? `Waiting for ${rival} to agree.` : sameScore(mine, theirs) ? "" : `${rival} says ${sayScore(theirs)}. ${friendly ? "Agree on one, or it won't count." : "The organiser will decide."}`}</p>}
      {!mine && !theirs && <p>{m.stage === "flag" && "A draw keeps the flag where it is. "}{friendly && "A friendly doesn't change the rankings. "}It counts once {rival} agrees. Streaming it? <Link href={`/watch/live?match=${m.id}`}>Add your stream</Link></p>}
      <div className="opens">
      <details className={theirs || mine ? undefined : "main"} open={!mine && !theirs && !m.dueAt}><summary>{mine ? "Change what I reported" : theirs ? "That's not right" : "Enter the score"}</summary>
        <ActionForm key={JSON.stringify(mine ?? null)} action={action} submit="Send the score" className="result">
          <ScoreInput knockout={m.stage === "ko"} home={{ name: name(m, "home"), crest: <Crest name={m.home!.name} look={m.home!.look} size={34} />, goals: mine?.home, pens: mine?.homePens }} away={{ name: name(m, "away"), crest: <Crest name={m.away!.name} look={m.away!.look} size={34} />, goals: mine?.away, pens: mine?.awayPens }} />
          <ShotInput required={!friendly && !mine?.hasShot} hint={friendly ? "Optional for a friendly." : mine?.hasShot ? "Leave this empty to keep the one you sent." : "Take it on the full-time screen. Only you, your opponent and the organiser can see it."} />
        </ActionForm>
      </details>
      {!friendly && <details><summary>{rival} didn&apos;t turn up</summary><ActionForm action={action} submit="Tell the organiser" tone="btn small line"><input type="hidden" name="noShow" value="on" /><p>The organiser decides. {m.dueAt ? "Only use this if you agreed a time." : "Wait at least 15 minutes after kick-off."} You can add a screenshot of your messages if you have one.</p><ShotInput hint="Optional. Only you, your opponent and the organiser can see it." /></ActionForm></details>}
      </div>
    </div>
  );
}
