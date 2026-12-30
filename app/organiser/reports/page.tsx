import { desc, eq, inArray, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { resolveReport, setRemoved } from "@/app/actions/moderation";
import { Ago } from "@/components/Bits";
import { Gallery } from "@/components/Zoom";
import VoiceNote from "@/components/VoiceNote";
import { picUrl } from "@/lib/pictures";
import Organiser from "@/components/Organiser";
import { ActionButton } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isSticker, STICKERS } from "@/lib/stickers";
import { comments, cups, pictures, posts, reports, users } from "@/lib/db/schema";

export default async function Page() {
  await requireStaff();
  const db = await getDb();
  const list = await db.select({ report: reports, post: posts, comment: comments, slug: cups.slug }).from(reports)
    .leftJoin(posts, eq(posts.id, reports.postId)).leftJoin(comments, eq(comments.id, reports.commentId)).leftJoin(cups, eq(cups.id, comments.cupId)).where(isNull(reports.resolvedAt)).orderBy(desc(reports.createdAt)).limit(100);
  const names = new Map((await db.select({ id: users.id, username: users.username }).from(users)).map((u) => [u.id, u.username]));
  const cIds = list.flatMap((x) => x.comment?.id ?? []), pIds = list.flatMap((x) => x.post?.id ?? []);
  const pics = cIds.length + pIds.length ? (await db.select({ id: pictures.id, w: pictures.w, h: pictures.h, seconds: pictures.seconds, wave: pictures.wave, type: pictures.type, commentId: pictures.commentId, postId: pictures.postId }).from(pictures).where(or(cIds.length ? inArray(pictures.commentId, cIds) : undefined, pIds.length ? inArray(pictures.postId, pIds) : undefined)).orderBy(pictures.id)).map((p) => ({ ...p, moves: p.type === "image/gif" })) : [];
  return (
    <Organiser title="Reports">
      {!list.length && <p className="empty">Nothing to look at. Reports from players show up here.</p>}
      {list.map(({ report: r, post, comment, slug }) => {
        const about = names.get(r.userId ?? post?.authorId ?? comment?.authorId ?? 0);
        const href = post ? `/community/${post.id}` : comment ? `${comment.postId ? `/community/${comment.postId}` : comment.matchId ? `/matches/${comment.matchId}` : comment.lobby ? "/community" : `/cups/${slug}?view=chat`}#c${comment.id}` : `/players/${about}`;
        const shown = pics.filter((p) => (post ? p.postId === post.id : comment ? p.commentId === comment.id : false));
        return (
          <div className="card" key={r.id}>
            <h3>{r.reason}</h3>{(post ?? comment)?.removedAt && <p className="tip">Hidden after three reports. “No action needed” puts it back.</p>}
            <p className="meta"><span>{post ? "Post" : comment ? "Comment" : "Profile"} by {about ? <Link href={`/players/${about}`}>{about}</Link> : "a deleted player"}</span><span>Reported by {names.get(r.reporterId ?? 0) ?? "a deleted player"}</span><Ago date={r.createdAt} /></p>
            {(post || comment) && <blockquote>{post ? `${post.title}\n${post.body}`.slice(0, 600) : isSticker(comment!.sticker) ? `Sticker: ${STICKERS[comment!.sticker]}` : comment!.body || (comment!.voice ? "Voice note" : "Picture")}</blockquote>}
            {shown.length > 0 && (shown[0].seconds === null ? <Gallery list={shown} /> : <VoiceNote url={picUrl(shown[0].id)} seconds={shown[0].seconds} wave={shown[0].wave ?? ""} />)}
            <div className="acts">
              <Link className="btn small line" href={href}>Open</Link>
              {post && <ActionButton action={setRemoved.bind(null, "post", post.id, true)} confirm="Tap to remove">Remove post</ActionButton>}
              {comment && <ActionButton action={setRemoved.bind(null, "comment", comment.id, true)} confirm="Tap to remove">Remove comment</ActionButton>}
              {about && <Link className="btn small line" href={`/organiser/people?q=${about}`}>Manage player</Link>}
              <ActionButton className="btn small line" action={resolveReport.bind(null, r.id)}>No action needed</ActionButton>
            </div>
          </div>
        );
      })}
    </Organiser>
  );
}
