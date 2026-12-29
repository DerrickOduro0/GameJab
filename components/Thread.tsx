import Link from "next/link";
import { addComment, deleteComment, type Target } from "@/app/actions/community";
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

const Box = ({ target, parent, submit }: { target: Target; parent: number | null; submit: string }) => <Composer action={addComment.bind(null, target, parent)} submit={submit} reply={parent !== null} />;

function Comment({ c, target, path, me, locked, depth }: { c: CommentView; target: Target; path: string; me: Me | null; locked: boolean; depth: number }) {
  return (
    <li id={`c${c.id}`}>
      {c.removed ? <p className="gone">This comment isn&apos;t available.</p> : <>
        <p className="meta"><Author name={c.author} role={c.role} look={c.look} /><Ago date={c.createdAt} /></p>
        {isSticker(c.sticker) ? <Sticker name={c.sticker} /> : <p className="body">{c.body}</p>}
        <div className="tools">
          {target.kind === "post" && <Vote kind="comment" id={c.id} score={c.score} voted={c.voted} />}
          <React kind="comment" id={c.id} list={c.reactions} off={locked} />
          {me && !locked && <details className="more"><summary>Reply</summary><Box target={target} parent={c.id} submit="Send" /></details>}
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
      <h2>{(([one, many]) => (count ? `${count} ${count === 1 ? one : many}` : `No ${many} yet`))(target.kind === "post" ? ["comment", "comments"] : ["message", "messages"])}</h2>
      {closed ? <p className="gone">This discussion is locked.</p> : me ? <Box target={target} parent={null} submit={target.kind === "post" ? "Post comment" : "Send"} />
        : <Link className="btn wide-btn" href={`/login?next=${encodeURIComponent(path)}`}>{target.kind === "post" ? "Sign in to comment" : "Sign in to chat"}</Link>}
      <ul>{comments.map((c) => <Comment key={c.id} c={c} target={target} path={path} me={me} locked={closed} depth={0} />)}</ul>
    </section>
  );
}
