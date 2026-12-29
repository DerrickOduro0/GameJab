import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  addEntry, deleteCup, makeDraw, setEntry, setDeadline, setOut, setRoundTime, setSignups, startKnockout, undoDraw, undoKnockout, updateCup,
} from "@/app/actions/organiser";
import CupForm from "@/components/CupForm";
import MatchEditor, { listLog, listSaid, needs, wa } from "@/components/MatchEditor";
import Organiser from "@/components/Organiser";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import Standings, { Key } from "@/components/Standings";
import { isBye } from "@/lib/cup";
import { hasKnockout } from "@/lib/league";
import { getDb } from "@/lib/db";
import { cups, entries, type Entry } from "@/lib/db/schema";
import { viewCup, type MatchView } from "@/lib/queries";
import { isOverdue, STATUS } from "@/lib/status";


function EntryRow({ e, locked, table = false }: { e: Entry; locked: boolean; table?: boolean }) {
  return (
    <li>
      <div><b>{e.name}</b><span>{e.outAt ? "Taken out" : e.userId ? "Has an account" : "Added by you"}</span>{e.phone && <a href={wa(e.phone)} target="_blank" rel="noopener">WhatsApp {e.phone}</a>}</div>
      {table && <ActionButton action={setOut.bind(null, e.cupId, e.id, e.outAt === null)} className="btn small line" confirm={e.outAt ? "Tap to put them back" : "Give their matches to opponents?"}>{e.outAt ? "Put back" : "Take out"}</ActionButton>}
      {!locked && <div className="acts">
        {e.status !== "approved" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "approved")}>Confirm</ActionButton>}
        {e.status !== "declined" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "declined")} className="btn small line" confirm="Tap to remove">{e.status === "approved" ? "Remove" : "Decline"}</ActionButton>}
      </div>}
    </li>
  );
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ round?: string }> }) {
  const { round } = await searchParams;
  const owner = (await requireCupStaff()).role === "organiser";
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  const db = await getDb();
  const [cup] = await db.select().from(cups).where(eq(cups.id, id));
  if (!cup) notFound();
  const [reports, people, view, log] = await Promise.all([
    listSaid(id),
    db.select().from(entries).where(eq(entries.cupId, id)).orderBy(asc(entries.createdAt), asc(entries.id)), viewCup(cup),
    listLog(id)]);
  if (!owner) for (const e of people) e.phone = ""; // only the organiser sees phone numbers
  if (cup.format.kind === "flag") redirect("/organiser/flag");
  const drawn = cup.status === "live" || cup.status === "finished";
  const by = (s: Entry["status"]) => people.filter((e) => e.status === s);
  const [pending, approved, declined] = [by("pending"), by("approved"), by("declined")];
  const phones = new Map(people.filter((e) => e.phone).map((e) => [e.id, e.phone]));
  const late = isOverdue(cup);
  // One round at a time, because a league can have hundreds of matches.
  const parts = [...Array.from({ length: view.days }, (_, r) => ({ stage: "table" as const, r })), ...Array.from({ length: view.rounds }, (_, r) => ({ stage: "ko" as const, r }))]
    .map((x) => ({ ...x, key: `${x.stage}-${x.r}`, list: view.matches.filter((m) => m.stage === x.stage && m.round === x.r && !(x.stage === "ko" && isBye(m))) }))
    .map((x) => ({ ...x, title: x.stage === "table" ? `Matchday ${x.r + 1}` : view.matches.find((m) => m.stage === "ko" && m.round === x.r)!.label }));
  const part = parts.find((x) => x.key === round) ?? parts.find((x) => x.list.some((m) => m.state !== "done" && m.home && m.away)) ?? parts.findLast((x) => x.list.some((m) => m.home && m.away)) ?? parts.at(-1);
  const ready = part?.list.filter((m) => m.home && m.away) ?? [];
  const said = (m: MatchView) => reports.filter((r) => r.matchId === m.id);
  const waitingForYou = view.matches.filter((m) => needs(m, said(m)));
  const edit = (m: MatchView) => <MatchEditor key={m.id} m={m} cupId={id} phones={phones} reports={said(m)} log={log.filter((l) => l.matchId === m.id)} where={waitingForYou.includes(m)} />;
  const tableDone = view.days > 0 && view.matches.every((m) => m.stage === "ko" || m.state === "done");
  const canStart = tableDone && view.rounds === 0 && hasKnockout(cup.format);
  const next = {
    draft: "Open sign-ups when you're ready. The cup shows on the site from then on.",
    open: `${approved.length} of ${cup.capacity} places confirmed. Make the draw when you have your players.`,
    closed: `${approved.length} players confirmed. Make the draw to start the cup.`,
    live: canStart ? "Every table match is done. Check the table, then start the knockout." : "Players report their own scores, and they count when both agree. Anything marked “Needs you” is yours to decide.",
    finished: view.champion ? `${view.champion.name} won.` : "Finished. The top of each group won it.",
  }[cup.status];
  return (
    <Organiser title={cup.name} actions={<span className={`status ${cup.status}`}>{STATUS[cup.status]}</span>}>
      {late && <div className="card warn"><h3>The start time has passed</h3><p>{approved.length > 1 ? "Make the draw to start now, or choose a new date under Details." : "You need at least 2 confirmed players. Choose a new date and share the link."} Players see “New date coming soon” until then.</p><a className="btn small" href="#details">Choose a new date</a></div>}
      <div className="card next"><p>{next}</p><div className="acts">
        {(cup.status === "draft" || cup.status === "closed") && <ActionButton className="btn" action={setSignups.bind(null, id, true)}>Open sign-ups</ActionButton>}
        {cup.status === "open" && <ActionButton className="btn line" action={setSignups.bind(null, id, false)}>Close sign-ups</ActionButton>}
        {!drawn && approved.length > 1 && <ActionButton className="btn" action={makeDraw.bind(null, id)} confirm={`Draw ${approved.length} players now?`}>Make the draw</ActionButton>}
        {canStart && <ActionButton className="btn" action={startKnockout.bind(null, id)} confirm="Is the table right? Tap to start">Start the knockout</ActionButton>}
        {cup.status !== "draft" && <Link className="btn line" href={`/cups/${cup.slug}`}>See it on the site</Link>}
      </div></div>

      {drawn && view.tables.length > 0 && <details className="card" open={cup.status === "finished"}><summary>{view.tables.length > 1 ? "Group tables" : "Table"}</summary><Key format={cup.format} />{view.tables.map((t) => <div key={t.name}>{view.tables.length > 1 && <h3>{t.name}</h3>}<Standings table={t} format={cup.format} /></div>)}</details>}
      {waitingForYou.length > 0 && <div className="card"><h3>Needs you</h3>{waitingForYou.map(edit)}</div>}
      {drawn && part && <><h2>Matches</h2>
        {parts.length > 1 && <nav className="chips" aria-label="Rounds">{parts.map((x) => <Link key={x.key} href={`/organiser/cups/${id}?round=${x.key}`} aria-current={x === part ? "true" : undefined} scroll={false}>{x.title}</Link>)}</nav>}
        <div className="card" key={part.key}><h3>{part.title}</h3>
          {ready.filter((m) => !waitingForYou.includes(m)).map((m) => edit(m))}
          {ready.length < part.list.length && <p>{part.list.length - ready.length} waiting on the round before.</p>}
          {cup.roundDays > 0 ? ready.some((m) => m.state !== "done") && <ActionForm key={part.key} action={setDeadline.bind(null, id, { stage: part.stage, round: part.r })} submit="Set for the round" tone="btn small line" className="inline"><Field label="Same deadline for every match"><input name="day" type="date" required /></Field></ActionForm>
            : part.list.some((m) => m.state !== "done") && <ActionForm key={part.key} action={setRoundTime.bind(null, id, part.stage, part.r)} submit="Set for the round" tone="btn small line" className="inline"><Field label="Same kick-off for every match"><input name="playAt" type="datetime-local" /></Field></ActionForm>}
        </div></>}

      <details className="card fold" open={!drawn}><summary>Players ({approved.length}{pending.length > 0 && `, ${pending.length} waiting`})</summary><div>
        {pending.length > 0 && <><h3>Waiting for you</h3><ul className="people">{pending.map((e) => <EntryRow key={e.id} e={e} locked={drawn} />)}</ul></>}
        <h3>Confirmed players</h3>
        {approved.length ? <ul className="people">{approved.map((e) => <EntryRow key={e.id} e={e} locked={drawn} table={view.days > 0 && view.rounds === 0} />)}</ul> : <p>Nobody yet.</p>}
        {declined.length > 0 && <details><summary>Declined ({declined.length})</summary><ul className="people">{declined.map((e) => <EntryRow key={e.id} e={e} locked={drawn} />)}</ul></details>}
        {!drawn && <details><summary>Add a player yourself</summary><ActionForm action={addEntry.bind(null, id)} submit="Add player" reset className="grid2">
          <Field label="In-game username"><input name="gameName" required maxLength={24} /></Field>
          {owner && <Field label="WhatsApp number" hint="Optional. With country code, like +233 24 123 4567."><input name="phone" type="tel" maxLength={24} /></Field>}</ActionForm></details>}
      </div></details>

      <details className="card fold" id="details" open={late}><summary>Edit details</summary><CupForm cup={cup} action={updateCup.bind(null, id)} submit="Save details" /></details>

      {owner && <details className="card fold"><summary>{drawn ? "Undo or delete" : "Delete"}</summary><div><div className="acts">
        {view.days > 0 && view.rounds > 0 && <ActionButton action={undoKnockout.bind(null, id)} className="btn line" confirm="Remove the knockout and its results?">Undo the knockout</ActionButton>}
        {drawn && <ActionButton action={undoDraw.bind(null, id)} className="btn line" confirm="Remove the draw and all results?">Undo the draw</ActionButton>}
        <ActionButton action={deleteCup.bind(null, id)} className="btn line" confirm="Delete this cup for good?">Delete cup</ActionButton>
      </div><p>Deleting a cup also deletes its entries and phone numbers. It can&apos;t be undone.</p></div></details>}
    </Organiser>
  );
}
