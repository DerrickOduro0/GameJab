import { and, eq, count, ne } from "drizzle-orm";
import Link from "next/link";
import { register, withdraw } from "@/app/actions/public";
import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { entries, users } from "@/lib/db/schema";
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
  const full = taken >= cup.capacity;
  const left = Math.max(0, cup.capacity - players.length);
  return (
    <div className="card register">
      <h3>{entry?.status === "approved" ? "You're in" : entry?.status === "pending" ? "Entry sent" : `Enter ${cup.name}`}</h3>
      <div className="meter" role="img" aria-label={`${players.length} of ${cup.capacity} places confirmed`}>
        {Array.from({ length: cup.capacity }, (_, i) => <i key={i} className={i < players.length ? "on" : undefined} />)}
      </div>
      <p>{left} of {cup.capacity} places left to confirm</p>
      {full && !entry ? <p><b>Every place has been taken.</b> If someone drops out, a place opens here.</p> : !me ? <div className="acts"><Link className="btn" href={`/signup?next=/cups/${cup.slug}`}>Create an account to enter</Link><Link className="btn line" href={`/login?next=/cups/${cup.slug}`}>Sign in</Link></div>
        : entry ? <>
          <p><b>{entry.status === "approved" ? "Your place is confirmed. We'll tell you when the draw is made." : entry.status === "pending" ? "Your entry is in. The organiser will confirm it soon." : "Your entry wasn't accepted this time."}</b></p>
          {entry.status !== "declined" && <div className="acts"><Link className="btn small" href={`/cups/${cup.slug}?view=chat`}>Say hello in the chat</Link><Link className="btn small line" href={`/cups/${cup.slug}?view=players`}>See who&apos;s in</Link></div>}
          {entry.status !== "declined" && <ActionButton action={withdraw.bind(null, cup.id)} className="btn small line" confirm="Tap to leave the cup">Leave this cup</ActionButton>}
        </> : (
          <ActionForm key={saved?.gameName} action={register.bind(null, cup.id)} submit="Enter this cup">
            <Field label="In-game username" hint="The name other players see in eFootball. Never share your User ID or KONAMI ID."><input name="gameName" required minLength={2} maxLength={24} autoComplete="off" defaultValue={saved?.gameName} /></Field>
            <Field label="WhatsApp number" hint="Optional. Only the organiser sees it."><input name="phone" type="tel" maxLength={24} autoComplete="tel" placeholder="+233 24 123 4567" defaultValue={saved?.phone} /></Field>
          </ActionForm>
        )}
    </div>
  );
}
