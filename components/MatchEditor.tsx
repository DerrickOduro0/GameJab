import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { clearResult, saveMatchDetails, saveScore, saveWalkover, setDeadline, setLive } from "@/app/actions/organiser";
import { acceptReport } from "@/app/actions/scores";
import { byWhen, lastDay } from "@/lib/days";
import { getDb } from "@/lib/db";
import { entries, matches, resultLog, scoreReports, users } from "@/lib/db/schema";
import { formatWhen, toLocalInput } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { sameScore, sayScore } from "@/lib/results";
import Link from "next/link";
import { Ago } from "./Bits";
import { Crest } from "./Crest";
import { name } from "./Match";
import ScoreInput from "./ScoreInput";
import ShotInput from "./ShotInput";
import { ActionButton, ActionForm, Field } from "./ui";

export const wa = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

// What players have said, and what has been decided, for every match in one competition.
export const listSaid = async (id: number): Promise<Said[]> => (await getDb())
  .select({ id: scoreReports.id, matchId: scoreReports.matchId, entryId: entries.id, noShow: scoreReports.noShow, home: scoreReports.home, away: scoreReports.away, homePens: scoreReports.homePens, awayPens: scoreReports.awayPens, hasShot: sql<boolean>`${scoreReports.shot} is not null` })
      .from(scoreReports).innerJoin(matches, eq(matches.id, scoreReports.matchId)).leftJoin(entries, and(eq(entries.cupId, matches.cupId), eq(entries.userId, scoreReports.userId))).where(eq(matches.cupId, id)).orderBy(asc(scoreReports.id));
export const listLog = async (id: number): Promise<Logged[]> => (await getDb())
  .select({ id: resultLog.id, matchId: resultLog.matchId, text: resultLog.text, by: users.username, createdAt: resultLog.createdAt, hasShot: sql<boolean>`${resultLog.shot} is not null` })
      .from(resultLog).innerJoin(matches, eq(matches.id, resultLog.matchId)).leftJoin(users, eq(users.id, resultLog.userId)).where(eq(matches.cupId, id)).orderBy(asc(resultLog.id));

export type Said = { id: number; matchId: number; entryId: number | null; noShow: boolean; home: number | null; away: number | null; homePens: number | null; awayPens: number | null; hasShot: boolean };

export type Logged = { id: number; matchId: number; text: string; by: string | null; createdAt: Date; hasShot: boolean };

// Whether staff have to decide this one.
export const needs = (m: MatchView, reports: Said[]) => m.state !== "done" && (m.chasedAt !== null || reports.some((r) => r.noShow) || (reports.length > 1 && !sameScore(reports[0], reports[1])) || (reports.length === 1 && [m.home, m.away].some((p) => !p?.username)));

// Everything staff can do to one match. Closed, it looks like the match does everywhere else.
export default function MatchEditor({ m, cupId, phones, reports, log, where, open }: { m: MatchView; cupId: number; phones: Map<number, string>; reports: Said[]; log: Logged[]; where?: boolean; open?: boolean }) {
  const done = m.state === "done", fixed = done && m.stage === "flag";
  const needsYou = needs(m, reports);
  const state = needsYou ? "Needs you" : m.state === "live" ? "Live now" : m.walkover ? (m.winnerId ? "No-show" : "Not played") : m.homePens !== null ? `Penalties ${m.homePens}–${m.awayPens}`
    : done ? null : reports.length > 0 ? "One score in, waiting for the other player" : m.playAt ? formatWhen(m.playAt) : m.dueAt ? `Play by ${byWhen(m.dueAt).replace("the end of ", "")}` : "No time set";
  const side = (s: "home" | "away") => ({ name: name(m, s), crest: m[s] && <Crest name={m[s]!.name} look={m[s]!.look} size={34} />, goals: s === "home" ? m.homeScore : m.awayScore, pens: s === "home" ? m.homePens : m.awayPens });
  const end = (s: "home" | "away") => <span className={`side${m.winnerId && m.winnerId !== (s === "home" ? m.homeId : m.awayId) ? " lost" : ""}`}><i>{m[s] ? <Crest name={m[s]!.name} look={m[s]!.look} size={22} /> : <u />}</i><b>{name(m, s)}</b></span>;
  const contacts = [m.home, m.away].filter((p) => p && phones.get(p.id));
  return (
    <details className={`editor ${m.state}${needsYou ? " needs" : ""}`} id={`m${m.id}`} open={open || needsYou || undefined}>
      <summary className="fx">{(state || where) && <small>{[where && m.label, state].filter(Boolean).join(", ")}</small>}<span className="bar">{end("home")}<strong>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "VS"}</strong>{end("away")}</span></summary>
      <div className="sheet">
        {!done && m.chasedAt && <p className="tip">The deadline has passed. Enter the score, choose a winner, or give them more time.</p>}
        {reports.length > 0 && <div className="said"><h4>What the players said</h4><ul className="people">{reports.map((r) => (
          <li key={r.id}><div><b>{r.entryId === m.homeId ? name(m, "home") : name(m, "away")}</b><span>says {sayScore(r)}</span>{r.hasShot && <a href={`/api/shots/${r.id}`} target="_blank">See screenshot</a>}</div>
            {!done && <ActionButton action={acceptReport.bind(null, r.id)} confirm="Tap to make it final">Use this</ActionButton>}</li>
        ))}</ul></div>}
        {!fixed && <ActionForm key={`${m.homeScore}-${m.awayScore}-${m.homePens}-${m.awayPens}`} action={saveScore.bind(null, cupId, m.id)} submit={done ? "Change result" : "Save result"} className="result">
          <ScoreInput home={side("home")} away={side("away")} knockout={m.stage === "ko"} />
          <details className="addshot"><summary>Add a screenshot</summary><ShotInput hint="Optional. The two players and your team can see it." /></details>
        </ActionForm>}
        <div className="opens">
          {!fixed && <details><summary>Didn&apos;t turn up</summary><p>The other player gets a 3–0 win.</p><div className="acts">
            <ActionButton action={saveWalkover.bind(null, cupId, m.id, "home")} className="btn small line" confirm="Tap to give the win">{`${name(m, "away")} didn't show`}</ActionButton>
            <ActionButton action={saveWalkover.bind(null, cupId, m.id, "away")} className="btn small line" confirm="Tap to give the win">{`${name(m, "home")} didn't show`}</ActionButton></div></details>}
          {!done && <details className="more-edit"><summary>Change the time</summary>
            {m.dueAt && <ActionForm key={m.dueAt.toISOString()} action={setDeadline.bind(null, cupId, { match: m.id })} submit="Save deadline" tone="btn small line" className="inline"><Field label="Play by the end of"><input name="day" type="date" required defaultValue={toLocalInput(lastDay(m.dueAt)).slice(0, 10)} /></Field></ActionForm>}
            <ActionForm key={toLocalInput(m.playAt)} action={saveMatchDetails.bind(null, cupId, m.id)} submit="Save kick-off" tone="btn small line" className="inline"><input type="hidden" name="streamUrl" value={m.streamUrl} /><Field label="Kick-off"><input name="playAt" type="datetime-local" defaultValue={toLocalInput(m.playAt)} /></Field></ActionForm>
          </details>}
          <details className="more-edit"><summary>Stream</summary>
            {!done && <div className="acts"><ActionButton className="btn small line" action={setLive.bind(null, cupId, m.id, m.state !== "live")}>{m.state === "live" ? "Take off air" : "Mark as live"}</ActionButton></div>}
            <ActionForm key={m.streamUrl} action={saveMatchDetails.bind(null, cupId, m.id)} submit="Save link" tone="btn small line" className="inline"><input type="hidden" name="playAt" value={toLocalInput(m.playAt)} /><Field label="YouTube link for this match"><input name="streamUrl" type="url" placeholder="https://" defaultValue={m.streamUrl} /></Field></ActionForm>
          </details>
          {contacts.length > 0 && <details><summary>Message players</summary><div className="acts">{contacts.map((p) => <a key={p!.id} className="btn small line" href={wa(phones.get(p!.id)!)} target="_blank" rel="noopener">WhatsApp {p!.name}</a>)}</div></details>}
          {log.length > 0 && <details><summary>History</summary><div className="log"><ul>{log.map((l) => <li key={l.id}>{l.text}{l.by && ` (${l.by})`}, <Ago date={l.createdAt} />{l.hasShot && <> <a href={`/api/shots/result/${l.id}`} target="_blank">See screenshot</a></>}</li>)}</ul></div></details>}
          {done && !fixed && <ActionButton action={clearResult.bind(null, cupId, m.id)} className="btn small line" confirm="Tap to remove result">Remove result</ActionButton>}
          {m.home && m.away && <Link className="btn small line" href={`/matches/${m.id}`}>Match page</Link>}
        </div>
      </div>
    </details>
  );
}
