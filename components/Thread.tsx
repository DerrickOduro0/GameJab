import Link from "next/link";
import { addComment, deleteComment, type Target } from "@/app/actions/community";
import { setRemoved } from "@/app/actions/moderation";
import { getMe, isStaff, type Me } from "@/lib/auth";
import { getThread, type CommentView } from "@/lib/community";
import { Ago, Author } from "./Bits";
import Report from "./Report";
import { ActionButton, ActionForm } from "./ui";
import Vote from "./Vote";

const Box = ({ target, parent, submit }: { target: Target; parent: number | null; submit: string }) => (
  <ActionForm action={addComment.bind(null, target, parent)} submit={submit} reset tone="btn small" className="write">
    <textarea name="body" required maxLength={2000} rows={parent ? 2 : 3} aria-label={parent ? "Your reply" : "Your comment"} placeholder={parent ? "Write a reply" : "Join in"} />
  </ActionForm>
);

function Comment({ c, target, path, me, locked, depth }: { c: CommentView; target: Target; path: string; me: Me | null; locked: boolean; depth: number }) {
  return (
    <li id={`c${c.id}`}>
      {c.removed ? <p className="gone">This comment isn&apos;t available.</p> : <>
        <p className="meta"><Author name={c.author} role={c.role} look={c.look} /><Ago date={c.createdAt} /></p>
        <p className="body">{c.body}</p>
        <div className="tools">
          <Vote kind="comment" id={c.id} score={c.score} voted={c.voted} />
          {me && !locked && <details className="more"><summary>Reply</summary><Box target={target} parent={c.id} submit="Post reply" /></details>}
          {!me && !locked && <Link className="link" href={`/login?next=${encodeURIComponent(path)}`}>Reply</Link>}
          {me && me.id !== c.authorId && <Report kind="comment" id={c.id} />}
          {me && me.id === c.authorId && <ActionButton className="link" action={deleteComment.bind(null, c.id)} confirm="Tap to delete">Delete</ActionButton>}
          {isStaff(me) && me!.id !== c.authorId && <ActionButton className="link" action={setRemoved.bind(null, "comment", c.id, true)} confirm="Tap to remove">Remove</ActionButton>}
        </div>
      </>}
      {c.replies.length > 0 && <ul className={depth < 4 ? "nest" : undefined}>{c.replies.map((r) => <Comment key={r.id} c={r} target={target} path={path} me={me} locked={locked} depth={depth + 1} />)}</ul>}
    </li>
  );
}

export default async function Thread({ target, path, locked = false }: { target: Target; path: string; locked?: boolean }) {
  const [me, { count, comments }] = await Promise.all([getMe(), getThread(target)]);
  const closed = locked && !isStaff(me);
  return (
    <section className="thread" id="comments">
      <h2>{count ? `${count} ${count === 1 ? "comment" : "comments"}` : "No comments yet"}</h2>
      {closed ? <p className="gone">This discussion is locked.</p> : me ? <Box target={target} parent={null} submit="Post comment" />
        : <Link className="btn wide-btn" href={`/login?next=${encodeURIComponent(path)}`}>Sign in to comment</Link>}
      <ul>{comments.map((c) => <Comment key={c.id} c={c} target={target} path={path} me={me} locked={closed} depth={0} />)}</ul>
    </section>
  );
}
