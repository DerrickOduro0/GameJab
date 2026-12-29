import { count, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { acceptTime, clearReminder, offerTime, sayReady, setReminder } from "@/app/actions/plans";
import { getMe } from "@/lib/auth";
import { byWhen, opensAt, readyBy } from "@/lib/days";
import { getDb } from "@/lib/db";
import { devices, entries, plans, scoreReports } from "@/lib/db/schema";
import { formatDay, formatWhen, toLocalInput } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { Countdown } from "./Live";
import { name } from "./Match";
import { ActionButton, ActionForm, Field } from "./ui";

// On the match page, for the two players: when to play, and proof that they turned up.
export default async function MatchPlan({ m, days }: { m: MatchView; days: number }) {
  const me = await getMe();
  if (!me || m.state !== "scheduled" || m.homeId === null || m.awayId === null || (!m.dueAt && !m.playAt)) return null;
  const db = await getDb();
  const people = await db.select({ id: entries.id, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
  const own = people.find((p) => p.userId === me.id);
  if (!own) return null;
  const [rows, [{ n: phones }], said] = await Promise.all([
    db.select().from(plans).where(eq(plans.matchId, m.id)), db.select({ n: count() }).from(devices).where(eq(devices.userId, me.id)),
    db.select({ id: scoreReports.id }).from(scoreReports).where(eq(scoreReports.matchId, m.id)),
  ]);
  const now = new Date(), friendly = m.stage === "friendly";
  const over = m.dueAt !== null && m.dueAt <= now;
  if (said.length || (!m.dueAt && m.playAt! <= now)) return null;
  const mine = rows.find((r) => r.userId === me.id), theirs = rows.find((r) => r.userId !== me.id);
  const rival = own.id === m.homeId ? name(m, "away") : name(m, "home");
  const hasAccount = people.every((p) => p.userId !== null);
  if (over) return <div className="card"><h2>The deadline has passed</h2><p>If you played, report the score below. If not, the result will be settled soon.</p></div>;
  const agreed = m.playAt && m.playAt > now ? m.playAt : null;
  const offer = theirs?.offerAt && theirs.offerAt > now ? theirs.offerAt : null;
  const canReady = m.dueAt && hasAccount && m.dueAt.getTime() - now.getTime() >= readyBy(m);
  const start = friendly ? null : opensAt(m, days), opens = start && start > now ? start : null;
  const limits = { type: "datetime-local", name: "at", required: true, min: toLocalInput(now), max: m.dueAt ? toLocalInput(new Date(m.dueAt.getTime() - 60_000)) : undefined } as const;
  return (
    <div className="card plan">
      {m.dueAt && <><h2>Play by {byWhen(m.dueAt)}</h2><Countdown to={m.dueAt.toISOString()} late="The deadline has passed" label="Time left to play" line /></>}
      {agreed && <p><b>{m.dueAt ? "You agreed to play" : "Kick-off"} {formatWhen(agreed)}.</b></p>}
      {offer && <div className="offer"><p><b>{rival} suggests {formatWhen(offer)}</b></p><ActionButton action={acceptTime.bind(null, m.id, offer.getTime())} className="btn">Accept this time</ActionButton></div>}
      {theirs?.readyAt && <p className="yes">{rival} is ready to play. Find them in eFootball by username.</p>}
      {mine?.readyAt ? <p className="yes">You said you&apos;re ready {formatWhen(mine.readyAt)}.{!friendly && ` If ${rival} never answers, you get the win.`}</p>
        : opens ? <p className="hint">This match opens on {formatDay(opens)}. You can play it early if you both want to.</p>
        : canReady ? <><ActionButton action={sayReady.bind(null, m.id)} className="btn">I&apos;m ready to play</ActionButton><p className="hint">This tells {rival}.{!friendly && " If time runs out and only one of you said it, that player gets the win."}</p></>
        : m.dueAt && hasAccount && <p className="hint">It&apos;s too late to say you&apos;re ready. That closes {m.stage === "flag" ? "15 minutes" : "2 hours"} before the deadline.</p>}
      <div className="opens">
      {m.dueAt && hasAccount && <details><summary>{mine?.offerAt && mine.offerAt > now ? `You suggested ${formatWhen(mine.offerAt)}` : "Suggest a time"}</summary>
        <ActionForm action={offerTime.bind(null, m.id)} submit={`Send to ${rival}`} tone="btn small"><Field label="Day and time"><input {...limits} defaultValue={toLocalInput(mine?.offerAt ?? null)} /></Field></ActionForm></details>}
      <details><summary>{mine?.remindAt ? `Reminder set for ${formatWhen(mine.remindAt)}` : "Remind me"}</summary>
        <ActionForm action={setReminder.bind(null, m.id)} submit={mine?.remindAt ? "Change it" : "Set reminder"} tone="btn small"><Field label="When should we remind you?"><input {...limits} defaultValue={toLocalInput(mine?.remindAt ?? null)} /></Field></ActionForm>
        {mine?.remindAt && <ActionButton action={clearReminder.bind(null, m.id)} className="btn small line">Remove it</ActionButton>}
        {!phones && <p className="hint">Phone alerts are off, so it will only show under Notifications. <Link href="/settings">Turn them on in Settings</Link>.</p>}</details>
      </div>
    </div>
  );
}
