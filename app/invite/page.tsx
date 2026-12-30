import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CopyLink } from "@/components/CopyLink";
import { Share } from "@/components/Live";
import { getMe } from "@/lib/auth";
import { invited, topInviters } from "@/lib/record";
import { defaultLook } from "@/lib/look";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Invite friends", description: "Bring your friends to GameJab." };

export default async function Page() {
  const me = await getMe(), [mine, top] = await Promise.all([me ? invited(me.id) : null, topInviters()]);
  return (
    <section className="band page"><div className="in slim">
      <h1>Invite friends</h1>
      {me ? <div className="card invite"><p>Send your link to friends. When they make an account with it, they count for you.</p>
        <CopyLink url={`${SITE_URL}/i/${me.username}`} />
        <Share title="Play eFootball cups with me on GameJab" path={`/i/${me.username}`} className="btn" label="Share your link" />
        <dl className="stats"><div><dd>{mine!.joined}</dd><dt>joined</dt></div><div><dd>{mine!.entered}</dd><dt>entered a cup</dt></div></dl></div>
        : <div className="card"><p>Sign in to get your own link.</p><Link className="btn" href="/login?next=/invite">Sign in</Link></div>}
      {top.length > 0 && <><h2>Who brought the most</h2><ol className="duels">{top.map((t) => <li key={t.username}><Avatar name={t.username} look={t.look ?? defaultLook(t.username)} size={36} /><span><b><Link href={`/players/${t.username}`}>{t.username}</Link></b><small>{t.joined} joined</small></span><small>{t.entered} entered a cup</small></li>)}</ol></>}
    </div></section>
  );
}
