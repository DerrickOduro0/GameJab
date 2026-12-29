import Link from "next/link";
import { addComment, deleteComment } from "@/app/actions/community";
import { setRemoved } from "@/app/actions/moderation";
import { getMe, isStaff, type Me } from "@/lib/auth";
import { isSticker } from "@/lib/stickers";
import { getThread, type CommentView } from "@/lib/community";
import { Ago, Author } from "./Bits";
import Composer from "./Composer";
import React from "./React";
import Report from "./Report";
import Sticker from "./Sticker";
import { ActionButton } from "./ui";
import Vote from "./Vote";

const Box = ({ post, parent, submit }: { post: number; parent: number | null; submit: string }) => <Composer action={addComment.bind(null, post, parent)} submit={submit} reply={parent !== null} />;

function Comment({ c, post, me, locked }: { c: CommentView; post: number; me: Me | null; locked: boolean }) {
  return (
    <li id={`c${c.id}`}>
      {c.removed ? <p className="gone">This comment isn&apos;t available.</p> : <>
        <p className="meta"><Author name={c.author} role={c.role} look={c.look} />{c.to && <span>to {c.to}</span>}<Ago date={c.createdAt} /></p>
        {isSticker(c.sticker) ? <Sticker name={c.sticker} /> : <p className="body">{c.body}</p>}
        <div className="tools">
          <Vote kind="comment" id={c.id} score={c.score} voted={c.voted} />
          <React kind="comment" id={c.id} list={c.reactions} off={locked} />
          {me && !locked && <details className="more"><summary>Reply</summary><Box post={post} parent={c.id} submit="Send" /></details>}
          {!me && !locked && <Link className="link" href={`/login?next=/community/${post}`}>Reply</Link>}
          {me && me.id !== c.authorId && <Report kind="comment" id={c.id} />}
          {me && me.id === c.authorId && <ActionButton className="link" action={deleteComment.bind(null, c.id)} confirm="Tap to delete">Delete</ActionButton>}
          {isStaff(me) && me!.id !== c.authorId && <ActionButton className="link" action={setRemoved.bind(null, "comment", c.id, true)} confirm="Tap to remove">Remove</ActionButton>}
        </div>
      </>}
      {c.replies.length > 0 && <ul className="nest">{c.replies.map((r) => <Comment key={r.id} c={r} post={post} me={me} locked={locked} />)}</ul>}
    </li>
  );
}

// The comments under a post. Chats are in Room.tsx.
export default async function Thread({ post, locked = false }: { post: number; locked?: boolean }) {
  const [me, { count, comments }] = await Promise.all([getMe(), getThread(post)]);
  const closed = locked && !isStaff(me);
  return (
    <section className="thread" id="comments">
      <h2>{count ? `${count} ${count === 1 ? "comment" : "comments"}` : "No comments yet"}</h2>
      {closed ? <p className="gone">This discussion is locked.</p> : me ? <Box post={post} parent={null} submit="Post comment" />
        : <Link className="btn wide-btn" href={`/login?next=/community/${post}`}>Sign in to comment</Link>}
      <ul>{comments.map((c) => <Comment key={c.id} c={c} post={post} me={me} locked={closed} />)}</ul>
    </section>
  );
}
