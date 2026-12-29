import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { changePassword, deleteAccount, saveProfile } from "@/app/actions/account";
import { setSocialAlerts } from "@/app/actions/alerts";
import { setBlock } from "@/app/actions/community";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import Alerts from "@/components/Alerts";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { pushKeys } from "@/lib/push";
import { getDb } from "@/lib/db";
import { blocks, users } from "@/lib/db/schema";

export const metadata: Metadata = { title: "Your settings" };

export default async function Page() {
  const me = await requireUser("/settings");
  const db = await getDb();
  const [[user], blocked] = await Promise.all([
    db.select({ gameName: users.gameName, phone: users.phone, bio: users.bio, look: users.look, socialAlerts: users.socialAlerts }).from(users).where(eq(users.id, me.id)),
    db.select({ id: users.id, username: users.username }).from(blocks).innerJoin(users, eq(users.id, blocks.blockedId)).where(eq(blocks.userId, me.id)),
  ]);
  return (
    <section className="band page"><div className="in narrow">
      <h1>Settings</h1>
      <div className="settings">
      <Link className="go" href="/settings/look"><Avatar name={me.username} look={user.look} size={36} /><span><b>Avatar and crest</b><small>How you look on GameJab</small></span></Link>
      <details><summary><span><b>Profile</b><small>In-game username, about you, WhatsApp</small></span></summary><ActionForm action={saveProfile} submit="Save profile" className="stack">
        <Field label="In-game username" hint="The name other players see in eFootball. Never share your User ID or KONAMI ID."><input name="gameName" maxLength={24} defaultValue={user.gameName} /></Field>
        <Field label="About you"><textarea name="bio" rows={3} maxLength={200} defaultValue={user.bio} /></Field>
        <Field label="WhatsApp number" hint="Optional. Only the organiser sees it."><input name="phone" type="tel" maxLength={24} placeholder="+233 24 123 4567" defaultValue={user.phone} /></Field>
      </ActionForm></details>
      <details><summary><span><b>Alerts</b><small>Match reminders, scores and replies</small></span></summary><Alerts username={me.username} publicKey={(await pushKeys()).publicKey} />
      <div className="card"><h3>Chats and replies</h3><p>{user.socialAlerts ? "You get phone alerts for every new message in the community chat and your cups, and for replies, as well as for your matches." : "You get phone alerts for your matches only."}</p><ActionButton className="btn small line" action={setSocialAlerts.bind(null, !user.socialAlerts)}>{user.socialAlerts ? "Only alert me about matches" : "Alert me about replies and chats too"}</ActionButton></div></details>
      <details><summary><span><b>Password</b><small>Change it here</small></span></summary><ActionForm action={changePassword} submit="Change password" reset className="stack">
        <Field label="Current password"><input name="current" type="password" required autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 12 characters."><input name="password" type="password" required minLength={12} autoComplete="new-password" /></Field>
        <Field label="New password again"><input name="again" type="password" required minLength={12} autoComplete="new-password" /></Field>
      </ActionForm></details>
      {blocked.length > 0 && <details><summary><span><b>Blocked players</b><small>{blocked.length} blocked</small></span></summary><ul className="people">{blocked.map((b) => <li key={b.id}><b>{b.username}</b><ActionButton className="btn small line" action={setBlock.bind(null, b.id, false)}>Unblock</ActionButton></li>)}</ul></details>}
      {me.role !== "organiser" && <details><summary><span><b>Delete my account</b><small>Removes everything for good</small></span></summary>
        <p>This removes your profile, posts, comments and phone number for good. Results from cups you played stay under your in-game username.</p>
        <ActionForm action={deleteAccount} submit="Delete my account" tone="btn line" className="stack"><Field label="Your password"><input name="current" type="password" required autoComplete="current-password" /></Field></ActionForm>
      </details>}
      </div>
    </div></section>
  );
}
