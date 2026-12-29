import Link from "next/link";
import type { PostView } from "@/lib/community";
import { isTopic, TOPICS } from "@/lib/forms";
import { picUrl } from "@/lib/pictures";
import { youtubeId } from "@/lib/video";
import { Ago, Author, TopicIcon } from "./Bits";
import { Share } from "./Live";
import React from "./React";
import Vote from "./Vote";

export function TopicTag({ topic }: { topic: string }) {
  const t = isTopic(topic) ? topic : "chat";
  return <Link className={`topic t-${t}`} href={`/community/posts?topic=${t}`}><TopicIcon topic={t} />{TOPICS[t]}</Link>;
}

export const TalkIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M3 4h18v12h-9l-5 5v-5H3z" /></svg>;

// The title's link is stretched over the whole card, so a tap anywhere opens the post. The other links and buttons sit above it.
export default function PostCard({ post }: { post: PostView }) {
  const yt = youtubeId(post.videoUrl);
  const href = `/community/${post.id}`;
  return (
    <article className={`post ${post.pinned ? "pinned" : ""}`}>
      <div className="top-line"><Author name={post.author} role={post.role} look={post.look} /><Ago date={post.createdAt} /></div>
      <div className="split">
        <div>
          <h3><Link className="cover-link" href={href}>{post.title}</Link></h3>
          {post.body && <p className="peek">{post.body.slice(0, 260)}</p>}
          <p className="meta"><TopicTag topic={post.topic} />{post.pinned && <b className="pin">Pinned</b>}{post.locked && <span>Locked</span>}{post.videoUrl && !yt && <span>TikTok video</span>}</p>
        </div>
        {!yt && post.pics[0] && <span className="thumb still"><img src={picUrl(post.pics[0].id, true)} alt="" loading="lazy" width={post.pics[0].w} height={post.pics[0].h} />{post.pics.length > 1 && <b>{post.pics.length}</b>}</span>}
        {yt && <span className="thumb"><img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" width={320} height={180} /><svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="30" /><path d="M26 20l20 12-20 12z" /></svg></span>}
      </div>
      {post.reactions.length > 0 && <React kind="post" id={post.id} list={post.reactions} off={post.locked} part="chips" />}
      <div className="does">
        <Vote kind="post" id={post.id} score={post.score} voted={post.voted} />
        <Link className="do" href={`${href}#comments`}><TalkIcon />{post.replies === 0 ? "Comment" : `${post.replies} ${post.replies === 1 ? "comment" : "comments"}`}</Link>
        <React kind="post" id={post.id} list={post.reactions} off={post.locked} part="add" />
        <Share title={post.title} path={href} className="do" />
      </div>
    </article>
  );
}
