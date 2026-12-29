import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { logout } from "@/app/actions/account";
import { setBlock } from "@/app/actions/community";
import { Role, Trophy } from "@/components/Bits";
import { Avatar } from "@/components/Avatar";
import Scene from "@/components/Scene";
import { defaultLook } from "@/lib/look";
import { Crest } from "@/components/Crest";
import PostCard from "@/components/PostCard";
import Report from "@/components/Report";
import { ActionButton } from "@/components/ui";
import { getMe, isBanned, isStaff } from "@/lib/auth";
import { getProfile, hasBlocked, listPosts } from "@/lib/community";
import { STATUS } from "@/lib/status";

type Props = { params: Promise<{ username: string }> };
const find = async (p: Props) => getProfile(decodeURIComponent((await p.params).username));

export async function generateMetadata(props: Props): Promise<Metadata> {
  const p = await find(props);
  return { title: p?.user.username ?? "Player not found" };
}

export default async function Page(props: Props) {
  const p = await find(props);
  if (!p) notFound();
  const { user, stats, cups, form } = p;
  const [me, blocked, { posts }] = await Promise.all([getMe(), hasBlocked(user.id), listPosts({ authorId: user.id, sort: "new", limit: 10 })]);
  const mine = me?.id === user.id;
  return (
    <>
      <section className="cuphead"><Scene name={user.username} look={user.look} /><div className="in">
        <div className="who"><Avatar name={user.username} look={user.look} size={108} /><div><h1>{user.username} <Role role={user.role} /></h1>
          <p>{user.gameName && <>Plays as <b>{user.gameName}</b>. </>}Joined {user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}.</p>
          <p className="team"><Crest name={user.team || user.username} look={user.look ?? defaultLook(user.username)} size={26} />{(user.team || mine) && <b>{user.team || "Name your team"}</b>}{user.club && <span>Supports {user.club}</span>}</p></div></div>
        {user.bio && <p className="body">{user.bio}</p>}
        {isBanned(user) && <p className="tag">Suspended</p>}
        <div className="acts tools">
          {mine && <><Link className="btn small" href="/settings/look">Customise your look</Link><Link className="btn small ghost" href="/settings">Settings</Link><Link className="btn small ghost" href="/community/new">New post</Link>{isStaff(me) && <Link className="btn small ghost" href={me.role === "organiser" ? "/organiser" : "/organiser/reports"}>Dashboard</Link>}<form action={logout}><button className="btn small ghost">Sign out</button></form></>}
          {me && !mine && <><ActionButton className="btn small ghost" action={setBlock.bind(null, user.id, !blocked)} confirm={blocked ? undefined : "Tap to block"}>{blocked ? "Unblock" : "Block"}</ActionButton><Report kind="user" id={user.id} /></>}
          {isStaff(me) && !mine && <Link className="btn small ghost" href={`/organiser/people?q=${user.username}`}>Manage</Link>}
        </div>
      </div></section>
      <section className="pulse"><dl className="in">{([["titles", stats.titles], ["cups", stats.cups], ["played", stats.played], ["won", stats.won], ["goals", stats.goals]] as const).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{v === 1 ? k.replace(/s$/, "") : k}</dt></div>)}</dl></section>
      <section className="band"><div className="in hub">
        <div className="lane"><h2>Posts</h2>{posts.length ? posts.map((x) => <PostCard key={x.id} post={x} />) : <p className="empty">No posts yet.</p>}</div>
        <aside>
          {form.length > 0 && <div className="card"><h3>Recent form</h3><p className="wl">{form.map((won, i) => <b key={i} className={won ? "w" : "l"}>{won ? "W" : "L"}</b>)}</p></div>}
          <div className="card"><h3>Cups</h3>{cups.length ? <ul className="people">{cups.map((c) => <li key={c.entryId}><Link href={`/cups/${c.slug}`}>{c.name}</Link><span className="team">{c.champion ? <><Trophy size={20} /><b>Champion</b></> : STATUS[c.status]}</span></li>)}</ul> : <p>No cups yet.</p>}</div>
        </aside>
      </div></section>
    </>
  );
}
