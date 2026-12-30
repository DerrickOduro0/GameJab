import { and, eq, count, ne } from "drizzle-orm";
import Link from "next/link";
import { leaveReserves, register, withdraw } from "@/app/actions/public";
import { AlertNudge } from "@/components/Alerts";
import { myReserve } from "@/lib/places";
import { pushKeys } from "@/lib/push";
import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { entries, users } from "@/lib/db/schema";
import { formatWhen } from "@/lib/format";
import { explain } from "@/lib/league";
import { isOverdue } from "@/lib/status";
import type { CupView } from "@/lib/queries";
import { ActionButton, ActionForm, Field } from "./ui";

export default async function Register({ view }: { view: CupView }) {
  const { cup, players } = view;
  const me = await getMe();
  const db = await getDb();
  const [[entry], [saved]] = me ? await Promise.all([
    db.select({ status: entries.status }).from(entries).where(and(eq(entries.cupId, cup.id), eq(entries.userId, me.id))),
    db.select({ gameName: users.gameName, phone: users.phone }).from(users).where(eq(users.id, me.id)),
  ]) : [[], []];
  // Entries still waiting to be confirmed hold a place too, just as they do when the form is sent.
  const [{ taken }] = await db.select({ taken: count() }).from(entries).where(and(eq(entries.cupId, cup.id), ne(entries.status, "declined")));
  const spot = me && !entry ? await myReserve(cup.id, me.id) : null, key = me ? (await pushKeys()).publicKey : "";
  const full = taken >= cup.capacity;
  const left = Math.max(0, cup.capacity - taken), waiting = Math.max(0, taken - players.length);
  return (
    <div className="card register">
      <h3>{entry?.status === "approved" ? "You're in" : entry?.status === "pending" ? "Entry sent" : full ? "The cup is full" : "Join this cup"}</h3>
      <dl className="facts">{cup.startsAt && <div><dt>Starts</dt><dd>{isOverdue(cup) ? "New date coming soon" : formatWhen(cup.startsAt)}</dd></div>}{cup.prize && <div><dt>Prize</dt><dd>{cup.prize}</dd></div>}</dl>
      {(cup.about || !cup.rules) && <p>{cup.about || explain(cup.format, cup.capacity)}</p>}
      <div className="meter" role="img" aria-label={`${players.length} of ${cup.capacity} places confirmed`}>
        {Array.from({ length: cup.capacity }, (_, i) => <i key={i} className={i < players.length ? "on" : undefined} />)}
      </div>
      {!full && <p>{left === 1 ? "1 place left" : `${left} places left`} of {cup.capacity}{waiting > 0 && `, ${waiting} waiting to be confirmed`}{cup.sample && ". Sample data"}</p>}
      {full && !entry && <p><b>Every place has been taken.</b> {spot ? <>You&apos;re number {spot} on the reserve list. If a place opens for you, we&apos;ll tell you.</> : "Join the reserve list, and the next place that opens is yours."}</p>}
      {spot ? <><AlertNudge username={me!.username} publicKey={key} why="so you know when a place opens" /><ActionButton action={leaveReserves.bind(null, cup.id)} className="btn small line" confirm="Tap to leave the list">Leave the list</ActionButton></> : !me ? <div className="acts"><Link className="btn" href={`/signup?next=/cups/${cup.slug}`}>Create an account to enter</Link><Link className="btn line" href={`/login?next=/cups/${cup.slug}`}>Sign in</Link></div>
        : entry ? <>
          <p><b>{entry.status === "approved" ? "Your place is confirmed. We'll tell you when the draw is made." : entry.status === "pending" ? "Your entry is in. The organiser will confirm it soon." : "Your entry wasn't accepted this time."}</b></p>
          {entry.status !== "declined" && <AlertNudge username={me.username} publicKey={key} why="so you don't miss the draw or a match" />}
          {entry.status !== "declined" && <div className="acts"><Link className="btn small" href={`/cups/${cup.slug}?view=chat`}>Say hello in the chat</Link><Link className="btn small line" href={`/cups/${cup.slug}?view=players`}>See who&apos;s in</Link></div>}
          {entry.status !== "declined" && <ActionButton action={withdraw.bind(null, cup.id)} className="btn small line" confirm="Tap to leave the cup">Leave this cup</ActionButton>}
        </> : (
          <ActionForm key={saved?.gameName} action={register.bind(null, cup.id)} submit={full ? "Join the reserve list" : "Enter this cup"}>
            <Field label="In-game username" hint="The name other players see in eFootball. Never share your User ID or KONAMI ID."><input name="gameName" required minLength={2} maxLength={24} autoComplete="off" defaultValue={saved?.gameName} /></Field>
            <Field label="WhatsApp number" hint="Optional. Only the organiser sees it."><input name="phone" type="tel" maxLength={24} autoComplete="tel" placeholder="+233 24 123 4567" defaultValue={saved?.phone} /></Field>
          </ActionForm>
        )}
    </div>
  );
}
