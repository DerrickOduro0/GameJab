import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/actions/account";
import { deskFor, isStaff, runsCups, type Me } from "@/lib/auth";
import { Avatar } from "./Avatar";
import Drawer from "./Drawer";

const ICON = {
  cups: "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z",
  flag: "M5 3h2v1h12l-3 5 3 5H7v7H5z",
  duel: "M7 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM17 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 20v-4a4 4 0 0 1 4-4h2a4 4 0 0 1 3 1.400V20zM13 20v-6.600A4 4 0 0 1 16 12h2a4 4 0 0 1 4 4v4z",
  invite: "M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM2 21c0-5 3-7.500 7-7.500s7 2.500 7 7.500zM18 6h2v3h3v2h-3v3h-2v-3h-3V9h3z",
  post: "M3 4h18v12h-9l-5 5v-5H3z",
  bell: "M12 3a6 6 0 0 0-6 6v5l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM9 19a3 3 0 0 0 6 0z",
  gear: "M10 2h4l.6 3 1.900 1.100 2.900-1 2 3.500-2.300 2v2.800l2.300 2-2 3.500-2.900-1L14.600 19l-.6 3h-4l-.6-3-1.900-1.100-2.900 1-2-3.500 2.300-2v-2.800l-2.300-2 2-3.500 2.900 1L9.400 5zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
  rank: "M4 13h4v7H4zM10 5h4v15h-4zM16 10h4v10h-4z",
  live: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 5l1.500 1.500a8 8 0 0 0 0 11L6 19A10 10 0 0 1 6 5zM18 5a10 10 0 0 1 0 14l-1.500-1.500a8 8 0 0 0 0-11z",
  rules: "M5 3h14v18H5zM8 7v2h8V7zM8 11v2h8v-2zM8 15v2h5v-2z",
  lock: "M7 10V8a5 5 0 0 1 10 0v2h2v11H5V10zM9.500 10h5V8a2.500 2.500 0 0 0-5 0z",
  out: "M4 3h9v3H7v12h6v3H4zM15 7l6 5-6 5v-3.500h-5v-3h5z",
  phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM8 5v11h8V5zM10.500 18v1.500h3V18z",
  link: "M4 5h7v3H7v9h9v-4h3v7H4zM13 3h8v8l-3-3-6 6-2-2 6-6z",
};
const Sign = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} fillRule="evenodd" /></svg>;
const Item = ({ to, icon, n, children }: { to: string; icon: keyof typeof ICON; n?: number; children: ReactNode }) =>
  <li><Link href={to}><Sign d={ICON[icon]} />{children}{n ? <b className="badge">{n > 99 ? "99+" : n}</b> : null}</Link></li>;

export default function Menu({ me, unread, jobs, social }: { me: Me | null; unread: number; jobs: number; social: string[][] }) {
  return (
    <Drawer face={me && <Avatar name={me.username} look={me.look} size={34} />}>
      <div className="me">
        {me ? <Link href={`/players/${me.username}`}><Avatar name={me.username} look={me.look} size={48} /><span><b>{me.username}</b><small>See your profile</small></span></Link>
          : <div><b>Welcome to GameJab</b><p className="acts"><Link className="btn small" href="/signup">Create account</Link><Link className="btn small line" href="/login">Sign in</Link></p></div>}
        <button type="button" className="x" aria-label="Close menu"><Sign d="M5 7l2-2 5 5 5-5 2 2-5 5 5 5-2 2-5-5-5 5-2-2 5-5z" /></button>
      </div>
      {isStaff(me) && <section className="staff"><ul>
        <Item to={deskFor(me)!} icon="cups" n={jobs}>{runsCups(me) ? "Organiser dashboard" : "Moderator tools"}</Item>
      </ul></section>}
      {me && <section><h2>Your account</h2><ul>
        <Item to="/notifications" icon="bell" n={unread}>Notifications</Item>
        <Item to={`/players/${me.username}/posts`} icon="post">Your posts</Item>
        <Item to="/invite" icon="invite">Invite friends</Item>
        <Item to="/settings" icon="gear">Settings</Item>
      </ul></section>}
      <section><h2>More</h2><ul>
        <Item to="/flag" icon="flag">The flag</Item>
        <Item to="/friendlies" icon="duel">Friendlies</Item>
        <Item to="/leaderboard" icon="rank">Rankings</Item>
        <Item to="/watch/live" icon="live">Go live</Item>
        <Item to="/app" icon="phone">Get the app</Item>
        <Item to="/rules" icon="rules">Rules</Item>
        <Item to="/privacy" icon="lock">Privacy</Item>
        {social.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noopener"><Sign d={ICON.link} />GameJab on {label}</a></li>)}
      </ul></section>
      {me && <form action={logout}><button className="out"><Sign d={ICON.out} />Sign out</button></form>}
    </Drawer>
  );
}
