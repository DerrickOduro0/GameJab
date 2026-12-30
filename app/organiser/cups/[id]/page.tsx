import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  addEntry, deleteCup, hideCup, makeDraw, setPrizeGiven, setEntry, setDeadline, setOut, setRoundTime, setSignups, startKnockout, undoDraw, undoKnockout, updateCup,
} from "@/app/actions/organiser";
import CupPicture from "@/components/CupPicture";
import CupForm from "@/components/CupForm";
import MatchEditor, { listLog, listSaid, needs, wa } from "@/components/MatchEditor";
import Organiser from "@/components/Organiser";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { Crest } from "@/components/Crest";
import Halves from "@/components/Halves";
import { Share } from "@/components/Live";
import { listReserves } from "@/lib/places";
import { turnedUp } from "@/lib/record";
import { isBye } from "@/lib/cup";
import { hasKnockout } from "@/lib/league";
import { getDb } from "@/lib/db";
import { cups, entries, type Entry } from "@/lib/db/schema";
import { viewCup, type MatchView } from "@/lib/queries";
import type { Look } from "@/lib/look";
import { isOverdue } from "@/lib/status";


function EntryRow({ e, look, locked, table = false, up }: { e: Entry; look?: Look | null; locked: boolean; table?: boolean; up?: { played: number; due: number } }) {
  return (
    <li>
      <div className="who-row"><Crest name={e.name} look={look} size={28} /><span><b>{e.name}</b><small>{e.outAt ? "Taken out" : e.userId ? "" : "Added by you"}{e.phone && <>{!e.userId && ", "}<a href={wa(e.phone)} target="_blank" rel="noopener">WhatsApp {e.phone}</a></>}</small>{up && up.due > 0 && <small className={up.due >= 3 && up.played / up.due < 0.7 ? "shaky" : undefined}>Played {up.played} of {up.due} {up.due === 1 ? "match" : "matches"}</small>}{e.userId && !up?.due && <small>No matches here yet</small>}</span></div>
      {table && <ActionButton action={setOut.bind(null, e.cupId, e.id, e.outAt === null)} className="btn small line" confirm={e.outAt ? "Tap to put them back" : "Give their matches to opponents?"}>{e.outAt ? "Put back" : "Take out"}</ActionButton>}
      {!locked && <div className="acts">
        {e.status !== "approved" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "approved")}>Confirm</ActionButton>}
        {e.status !== "declined" && <ActionButton action={setEntry.bind(null, e.cupId, e.id, "declined")} className="btn small line" confirm="Tap to remove">{e.status === "approved" ? "Remove" : "Decline"}</ActionButton>}
      </div>}
    </li>
  );
}

// Where the cup is, from sign-ups to the winner.
const STAGES = ["Sign-ups", "Draw", "Matches", "Winner"];

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ round?: string; tab?: string; match?: string }> }) {
  const { round, tab: asked, match } = await searchParams;
  const owner = (await requireCupStaff()).role === "organiser";
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  const db = await getDb();
  const [cup] = await db.select().from(cups).where(eq(cups.id, id));
  if (!cup) notFound();
  if (cup.hiddenAt) redirect("/organiser");
  const [reports, people, view, log, waiting] = await Promise.all([
    listSaid(id),
    db.select().from(entries).where(eq(entries.cupId, id)).orderBy(asc(entries.createdAt), asc(entries.id)), viewCup(cup),
    listLog(id), listReserves(id)]);
  const ups = await turnedUp(people.flatMap((e) => e.userId ?? []));
  if (!owner) for (const e of [...people, ...waiting]) e.phone = ""; // only the organiser sees phone numbers
  if (cup.format.kind === "flag") redirect("/organiser/flag");
  if (cup.format.kind === "friendly") redirect("/organiser");
  const drawn = cup.status === "live" || cup.status === "finished";
  const by = (s: Entry["status"]) => people.filter((e) => e.status === s);
  const [pending, approved, declined] = [by("pending"), by("approved"), by("declined")];
  const phones = new Map(people.filter((e) => e.phone).map((e) => [e.id, e.phone]));
  const late = isOverdue(cup);
  // One round at a time, because a league can have hundreds of matches.
  const parts = [...Array.from({ length: view.days }, (_, r) => ({ stage: "table" as const, r })), ...Array.from({ length: view.rounds }, (_, r) => ({ stage: "ko" as const, r }))]
    .map((x) => ({ ...x, key: `${x.stage}-${x.r}`, list: view.matches.filter((m) => m.stage === x.stage && m.round === x.r && !(x.stage === "ko" && isBye(m))) }))
    .map((x) => ({ ...x, title: x.stage === "table" ? `Matchday ${x.r + 1}` : view.matches.find((m) => m.stage === "ko" && m.round === x.r)!.label }));
  const wanted = Number(match) || 0;
  const part = parts.find((x) => x.key === round) ?? parts.find((x) => x.list.some((m) => m.id === wanted)) ?? parts.find((x) => x.list.some((m) => m.state !== "done" && m.home && m.away)) ?? parts.findLast((x) => x.list.some((m) => m.home && m.away)) ?? parts.at(-1);
  const ready = part?.list.filter((m) => m.home && m.away) ?? [];
  const said = (m: MatchView) => reports.filter((r) => r.matchId === m.id);
  const waitingForYou = view.matches.filter((m) => needs(m, said(m)));
  const edit = (m: MatchView) => <MatchEditor key={m.id} m={m} cupId={id} phones={phones} reports={said(m)} log={log.filter((l) => l.matchId === m.id)} where={waitingForYou.includes(m)} open={m.id === wanted} />;
  const tableDone = view.days > 0 && view.matches.every((m) => m.stage === "ko" || m.state === "done");
  const canStart = tableDone && view.rounds === 0 && hasKnockout(cup.format);
  const next = {
    draft: "Only your team can see this. Open sign-ups when you're ready.",
    open: approved.length > 1 ? "Share the link to get more players, or make the draw when you have enough." : "Share the link so players can enter. You need at least 2 to make the draw.",
    closed: approved.length > 1 ? "Sign-ups are closed. Make the draw to start." : "Sign-ups are closed. You need at least 2 confirmed players.",
    live: canStart ? "Every table match is done. Check the table, then start the knockout."
      : waitingForYou.length ? `${waitingForYou.length} ${waitingForYou.length === 1 ? "match needs" : "matches need"} you to decide the result.`
        : "Players send their own scores, and they count when both agree. You can also enter any result yourself.",
    finished: view.champion ? `${view.champion.name} won.` : "Finished. The top of each group won it.",
  }[cup.status];
  const here = `/organiser/cups/${id}`;
  const tabs = [...(drawn ? [["results", "Results"]] : []), ["players", `Players${pending.length ? ` (${pending.length} new)` : ""}`], ["settings", "Settings"]] as [string, string][];
  const tab = tabs.find(([k]) => k === asked)?.[0] ?? tabs[0][0];
  const stage = { draft: 0, open: 0, closed: 1, live: 2, finished: 3 }[cup.status];
  const looks = new Map(view.players.map((p) => [p.id, p.look]));
  const row = (e: Entry) => <EntryRow key={e.id} e={e} look={looks.get(e.id)} locked={drawn} up={ups.get(e.userId ?? 0)} table={e.status === "approved" && view.days > 0 && view.rounds === 0} />;
  return (
    <Organiser title={cup.name} back={["/organiser", "Dashboard"]} actions={cup.status !== "draft" && <Link className="btn small line" href={`/cups/${cup.slug}`}>View page</Link>}>
      <ol className="stages">{STAGES.map((x, i) => <li key={x} className={i < stage ? "past" : i === stage ? "now" : undefined} aria-current={i === stage ? "step" : undefined}>{x}</li>)}</ol>
      {late ? <div className="card next warn"><h3>The start time has passed</h3><p>{approved.length > 1 ? "Make the draw to start now, or choose a new date." : "You need at least 2 confirmed players. Choose a new date and share the link."} Players see “New date coming soon” until then.</p><div className="acts">
          {approved.length > 1 && <ActionButton className="btn" action={makeDraw.bind(null, id)} confirm={`Draw ${approved.length} players now?`}>Make the draw</ActionButton>}<Link className="btn line" href={`${here}?tab=settings`}>Choose a new date</Link></div></div>
        : <div className="card next"><p>{next}</p><div className="acts">
          {(cup.status === "draft" || cup.status === "closed") && <ActionButton className={cup.status === "draft" || approved.length < 2 ? "btn" : "btn line"} action={setSignups.bind(null, id, true)}>Open sign-ups</ActionButton>}
          {!drawn && approved.length > 1 && <ActionButton className="btn" action={makeDraw.bind(null, id)} confirm={`Draw ${approved.length} players now?`}>Make the draw</ActionButton>}
          {cup.status === "open" && <Share title={cup.name} path={`/cups/${cup.slug}`} className="btn line" label="Share the link" />}
          {cup.status === "open" && <ActionButton className="btn line" action={setSignups.bind(null, id, false)}>Close sign-ups</ActionButton>}
          {canStart && <><ActionButton className="btn" action={startKnockout.bind(null, id)} confirm="Is the table right? Tap to start">Start the knockout</ActionButton><Link className="btn line" href={`/cups/${cup.slug}?view=table`}>Check the table</Link></>}
          {cup.status === "finished" && cup.prize && cup.championId && (cup.prizeGivenAt ? <><span className="yes">{cup.prize} given to {view.champion?.name}</span><ActionButton className="btn small line" action={setPrizeGiven.bind(null, id, false)} confirm="Tap if it wasn't given">Undo</ActionButton></> : <ActionButton className="btn" action={setPrizeGiven.bind(null, id, true)} confirm="Has the winner got it?">{`I gave ${view.champion?.name ?? "the winner"} the prize (${cup.prize})`}</ActionButton>)}
        </div></div>}
      <Halves links={tabs.map(([k, label]) => [`${here}?tab=${k}`, label])} on={`${here}?tab=${tab}`} />

      {tab === "results" && part && <>
        {waitingForYou.length > 0 && <section className="matchlist"><h2>Needs you</h2>{waitingForYou.map(edit)}</section>}
        {parts.length > 1 && <nav className="chips" aria-label="Rounds">{parts.map((x) => <Link key={x.key} href={`${here}?tab=results&round=${x.key}`} aria-current={x === part ? "true" : undefined} scroll={false}>{x.title}</Link>)}</nav>}
        <section className="matchlist" key={part.key}><div className="ends"><h2>{part.title}</h2><small>{part.list.filter((m) => m.state === "done").length} of {part.list.length} played</small></div>
          <p className="hint">Tap a match to enter or change its result.</p>
          {ready.filter((m) => !waitingForYou.includes(m)).map((m) => edit(m))}
          {ready.length < part.list.length && <p className="hint">{part.list.length - ready.length} more {part.list.length - ready.length === 1 ? "match" : "matches"} waiting on the round before.</p>}
          {part.list.some((m) => m.state !== "done") && <details className="card fold round-time"><summary>{cup.roundDays > 0 ? "Change the deadline for this round" : "Set one kick-off for this round"}</summary>
            {cup.roundDays > 0 ? <ActionForm key={part.key} action={setDeadline.bind(null, id, { stage: part.stage, round: part.r })} submit="Set for the round" tone="btn small" className="inline"><Field label="Everyone plays by the end of"><input name="day" type="date" required /></Field></ActionForm>
              : <ActionForm key={part.key} action={setRoundTime.bind(null, id, part.stage, part.r)} submit="Set for the round" tone="btn small" className="inline"><Field label="Same kick-off for every match"><input name="playAt" type="datetime-local" /></Field></ActionForm>}</details>}
        </section></>}

      {tab === "players" && <>
        {pending.length > 0 && <div className="card"><h3>Waiting for you ({pending.length})</h3><ul className="people">{pending.map(row)}</ul></div>}
        <div className="card"><h3>In the cup ({approved.length} of {cup.capacity})</h3>
          {approved.length ? <ul className="people">{approved.map(row)}</ul> : <p>Nobody yet. {cup.status === "open" ? "Share the link so players can enter." : cup.status === "draft" ? "Players can enter once sign-ups are open." : ""}</p>}</div>
        {waiting.length > 0 && <div className="card"><h3>Reserve list ({waiting.length})</h3><p className="hint">If a place opens, the first one here gets it and shows up above for you to confirm.</p><ol className="people">{waiting.map((w, i) => <li key={w.id}><div className="who-row"><Crest name={w.name} size={28} /><span><b>{i + 1}. {w.name}</b>{w.phone && <small><a href={wa(w.phone)} target="_blank" rel="noopener">WhatsApp {w.phone}</a></small>}</span></div></li>)}</ol></div>}
        {!drawn && <details className="card fold"><summary>Add a player yourself</summary><ActionForm action={addEntry.bind(null, id)} submit="Add player" reset className="grid2">
          <Field label="In-game username"><input name="gameName" required maxLength={24} /></Field>
          {owner && <Field label="WhatsApp number" hint="Optional. With country code, like +233 24 123 4567."><input name="phone" type="tel" maxLength={24} /></Field>}</ActionForm></details>}
        {declined.length > 0 && <details className="card fold"><summary>Declined ({declined.length})</summary><ul className="people">{declined.map(row)}</ul></details>}
      </>}

      {tab === "settings" && <>
        <CupForm cup={cup} action={updateCup.bind(null, id)} submit="Save changes" />
        <CupPicture key={cup.pictureId ?? 0} id={id} name={cup.name} pictureId={cup.pictureId} focus={cup.pictureFocus} />
        {owner && cup.status === "finished" && <div className="card"><h3>Remove the cup</h3><p>Takes it off the site, with its chat. The results, the title and the rankings all stay. You can bring it back from the dashboard.</p><ActionButton action={hideCup.bind(null, id, true)} className="btn" confirm="Remove it and keep the results?">Remove cup, keep results</ActionButton></div>}
        {owner && <div className="card danger"><h3>{drawn ? "Start again or delete everything" : "Delete"}</h3><p>{drawn && "Undoing the draw removes every result. "}{drawn ? "Deleting wipes the results too, so the winner loses the title and the rankings change. Use it for test cups." : "Deleting also removes the players and their phone numbers."} None of this can be undone.</p><div className="acts">
          {view.days > 0 && view.rounds > 0 && <ActionButton action={undoKnockout.bind(null, id)} className="btn line" confirm="Remove the knockout and its results?">Undo the knockout</ActionButton>}
          {drawn && <ActionButton action={undoDraw.bind(null, id)} className="btn line" confirm="Remove the draw and all results?">Undo the draw</ActionButton>}
          <ActionButton action={deleteCup.bind(null, id)} className="btn line" confirm={drawn ? "Wipe the cup and its results?" : "Delete this cup for good?"}>{drawn ? "Delete cup and results" : "Delete cup"}</ActionButton></div></div>}
      </>}
    </Organiser>
  );
}
