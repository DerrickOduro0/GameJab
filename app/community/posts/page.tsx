import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import CommunityTabs from "@/components/CommunityTabs";
import { getMe } from "@/lib/auth";
import { markRead, newestPost } from "@/lib/room-data";
import { TopicIcon } from "@/components/Bits";
import PostCard from "@/components/PostCard";
import PostSearch from "@/components/PostSearch";
import { listPosts, type Sort } from "@/lib/community";
import { isTopic, TOPICS, type Topic } from "@/lib/forms";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Posts", description: "Tactics, squad help, goals and match-ups from eFootball Mobile players." };
const SORTS: Record<Sort, string> = { hot: "Hot", new: "New", top: "Top" };

export default async function Page({ searchParams }: { searchParams: Promise<{ sort?: string; topic?: string; q?: string; page?: string }> }) {
  const p = await searchParams;
  const sort: Sort = p.sort === "new" || p.sort === "top" ? p.sort : "hot";
  const topic = isTopic(p.topic) ? p.topic : undefined;
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 80) : "";
  const page = Math.min(500, Math.max(1, Math.floor(Number(p.page)) || 1));
  const [me, { posts, more }, settings] = await Promise.all([getMe(), listPosts({ sort, topic, search: q, page }), getSettings()]);
  if (me) { const newest = await newestPost(); if (newest) after(() => markRead(me.id, "posts", newest)); }
  const href = (change: Record<string, string | number | undefined>) => {
    const all = { sort: sort === "hot" ? undefined : sort, topic, q: q || undefined, ...change };
    const query = new URLSearchParams(Object.entries(all).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return `/community/posts${query.size ? `?${query}` : ""}`;
  };
  return (
    <><CommunityTabs on="posts" />
    <section className="band page"><div className="in">
      <div className="ends feedtop"><h1>Posts</h1><PostSearch q={q} /><Link className="btn" href={`/community/new${topic ? `?topic=${topic}` : ""}`}>New post</Link></div>
      <div className="feed">
        <div>
          <nav className="chips" aria-label="Topics"><Link href={href({ topic: undefined })} aria-current={!topic || undefined}>All</Link>{Object.entries(TOPICS).map(([k, v]) => <Link key={k} href={href({ topic: k })} aria-current={topic === k || undefined} className={`t-${k}`}><TopicIcon topic={k as Topic} />{v}</Link>)}</nav>
          <nav className="sorts" aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <Link key={k} href={href({ sort: k === "hot" ? undefined : k })} aria-current={sort === k || undefined}>{v}</Link>)}</nav>
          {posts.length ? posts.map((x) => <PostCard key={x.id} post={x} />) : <p className="empty">{q ? `Nothing found for “${q}”.` : "Nothing here yet. Start the first conversation."}</p>}
          <div className="acts pager">{page > 1 && <Link className="btn small line" href={href({ page: page - 1 })}>Newer page</Link>}{more && <Link className="btn small line" href={href({ page: page + 1 })}>Next page</Link>}</div>
        </div>
        <aside>
          <div className="card"><h3>Keep it a good place</h3><ul className="rules"><li>Respect other players.</li><li>No coin sellers, account trades or scams.</li><li>Keep phone numbers and User IDs private.</li></ul><p><Link href="/rules">Read all the rules</Link></p></div>
          {settings.whatsappUrl && <div className="card"><h3>Live chat</h3><p>Talk with other players in the WhatsApp group.</p><a className="btn small" href={settings.whatsappUrl} target="_blank" rel="noopener">Join on WhatsApp</a></div>}
        </aside>
      </div>
    </div></section></>
  );
}
