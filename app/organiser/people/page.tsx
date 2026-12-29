import { desc, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { ban, makeResetLink, setMute, setRole, unban } from "@/app/actions/moderation";
import { Ago } from "@/components/Bits";
import Organiser from "@/components/Organiser";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { isBanned, requireStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { formatWhen } from "@/lib/format";

const ROLES = { player: "player", moderator: "moderator", co_organiser: "co-organiser", organiser: "organiser" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireStaff();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 40) : "";
  const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  // Phone numbers are deliberately left out, because moderators can open this page.
  const list = await (await getDb()).select({ id: users.id, username: users.username, gameName: users.gameName, role: users.role, bannedUntil: users.bannedUntil, banReason: users.banReason, mutedUntil: users.mutedUntil, createdAt: users.createdAt })
    .from(users).where(search ? or(ilike(users.username, like), ilike(users.gameName, like)) : undefined).orderBy(desc(users.role), desc(users.createdAt)).limit(50);
  return (
    <Organiser title="People">
      <form className="search" role="search"><input name="q" type="search" defaultValue={search} placeholder="Find a username" aria-label="Find a username" /><button className="btn small">Search</button></form>
      <p className="hint">Tap someone to see what you can do.</p>
      <div className="card">{!list.length && <p>Nobody matches that.</p>}{list.map((u) => (
        <details className="editor" key={u.id} open={list.length === 1}>
          <summary><span>{u.username}</span><small>{isBanned(u) ? "suspended" : u.mutedUntil && u.mutedUntil > new Date() ? "muted" : u.role === "player" ? u.gameName || "player" : ROLES[u.role]}, joined <Ago date={u.createdAt} /></small></summary>
          <div className="opens"><Link className="btn small line" href={`/players/${u.username}`}>Profile</Link>
            {me.role === "organiser" && u.role !== "organiser" && <>
              <ActionButton className="btn small line" action={makeResetLink.bind(null, u.id)} confirm="Make a new link?">Password reset link</ActionButton></>}
            {u.role === "player" && !isBanned(u) && (u.mutedUntil && u.mutedUntil > new Date() ? <ActionButton className="btn small line" action={setMute.bind(null, u.id, 0)}>Unmute</ActionButton> : <details><summary>Mute</summary><p>They can still play and report scores. They can&apos;t write in chats, posts or comments.</p><div className="acts"><ActionButton action={setMute.bind(null, u.id, 1)}>For a day</ActionButton><ActionButton action={setMute.bind(null, u.id, 7)}>For a week</ActionButton></div></details>)}
            {isBanned(u) && <ActionButton action={unban.bind(null, u.id)}>Lift the suspension</ActionButton>}
          {me.role === "organiser" && u.role !== "organiser" && !isBanned(u) && <details><summary>Change role</summary><ActionForm key={u.role} action={setRole.bind(null, u.id)} submit="Save role" tone="btn small" className="role-form">
            <Field label="Role" hint="A moderator removes posts and suspends players. A co-organiser does that and runs cups too, but can't see phone numbers, delete a cup or change roles and settings."><select name="role" defaultValue={u.role}><option value="player">Player</option><option value="moderator">Moderator</option><option value="co_organiser">Co-organiser</option></select></Field>
          </ActionForm></details>}
          {isBanned(u) ? <p>{u.bannedUntil!.getFullYear() > 9000 ? "Banned for good." : `Suspended until ${formatWhen(u.bannedUntil!)}.`} {u.banReason}</p>
            : u.id !== me.id && (u.role === "player" || (me.role === "organiser" && u.role !== "organiser")) && <details><summary>Suspend</summary><ActionForm action={ban.bind(null, u.id)} submit="Suspend" tone="btn small" className="grid2">
              <Field label="How long"><select name="length" defaultValue="1"><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="forever">For good</option></select></Field>
              <Field label="Reason" hint="They see this when they try to sign in."><input name="reason" maxLength={200} /></Field>
              <label className="tick"><input type="checkbox" name="wipe" /> <span>Also remove all their posts and comments</span></label>
            </ActionForm></details>}</div>
        </details>
      ))}</div>
    </Organiser>
  );
}
