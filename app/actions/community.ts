"use server";
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isStaff, overLimit, requireUser, safePath, type Me } from "@/lib/auth";
import { getDb, type Tx } from "@/lib/db";
import { blocks, comments, cups, entries, matches, notifications, posts, reactions, reports, users, votes } from "@/lib/db/schema";
import { commentBody, done, fail, fields, firstError, postForm, REASONS, type FormState } from "@/lib/forms";
import { forgetComment, notify, notifyChat } from "@/lib/notify";
import { getSettings } from "@/lib/queries";
import { isReaction, isSticker, REACTIONS, STICKERS } from "@/lib/stickers";
import { isNew, textProblem } from "@/lib/safety";
import { videoProblem } from "@/lib/video-check";

const refresh = () => revalidatePath("/", "layout");
export type Target = { kind: "post" | "cup" | "match"; id: number };
const isId = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n < 2_147_483_648;

const problem = async (text: string, me: Me) => textProblem(text, me, (await getSettings()).blockedWords);

export async function createPost(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser("/community/new");
  const form = postForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const bad = (await problem(`${form.data.title}\n${form.data.body}`, me)) ?? (await videoProblem(form.data.videoUrl));
  if (bad) return fail(bad);
  if (!isStaff(me) && (await overLimit(`post:${me.id}`, isNew(me) ? 3 : 8, 60))) return fail("You're posting quickly. Try again in an hour.");
  const [post] = await (await getDb()).insert(posts).values({ ...form.data, authorId: me.id }).returning({ id: posts.id });
  refresh();
  redirect(`/community/${post.id}`);
}

export async function editPost(id: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  const form = postForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const bad = (await problem(`${form.data.title}\n${form.data.body}`, me)) ?? (await videoProblem(form.data.videoUrl));
  if (bad) return fail(bad);
  if (!isId(id)) return fail("That post is gone.");
  const changed = await (await getDb()).update(posts).set({ ...form.data, editedAt: new Date() })
    .where(and(eq(posts.id, id), eq(posts.authorId, me.id), isNull(posts.removedAt), eq(posts.locked, false))).returning({ id: posts.id });
  if (!changed.length) return fail("This post can't be edited.");
  refresh();
  redirect(`/community/${id}`);
}

export async function deletePost(id: number): Promise<FormState> {
  const me = await requireUser();
  if (isId(id)) await (await getDb()).delete(posts).where(and(eq(posts.id, id), eq(posts.authorId, me.id)));
  refresh();
  redirect("/community");
}

// Finds what is being discussed, and refuses anything closed, hidden or missing.
async function openTarget(tx: Tx, { kind, id }: Target) {
  if (kind === "post") {
    const [p] = await tx.select().from(posts).where(and(eq(posts.id, id), isNull(posts.removedAt)));
    return p && { locked: p.locked, authorId: p.authorId, href: `/community/${id}`, title: p.title };
  }
  if (kind === "cup") {
    const [c] = await tx.select().from(cups).where(eq(cups.id, id));
    return c && c.status !== "draft" ? { locked: false, authorId: null, href: `/cups/${c.slug}?view=chat`, title: c.name } : undefined;
  }
  const [m] = await tx.select({ id: matches.id }).from(matches).where(eq(matches.id, id));
  return m && { locked: false, authorId: null, href: `/matches/${id}`, title: "a match" };
}

// Who hears about a new message. In a cup: its players, anyone who has written there, and the whole team. In a match: its two players.
async function audience(tx: Tx, { kind, id }: Target) {
  if (kind === "match") {
    return (await tx.select({ id: entries.userId }).from(entries).innerJoin(matches, or(eq(matches.homeId, entries.id), eq(matches.awayId, entries.id))).where(eq(matches.id, id))).flatMap((r) => r.id ?? []);
  }
  const [players, writers, team] = [
    await tx.select({ id: entries.userId }).from(entries).where(and(eq(entries.cupId, id), ne(entries.status, "declined"))),
    await tx.selectDistinct({ id: comments.authorId }).from(comments).where(and(eq(comments.cupId, id), isNull(comments.removedAt))),
    await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser", "moderator"])),
  ];
  return [...new Set([...players, ...writers, ...team].flatMap((r) => r.id ?? []))];
}

export async function addComment(target: Target, parentId: number | null, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  const picked = data.get("sticker"), sticker = isSticker(picked) ? picked : null;
  if (picked && !sticker) return fail("That sticker is gone. Pick another.");
  const body = sticker ? { data: "" } : commentBody.safeParse(data.get("body") ?? "");
  if ("error" in body && body.error) return firstError(body.error);
  const words = body.data ?? "";
  if (!isId(target?.id) || !["post", "cup", "match"].includes(target.kind) || (parentId !== null && !isId(parentId))) return fail("That discussion is gone.");
  const bad = sticker ? null : await problem(words, me);
  if (bad) return fail(bad);
  if (!isStaff(me) && (await overLimit(`comment:${me.id}`, isNew(me) ? 10 : 30, 10))) return fail("You're commenting quickly. Take a short break.");
  const column = { post: comments.postId, cup: comments.cupId, match: comments.matchId }[target.kind];
  const result = await (await getDb()).transaction(async (tx) => {
    const about = await openTarget(tx, target);
    if (!about) return fail("That discussion is gone.");
    if (about.locked && !isStaff(me)) return fail("This discussion is locked.");
    let parentAuthor: number | null = null;
    if (parentId !== null) {
      const [parent] = await tx.select().from(comments).where(and(eq(comments.id, parentId), eq(column, target.id), isNull(comments.removedAt)));
      if (!parent) return fail("That comment is gone.");
      parentAuthor = parent.authorId;
    }
    const [row] = await tx.insert(comments).values({
      authorId: me.id, body: words, sticker, parentId,
      postId: target.kind === "post" ? target.id : null, cupId: target.kind === "cup" ? target.id : null, matchId: target.kind === "match" ? target.id : null,
    }).returning({ id: comments.id });
    const deaf = new Set([me.id, ...(await tx.select({ id: blocks.userId }).from(blocks).where(eq(blocks.blockedId, me.id))).map((b) => b.id)]);
    const href = `${about.href}#c${row.id}`;
    const line = words.replace(/\s+/g, " "), said = sticker ? `${me.username} sent a sticker: ${STICKERS[sticker]}` : `${me.username}: “${line.length > 90 ? `${line.slice(0, 89).trimEnd()}…` : line}”`;
    if (parentAuthor && !deaf.has(parentAuthor)) await notify(tx, [parentAuthor], `${me.username} replied to you${target.kind === "post" ? "" : ` in ${about.title}`}. ${said}`, href, "social");
    if (target.kind !== "post") {
      const others = (await audience(tx, target)).filter((id) => id !== parentAuthor && !deaf.has(id));
      await notifyChat(tx, others, { name: about.title, href: about.href }, said, href);
    }
    if (about.authorId && about.authorId !== parentAuthor && !deaf.has(about.authorId)) await notify(tx, [about.authorId], `${me.username} commented on “${about.title}”.`, href, "social");
    return done("Posted.");
  });
  refresh();
  return result;
}

export async function deleteComment(id: number): Promise<FormState> {
  const me = await requireUser();
  if (isId(id)) await (await getDb()).transaction(async (tx) => {
    const gone = await tx.update(comments).set({ body: "", sticker: null, removedAt: new Date() }).where(and(eq(comments.id, id), eq(comments.authorId, me.id))).returning({ id: comments.id });
    if (gone.length) await forgetComment(tx, id);
  });
  refresh();
  return done("Deleted.");
}

export async function vote(kind: "post" | "comment", id: number, from = "/community"): Promise<FormState> {
  const me = await requireUser(safePath(from)); // back to the same page after signing in
  if (!isId(id) || (kind !== "post" && kind !== "comment")) return fail("That's gone.");
  if (await overLimit(`vote:${me.id}`, 120, 10)) return fail("Slow down a little.");
  const [table, column] = kind === "post" ? [posts, votes.postId] as const : [comments, votes.commentId] as const;
  await (await getDb()).transaction(async (tx) => {
    // Locking the row keeps the total right when many people vote at once.
    const [row] = await tx.select({ id: table.id }).from(table).where(and(eq(table.id, id), isNull(table.removedAt))).for("update");
    if (!row) return;
    const gone = await tx.delete(votes).where(and(eq(column, id), eq(votes.userId, me.id))).returning({ id: votes.id });
    if (!gone.length) await tx.insert(votes).values(kind === "post" ? { userId: me.id, postId: id } : { userId: me.id, commentId: id });
    await tx.update(table).set({ score: sql`${table.score} + ${gone.length ? -1 : 1}` }).where(eq(table.id, id));
  });
  refresh();
  return done("");
}

// One reaction each on a post or a message. The writer sees it in their bell, without a phone alert.
export async function react(kind: "post" | "comment", id: number, pick: string, from = "/community"): Promise<FormState> {
  const me = await requireUser(safePath(from));
  if (!isId(id) || (kind !== "post" && kind !== "comment") || !isReaction(pick)) return fail("That's gone.");
  if (await overLimit(`react:${me.id}`, 150, 10)) return fail("Slow down a little.");
  await (await getDb()).transaction(async (tx) => {
    const [table, column, value] = kind === "post" ? [posts, reactions.postId, { postId: id }] as const : [comments, reactions.commentId, { commentId: id }] as const;
    const [row] = await tx.select({ authorId: table.authorId }).from(table).where(and(eq(table.id, id), isNull(table.removedAt))).for("update");
    if (!row) return;
    const [old] = await tx.delete(reactions).where(and(eq(column, id), eq(reactions.userId, me.id))).returning({ kind: reactions.kind });
    if (old?.kind === pick) return;
    await tx.insert(reactions).values({ ...value, userId: me.id, kind: pick });
    if (old || !row.authorId || row.authorId === me.id) return;
    if ((await tx.select({ id: blocks.userId }).from(blocks).where(and(eq(blocks.blockedId, me.id), eq(blocks.userId, row.authorId)))).length) return;
    let href = `/community/${id}`;
    if (kind === "comment") {
      const [c] = await tx.select({ postId: comments.postId, matchId: comments.matchId, slug: cups.slug }).from(comments).leftJoin(cups, eq(cups.id, comments.cupId)).where(eq(comments.id, id));
      href = `${c.postId ? `/community/${c.postId}` : c.matchId ? `/matches/${c.matchId}` : `/cups/${c.slug}?view=chat`}#c${id}`;
    }
    // One unread line for each message, however many people react.
    await tx.delete(notifications).where(and(eq(notifications.userId, row.authorId), eq(notifications.kind, "react"), eq(notifications.href, href), isNull(notifications.readAt)));
    const others = (await tx.select({ id: reactions.id }).from(reactions).where(eq(column, id))).length - 1;
    await tx.insert(notifications).values({ userId: row.authorId, kind: "react", href, text: `${me.username}${others > 0 ? ` and ${others} ${others === 1 ? "other" : "others"}` : ""} reacted ${REACTIONS[pick]} to your ${kind === "post" ? "post" : "message"}.` });
  });
  refresh();
  return done("");
}

export async function report(kind: "post" | "comment" | "user", id: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  const reason = REASONS.find((r) => r === data.get("reason"));
  if (!reason) return fail("Choose a reason.");
  if (!isId(id) || !["post", "comment", "user"].includes(kind)) return fail("That's gone.");
  if (await overLimit(`report:${me.id}`, 20, 60)) return fail("That's a lot of reports. Try again in an hour.");
  const db = await getDb();
  const [table, column, value] = kind === "post" ? [posts, reports.postId, { postId: id }] as const
    : kind === "comment" ? [comments, reports.commentId, { commentId: id }] as const : [users, reports.userId, { userId: id }] as const;
  if (!(await db.select({ id: table.id }).from(table).where(eq(table.id, id))).length) return fail("That's gone.");
  const [open] = await db.select({ id: reports.id }).from(reports).where(and(eq(column, id), eq(reports.reporterId, me.id), isNull(reports.resolvedAt)));
  if (!open) await db.insert(reports).values({ ...value, reporterId: me.id, reason });
  refresh();
  return done("Thanks. A moderator will take a look.");
}

export async function setBlock(userId: number, on: boolean): Promise<FormState> {
  const me = await requireUser();
  if (!isId(userId) || userId === me.id) return fail("You can't block that account.");
  const db = await getDb();
  if (on) {
    if (!(await db.select({ id: users.id }).from(users).where(eq(users.id, userId))).length) return fail("That account is gone.");
    await db.insert(blocks).values({ userId: me.id, blockedId: userId }).onConflictDoNothing();
  } else await db.delete(blocks).where(and(eq(blocks.userId, me.id), eq(blocks.blockedId, userId)));
  refresh();
  return done(on ? "Blocked. You won't see their posts or comments." : "Unblocked.");
}

export async function markAllRead(): Promise<FormState> {
  const me = await requireUser();
  await (await getDb()).update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  refresh();
  return done("");
}
