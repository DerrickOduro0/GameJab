import Link from "next/link";
import type { PostView } from "@/lib/community";
import { isTopic, TOPICS } from "@/lib/forms";
import { youtubeId } from "@/lib/video";
import { Ago, Author, TopicIcon } from "./Bits";
import Vote from "./Vote";

export function TopicTag({ topic }: { topic: string }) {
  const t = isTopic(topic) ? topic : "chat";
  return <Link className={`topic t-${t}`} href={`/community?topic=${t}`}><TopicIcon topic={t} />{TOPICS[t]}</Link>;
}

export default function PostCard({ post }: { post: PostView }) {
  const yt = youtubeId(post.videoUrl);
  return (
    <article className={`post ${post.pinned ? "pinned" : ""}`}>
      <Vote kind="post" id={post.id} score={post.score} voted={post.voted} />
      <div>
        <p className="meta"><TopicTag topic={post.topic} />{post.pinned && <b className="pin">Pinned</b>}{post.locked && <span>Locked</span>}</p>
        <h3><Link href={`/community/${post.id}`}>{post.title}</Link></h3>
        {post.body && <p className="peek">{post.body.slice(0, 260)}</p>}
        <p className="meta"><Author name={post.author} role={post.role} look={post.look} /><Ago date={post.createdAt} />
          <Link className="talk" href={`/community/${post.id}#comments`}><svg viewBox="0 0 24 24" aria-hidden><path d="M3 4h18v12h-9l-5 5v-5H3z" /></svg>{post.replies}<span className="sr"> comments</span></Link>{post.videoUrl && <span>{yt ? "YouTube" : "TikTok"} video</span>}</p>
      </div>
      {yt && <Link href={`/community/${post.id}`} className="thumb" aria-label={`Watch ${post.title}`}><img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" width={160} height={90} /></Link>}
    </article>
  );
}
