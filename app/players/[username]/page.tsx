import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { askFriendly, cancelFriendly } from "@/app/actions/friendlies";
import { setBlock } from "@/app/actions/community";
import { Role, Trophy } from "@/components/Bits";
import { Avatar } from "@/components/Avatar";
import Scene from "@/components/Scene";
import { defaultLook } from "@/lib/look";
import { Crest } from "@/components/Crest";
import FlagMark, { FlagArt } from "@/components/Flag";
import { defended, flagRecord } from "@/lib/flag";
import { between, friendlyRecord } from "@/lib/friendly";
import Badges from "@/components/Badges";
import HeadToHead from "@/components/HeadToHead";
import { badgesOf } from "@/lib/record";
import Report from "@/components/Report";
import { ActionButton } from "@/components/ui";
import { getMe, isBanned, isStaff } from "@/lib/auth";
import { getProfile, hasBlocked } from "@/lib/community";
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
  const me = await getMe();
  const [blocked, flag, friendly, duel, badges] = await Promise.all([hasBlocked(user.id), flagRecord(user.id), friendlyRecord(user.id), between(me, user.id), badgesOf(user.id)]);
  const mine = me?.id === user.id;
  return (
    <>
      <section className="cuphead"><Scene name={user.username} look={user.look} /><div className="in">
        <div className="who"><Avatar name={user.username} look={user.look} size={72} /><div><h1>{user.username} <FlagMark username={user.username} /> <Role role={user.role} /></h1>
          <p>{user.gameName && <>Plays as <b>{user.gameName}</b>. </>}Joined {user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}.</p>
          <p className="team"><Crest name={user.team || user.username} look={user.look ?? defaultLook(user.username)} size={26} />{(user.team || mine) && <b>{user.team || "Name your team"}</b>}{user.club && <span>Supports {user.club}</span>}</p></div></div>
        {user.bio && <p className="body">{user.bio}</p>}
        {isBanned(user) && <p className="tag">Suspended</p>}
        {mine ? <div className="pair"><Link className="btn small" href="/settings/look">Change your look</Link><Link className="btn small ghost" href="/settings">Edit profile</Link><Link className="btn small ghost" href="/invite">Invite friends</Link></div>
          : <div className="acts tools">
            {!me ? <Link className="btn small" href={`/login?next=/players/${user.username}`}>Challenge</Link> : duel?.state === "playing" ? <Link className="btn small" href={`/matches/${duel.id}`}>Open your friendly</Link> : duel?.state === "asked" ? <Link className="btn small" href="/friendlies">Answer their challenge</Link>
              : duel?.state === "sent" ? <ActionButton className="btn small ghost" action={cancelFriendly.bind(null, duel.id)} confirm="Tap to take it back">Challenge sent</ActionButton> : !blocked && !isBanned(user) && <ActionButton className="btn small" action={askFriendly.bind(null, user.id)}>Challenge</ActionButton>}
            <Link className="btn small ghost" href={`/players/${user.username}/posts`}>See posts</Link>
            {me && <ActionButton className="btn small ghost" action={setBlock.bind(null, user.id, !blocked)} confirm={blocked ? undefined : "Tap to block"}>{blocked ? "Unblock" : "Block"}</ActionButton>}
            {isStaff(me) && <Link className="btn small ghost" href={`/organiser/people?q=${user.username}`}>Manage</Link>}
            {me && <Report kind="user" id={user.id} />}</div>}
      </div></section>
      <section className="band"><div className="in lane">
        <dl className="stats">{([["titles", stats.titles], ["cups", stats.cups], ["played", stats.played], ["won", stats.won], ["goals", stats.goals]] as const).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{v === 1 ? k.replace(/s$/, "") : k}</dt></div>)}</dl>
        {me && !mine && <HeadToHead a={me.id} b={user.id} names={["You", user.username]} />}
        <Badges got={badges} mine={mine} />
        {form.length > 0 && <div className="card"><h2>Recent form</h2><p className="wl">{form.map((x, i) => <b key={i} className={x.toLowerCase()}>{x}</b>)}</p></div>}
        {flag && <Link className="card flagcard" href="/flag"><FlagArt size={44} /><div><h2>{flag.now ? "Holds the flag" : "Has held the flag"}</h2><p>{flag.times === 1 ? "Once" : `${flag.times} times`}, with {defended(flag.defences)}. Longest: {flag.longest}.</p></div></Link>}
        {friendly && <div className="card"><h2>Friendlies</h2><p>{friendly.won} won, {friendly.drawn} drawn, {friendly.lost} lost.</p></div>}
        <div className="card"><h2>Cups</h2>{cups.length ? <ul className="people">{cups.map((c) => <li key={c.entryId}>{c.hiddenAt ? c.name : <Link href={`/cups/${c.slug}`}>{c.name}</Link>}<span className="team">{c.champion ? <><Trophy size={20} /><b>Champion</b></> : STATUS[c.status]}</span></li>)}</ul> : <><p>{mine ? "You haven't played a cup yet." : "No cups yet."}</p>{mine && <Link className="btn small" href="/cups">Find a cup</Link>}</>}</div>
      </div></section>
    </>
  );
}
