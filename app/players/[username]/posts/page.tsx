import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PostCard from "@/components/PostCard";
import { getMe } from "@/lib/auth";
import { getProfile, listPosts } from "@/lib/community";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ page?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `Posts by ${decodeURIComponent((await params).username)}` }; }

export default async function Page({ params, searchParams }: Props) {
  const found = await getProfile(decodeURIComponent((await params).username));
  if (!found) notFound();
  const { id, username } = found.user;
  const page = Math.min(Math.max(Math.trunc(Number((await searchParams).page)) || 1, 1), 1000);
  const [me, { posts, more }] = await Promise.all([getMe(), listPosts({ authorId: id, sort: "new", page })]);
  const mine = me?.id === id;
  const at = `/players/${username}/posts?page=`;
  return (
    <section className="band page"><div className="in slim lane">
      {!mine && <p className="meta"><Link href={`/players/${username}`}>‹ Back to {username}</Link></p>}
      <div className="ends"><h1>{mine ? "Your posts" : `Posts by ${username}`}</h1>{mine && <Link className="btn small" href="/community/new">New post</Link>}</div>
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} />) : <p className="empty">{mine ? "You haven't posted yet." : "No posts yet."}</p>}
      {(page > 1 || more) && <div className="acts pager">{page > 1 && <Link className="btn small line" href={at + (page - 1)}>Newer</Link>}{more && <Link className="btn small line" href={at + (page + 1)}>Older</Link>}</div>}
    </div></section>
  );
}
