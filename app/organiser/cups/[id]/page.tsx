import { and, asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addEntry, clearResult, deleteCup, makeDraw, saveMatchDetails, saveScore, saveWalkover, setEntry, setDeadline, setLive, setRoundTime, setSignups, undoDraw, updateCup,
} from "@/app/actions/organiser";
import { acceptReport } from "@/app/actions/scores";
import CupForm from "@/components/CupForm";
import { name } from "@/components/Match";
import Organiser from "@/components/Organiser";
import ShotInput from "@/components/ShotInput";
import { Ago } from "@/components/Bits";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { isBye, roundName } from "@/lib/cup";
import { getDb } from "@/lib/db";
import { cups, entries, matches, resultLog, scoreReports, users, type Entry } from "@/lib/db/schema";
import { lastDay } from "@/lib/days";
import { formatDay, formatWhen, toLocalInput } from "@/lib/format";
import { viewCup, type MatchView } from "@/lib/queries";
import { sameScore, sayScore } from "@/lib/results";
import { isOverdue, STATUS } from "@/lib/status";

const wa = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

function EntryRow({ e, locked }: { e: Entry; locked: boolean }) {
  return (
    <li>
      <div><b>{e.name}</b><span>{e.userId ? "Has an account" : "Added by you"}</span>{e.phone && <a href={wa(e.phone)} target="_blank" rel="noopener">WhatsApp {e.phone}</a>}</div>
      {!locked && <div className="acts">
        {e.status !== "approved" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "approved")}>Confirm</ActionButton>}
        {e.status !== "declined" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "declined")} className="btn small line" confirm="Tap to remove">{e.status === "approved" ? "Remove" : "Decline"}</ActionButton>}
      </div>}
    </li>
  );
}

type Said = { id: number; matchId: number; entryId: number | null; noShow: boolean; home: number | null; away: number | null; homePens: number | null; awayPens: number | null; hasShot: boolean };

type Logged = { id: number; matchId: number; text: string; by: string | null; createdAt: Date; hasShot: boolean };

function MatchEditor({ m, cupId, phones, reports, log }: { m: MatchView; cupId: number; phones: Map<number, string>; reports: Said[]; log: Logged[] }) {
  const done = m.state === "done";
  const needsYou = !done && (m.chasedAt !== null || reports.some((r) => r.noShow) || (reports.length > 1 && !sameScore(reports[0], reports[1])) || (reports.length === 1 && [m.home, m.away].some((p) => !p?.username)));
  const summary = done ? (m.walkover ? "no-show" : `${m.homeScore}–${m.awayScore}${m.homePens !== null ? ` (${m.homePens}–${m.awayPens} pens)` : ""}`) : m.state === "live" ? "live now" : m.playAt ? formatWhen(m.playAt) : m.dueAt ? `play by ${formatDay(lastDay(m.dueAt))}` : "no time set";
  const box = (field: string, label: string, value: number | null, required = false) =>
    <Field label={label}><input name={field} type="number" min={0} max={99} inputMode="numeric" required={required} defaultValue={value ?? ""} /></Field>;
  return (
    <details className={`editor ${m.state}`} open={needsYou || undefined}>
      <summary><span>{name(m, "home")} v {name(m, "away")}</span><small>{summary}</small>{needsYou ? <b className="badge">Needs you</b> : !done && reports.length > 0 && <small>waiting for the other player</small>}</summary>
      {!done && m.chasedAt && <p>The deadline has passed. Enter the score, choose who goes through, or give them more time.</p>}
      {reports.length > 0 && <ul className="people">{reports.map((r) => (
        <li key={r.id}><div><b>{r.entryId === m.homeId ? name(m, "home") : name(m, "away")}</b><span>says {sayScore(r)}</span>{r.hasShot && <a href={`/api/shots/${r.id}`} target="_blank">See screenshot</a>}</div>
          {!done && <ActionButton action={acceptReport.bind(null, r.id)} confirm="Tap to make it final">Use this</ActionButton>}</li>
      ))}</ul>}
      <div className="acts">{[m.home, m.away].map((p) => p && phones.get(p.id) && <a key={p.id} className="btn small line" href={wa(phones.get(p.id)!)} target="_blank" rel="noopener">Message {p.name}</a>)}
        {!done && <ActionButton action={setLive.bind(null, cupId, m.id, m.state !== "live")}>{m.state === "live" ? "Take off air" : "Mark as live"}</ActionButton>}</div>
      <ActionForm key={`${m.homeScore}-${m.awayScore}-${m.homePens}-${m.awayPens}`} action={saveScore.bind(null, cupId, m.id)} submit="Save result" className="grid2">
        {box("home", `${name(m, "home")} goals`, m.homeScore, true)}{box("away", `${name(m, "away")} goals`, m.awayScore, true)}
        {box("homePens", "Penalties, if level", m.homePens)}{box("awayPens", "Penalties, if level", m.awayPens)}
        <ShotInput hint="Optional. The two players and your team can see it." />
      </ActionForm>
      {log.length > 0 && <div className="log"><b>Result history</b><ul>{log.map((l) => <li key={l.id}>{l.text}{l.by && ` (${l.by})`}, <Ago date={l.createdAt} />{l.hasShot && <> <a href={`/api/shots/result/${l.id}`} target="_blank">See screenshot</a></>}</li>)}</ul></div>}
      <div className="acts">
        <ActionButton action={saveWalkover.bind(null, cupId, m.id, "home")} className="btn small line" confirm={`${name(m, "away")} didn't show?`}>{name(m, "home")} by no-show</ActionButton>
        <ActionButton action={saveWalkover.bind(null, cupId, m.id, "away")} className="btn small line" confirm={`${name(m, "home")} didn't show?`}>{name(m, "away")} by no-show</ActionButton>
        {done && <ActionButton action={clearResult.bind(null, cupId, m.id)} className="btn small line" confirm="Tap to remove result">Remove result</ActionButton>}
      </div>
      {!done && m.dueAt && <ActionForm key={m.dueAt.toISOString()} action={setDeadline.bind(null, cupId, { match: m.id })} submit="Save deadline" tone="btn small line" className="inline"><Field label="Play by the end of"><input name="day" type="date" required defaultValue={toLocalInput(lastDay(m.dueAt)).slice(0, 10)} /></Field></ActionForm>}
      <ActionForm key={toLocalInput(m.playAt) + m.streamUrl} action={saveMatchDetails.bind(null, cupId, m.id)} submit="Save details" tone="btn line" className="grid2">
        <Field label="Kick-off"><input name="playAt" type="datetime-local" defaultValue={toLocalInput(m.playAt)} /></Field>
        <Field label="YouTube link for this match"><input name="streamUrl" type="url" placeholder="https://" defaultValue={m.streamUrl} /></Field>
      </ActionForm>
    </details>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const owner = (await requireCupStaff()).role === "organiser";
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  const db = await getDb();
  const [cup] = await db.select().from(cups).where(eq(cups.id, id));
  if (!cup) notFound();
  const [reports, people, view, log] = await Promise.all([
    db.select({ id: scoreReports.id, matchId: scoreReports.matchId, entryId: entries.id, noShow: scoreReports.noShow, home: scoreReports.home, away: scoreReports.away, homePens: scoreReports.homePens, awayPens: scoreReports.awayPens, hasShot: sql<boolean>`${scoreReports.shot} is not null` })
      .from(scoreReports).innerJoin(matches, eq(matches.id, scoreReports.matchId)).leftJoin(entries, and(eq(entries.cupId, matches.cupId), eq(entries.userId, scoreReports.userId))).where(eq(matches.cupId, id)).orderBy(asc(scoreReports.id)),
    db.select().from(entries).where(eq(entries.cupId, id)).orderBy(asc(entries.createdAt), asc(entries.id)), viewCup(cup),
    db.select({ id: resultLog.id, matchId: resultLog.matchId, text: resultLog.text, by: users.username, createdAt: resultLog.createdAt, hasShot: sql<boolean>`${resultLog.shot} is not null` })
      .from(resultLog).innerJoin(matches, eq(matches.id, resultLog.matchId)).leftJoin(users, eq(users.id, resultLog.userId)).where(eq(matches.cupId, id)).orderBy(asc(resultLog.id))]);
  if (!owner) for (const e of people) e.phone = ""; // only the organiser sees phone numbers
  const drawn = cup.status === "live" || cup.status === "finished";
  const by = (s: Entry["status"]) => people.filter((e) => e.status === s);
  const [pending, approved, declined] = [by("pending"), by("approved"), by("declined")];
  const phones = new Map(people.filter((e) => e.phone).map((e) => [e.id, e.phone]));
  const next = {
    draft: "Open sign-ups when you're ready. The cup shows on the site from then on.",
    open: `${approved.length} of ${cup.capacity} places confirmed. Make the draw when you have your players.`,
    closed: `${approved.length} players confirmed. Make the draw to start the cup.`,
    live: "Players report their own scores, and winners move forward when both agree. Anything marked “Needs you” is yours to decide.",
    finished: `${view.champion?.name} won the cup.`,
  }[cup.status];
  const late = isOverdue(cup);
  return (
    <Organiser title={cup.name} actions={<span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>}>
      {late && <div className="card warn"><h3>The start time has passed</h3><p>{approved.length > 1 ? "Make the draw to start now, or choose a new date under Details." : "You need at least 2 confirmed players. Choose a new date and share the link."} Players see “New date coming soon” until then.</p><a className="btn small" href="#details">Choose a new date</a></div>}
      <div className="card next"><p>{next}</p><div className="acts">
        {(cup.status === "draft" || cup.status === "closed") && <ActionButton className="btn" action={setSignups.bind(null, id, true)}>Open sign-ups</ActionButton>}
        {cup.status === "open" && <ActionButton className="btn line" action={setSignups.bind(null, id, false)}>Close sign-ups</ActionButton>}
        {!drawn && approved.length > 1 && <ActionButton className="btn" action={makeDraw.bind(null, id)} confirm={`Draw ${approved.length} players now?`}>Make the draw</ActionButton>}
        {cup.status !== "draft" && <Link className="btn line" href={`/cups/${cup.slug}`}>See it on the site</Link>}
      </div></div>

      {drawn && <><h2>Matches</h2>{Array.from({ length: view.rounds }, (_, r) => {
        const all = view.matches.filter((m) => m.round === r && !isBye(m));
        const ready = all.filter((m) => m.home && m.away);
        return <div className="card" key={r}><h3>{roundName(r, view.rounds)}</h3>
          {ready.map((m) => <MatchEditor key={m.id} m={m} cupId={id} phones={phones} reports={reports.filter((r) => r.matchId === m.id)} log={log.filter((l) => l.matchId === m.id)} />)}
          {ready.length < all.length && <p>{all.length - ready.length} waiting on the round before.</p>}
          {cup.roundDays > 0 ? ready.some((m) => m.state !== "done") && <ActionForm action={setDeadline.bind(null, id, { round: r })} submit="Set for the round" tone="btn small line" className="inline"><Field label="Same deadline for every match"><input name="day" type="date" required /></Field></ActionForm>
            : all.some((m) => m.state !== "done") && <ActionForm action={setRoundTime.bind(null, id, r)} submit="Set for the round" tone="btn small line" className="inline"><Field label="Same kick-off for every match"><input name="playAt" type="datetime-local" /></Field></ActionForm>}
        </div>;
      })}</>}

      <h2>Entries</h2>
      <div className="card">
        {pending.length > 0 && <><h3>Waiting for you</h3><ul className="people">{pending.map((e) => <EntryRow key={e.id} e={e} locked={drawn} />)}</ul></>}
        <h3>Confirmed players</h3>
        {approved.length ? <ul className="people">{approved.map((e) => <EntryRow key={e.id} e={e} locked={drawn} />)}</ul> : <p>Nobody yet.</p>}
        {declined.length > 0 && <details><summary>Declined ({declined.length})</summary><ul className="people">{declined.map((e) => <EntryRow key={e.id} e={e} locked={drawn} />)}</ul></details>}
        {!drawn && <details><summary>Add a player yourself</summary><ActionForm action={addEntry.bind(null, id)} submit="Add player" reset className="grid2">
          <Field label="In-game username"><input name="gameName" required maxLength={24} /></Field>
          {owner && <Field label="WhatsApp number" hint="Optional. With country code, like +233 24 123 4567."><input name="phone" type="tel" maxLength={24} /></Field>}</ActionForm></details>}
      </div>

      <h2 id="details">Details</h2>
      <CupForm cup={cup} action={updateCup.bind(null, id)} submit="Save details" />

      {owner && <><h2>Danger zone</h2>
      <div className="card"><div className="acts">
        {drawn && <ActionButton action={undoDraw.bind(null, id)} className="btn line" confirm="Remove the draw and all results?">Undo the draw</ActionButton>}
        <ActionButton action={deleteCup.bind(null, id)} className="btn line" confirm="Delete this cup for good?">Delete cup</ActionButton>
      </div><p>Deleting a cup also deletes its entries and phone numbers. It can&apos;t be undone.</p></div></>}
    </Organiser>
  );
}
