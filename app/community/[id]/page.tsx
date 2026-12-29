import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePost } from "@/app/actions/community";
import { setPostFlag, setRemoved } from "@/app/actions/moderation";
import { Ago, Author } from "@/components/Bits";
import { Share } from "@/components/Live";
import React from "@/components/React";
import Report from "@/components/Report";
import Thread from "@/components/Thread";
import { ActionButton } from "@/components/ui";
import { Gallery } from "@/components/Zoom";
import Video from "@/components/Video";
import Back from "@/components/Back";
import Vote from "@/components/Vote";
import { getMe, isStaff } from "@/lib/auth";
import { getPost } from "@/lib/community";
import { TalkIcon, TopicTag } from "@/components/PostCard";

type Props = { params: Promise<{ id: string }> };
const load = async ({ params }: Props) => {
  const id = Number((await params).id);
  const post = Number.isInteger(id) && id > 0 && id < 2_147_483_648 ? await getPost(id) : null;
  return post && (!post.removedAt || isStaff(await getMe())) ? post : null;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const post = await load(props);
  return post ? { title: post.title, description: post.body.slice(0, 160) || undefined, robots: post.removedAt ? { index: false } : undefined } : { title: "Post not found" };
}

export default async function Page(props: Props) {
  const post = await load(props);
  if (!post) notFound();
  const me = await getMe();
  const mine = me !== null && me.id === post.authorId;
  return (
    <section className="band page"><div className="in slim">
      <div className="ends"><Back href="/community/posts">Posts</Back><TopicTag topic={post.topic} /></div>
      <article className="full">
        {post.removedAt && <p className="tag">Removed from the site. Only staff can see it.</p>}
        <p className="meta"><Author name={post.author} role={post.role} look={post.look} /><Ago date={post.createdAt} />{post.editedAt && <span>edited</span>}{post.pinned && <b className="pin">Pinned</b>}</p>
        <h1>{post.title}</h1>
        {post.body && <p className="body">{post.body}</p>}
        {post.pics.length > 0 && <Gallery list={post.pics} />}
        {post.videoUrl && <Video url={post.videoUrl} title={post.title} />}
        <React kind="post" id={post.id} list={post.reactions} off={post.locked || post.removedAt !== null} />
        <div className="does">
          <Vote kind="post" id={post.id} score={post.score} voted={post.voted} off={post.removedAt !== null} />
          <a className="do" href="#comments"><TalkIcon />Comment</a>
          <Share title={post.title} className="do" />
        </div>
        <div className="tools">
          {me && !mine && <Report kind="post" id={post.id} />}
          {mine && !post.locked && !post.removedAt && <Link className="link" href={`/community/${post.id}/edit`}>Edit</Link>}
          {mine && <ActionButton className="link" action={deletePost.bind(null, post.id)} confirm="Tap to delete it and its comments">Delete</ActionButton>}
          {isStaff(me) && <>
            <ActionButton className="link" action={setPostFlag.bind(null, post.id, "pinned", !post.pinned)}>{post.pinned ? "Unpin" : "Pin"}</ActionButton>
            <ActionButton className="link" action={setPostFlag.bind(null, post.id, "locked", !post.locked)}>{post.locked ? "Unlock" : "Lock"}</ActionButton>
            {!mine && <ActionButton className="link" action={setRemoved.bind(null, "post", post.id, !post.removedAt)} confirm={post.removedAt ? "Tap to put back" : "Tap to remove"}>{post.removedAt ? "Put back" : "Remove"}</ActionButton>}
          </>}
        </div>
      </article>
      <Thread post={post.id} locked={post.locked || post.removedAt !== null} />
    </div></section>
  );
}
