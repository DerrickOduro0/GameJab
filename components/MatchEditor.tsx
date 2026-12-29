import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { clearResult, saveMatchDetails, saveScore, saveWalkover, setDeadline, setLive } from "@/app/actions/organiser";
import { acceptReport } from "@/app/actions/scores";
import { lastDay } from "@/lib/days";
import { getDb } from "@/lib/db";
import { entries, matches, resultLog, scoreReports, users } from "@/lib/db/schema";
import { formatDay, formatWhen, toLocalInput } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { sameScore, sayScore } from "@/lib/results";
import { Ago } from "./Bits";
import { name } from "./Match";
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

// Everything staff can do to one match.
export default function MatchEditor({ m, cupId, phones, reports, log, where }: { m: MatchView; cupId: number; phones: Map<number, string>; reports: Said[]; log: Logged[]; where?: boolean }) {
  const done = m.state === "done";
  const needsYou = needs(m, reports);
  const summary = done ? (m.walkover ? (m.winnerId ? "no-show" : "not played") : `${m.homeScore}–${m.awayScore}${m.homePens !== null ? ` (${m.homePens}–${m.awayPens} pens)` : ""}`) : m.state === "live" ? "live now" : m.playAt ? formatWhen(m.playAt) : m.dueAt ? `play by ${formatDay(lastDay(m.dueAt))}` : "no time set";
  const box = (field: string, label: string, value: number | null, required = false) =>
    <Field label={label}><input name={field} type="number" min={0} max={99} inputMode="numeric" required={required} defaultValue={value ?? ""} /></Field>;
  return (
    <details className={`editor ${m.state}`} open={needsYou || undefined}>
      <summary><span>{name(m, "home")} v {name(m, "away")}</span><small>{where && `${m.label}, `}{summary}</small>{needsYou ? <b className="badge">Needs you</b> : !done && reports.length > 0 && <small>waiting for the other player</small>}</summary>
      {!done && m.chasedAt && <p>The deadline has passed. Enter the score, choose a winner, or give them more time.</p>}
      {reports.length > 0 && <ul className="people">{reports.map((r) => (
        <li key={r.id}><div><b>{r.entryId === m.homeId ? name(m, "home") : name(m, "away")}</b><span>says {sayScore(r)}</span>{r.hasShot && <a href={`/api/shots/${r.id}`} target="_blank">See screenshot</a>}</div>
          {!done && <ActionButton action={acceptReport.bind(null, r.id)} confirm="Tap to make it final">Use this</ActionButton>}</li>
      ))}</ul>}
      {!(done && m.stage === "flag") && <ActionForm key={`${m.homeScore}-${m.awayScore}-${m.homePens}-${m.awayPens}`} action={saveScore.bind(null, cupId, m.id)} submit="Save result" className="grid2">
        {box("home", `${name(m, "home")} goals`, m.homeScore, true)}{box("away", `${name(m, "away")} goals`, m.awayScore, true)}
        {m.stage === "ko" && <>{box("homePens", "Penalties, if level", m.homePens)}{box("awayPens", "Penalties, if level", m.awayPens)}</>}
        <ShotInput hint="Optional. The two players and your team can see it." />
      </ActionForm>}
      {log.length > 0 && <div className="log"><b>Result history</b><ul>{log.map((l) => <li key={l.id}>{l.text}{l.by && ` (${l.by})`}, <Ago date={l.createdAt} />{l.hasShot && <> <a href={`/api/shots/result/${l.id}`} target="_blank">See screenshot</a></>}</li>)}</ul></div>}
      {!(done && m.stage === "flag") && <div className="acts">
        <ActionButton action={saveWalkover.bind(null, cupId, m.id, "home")} className="btn small line" confirm={`${name(m, "away")} didn't show?`}>{name(m, "home")} by no-show</ActionButton>
        <ActionButton action={saveWalkover.bind(null, cupId, m.id, "away")} className="btn small line" confirm={`${name(m, "home")} didn't show?`}>{name(m, "away")} by no-show</ActionButton>
        {done && <ActionButton action={clearResult.bind(null, cupId, m.id)} className="btn small line" confirm="Tap to remove result">Remove result</ActionButton>}
      </div>}
      <details className="more-edit"><summary>Time, stream and contact</summary>
      <div className="acts">{[m.home, m.away].map((p) => p && phones.get(p.id) && <a key={p.id} className="btn small line" href={wa(phones.get(p.id)!)} target="_blank" rel="noopener">Message {p.name}</a>)}
        {!done && <ActionButton action={setLive.bind(null, cupId, m.id, m.state !== "live")}>{m.state === "live" ? "Take off air" : "Mark as live"}</ActionButton>}</div>
      {!done && m.dueAt && <ActionForm key={m.dueAt.toISOString()} action={setDeadline.bind(null, cupId, { match: m.id })} submit="Save deadline" tone="btn small line" className="inline"><Field label="Play by the end of"><input name="day" type="date" required defaultValue={toLocalInput(lastDay(m.dueAt)).slice(0, 10)} /></Field></ActionForm>}
      <ActionForm key={toLocalInput(m.playAt) + m.streamUrl} action={saveMatchDetails.bind(null, cupId, m.id)} submit="Save details" tone="btn line" className="grid2">
        <Field label="Kick-off"><input name="playAt" type="datetime-local" defaultValue={toLocalInput(m.playAt)} /></Field>
        <Field label="YouTube link for this match"><input name="streamUrl" type="url" placeholder="https://" defaultValue={m.streamUrl} /></Field>
      </ActionForm>
      </details>
    </details>
  );
}
