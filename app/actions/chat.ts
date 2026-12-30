"use server";
import { and, eq, gt, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getMe, isStaff, overLimit, requireStaff, requireUser, type Me } from "@/lib/auth";
import { getDb, type Tx } from "@/lib/db";
import { blocks, comments, entries, matches, pictures, polls, pollVotes, reads, rooms, users } from "@/lib/db/schema";
import { formatWhen } from "@/lib/format";
import { commentBody } from "@/lib/forms";
import { notify, notifyChat } from "@/lib/notify";
import { keepPictures, keepVoice } from "@/lib/picture-store";
import { getSettings } from "@/lib/queries";
import { aboutRoom, bump, clearAlerts, inRoom, inShort, markRead, roomOf } from "@/lib/room-data";
import { EDIT_MINUTES, parseRoom, POLL_MAX } from "@/lib/rooms";
import { isNew, textProblem } from "@/lib/safety";
import { isSticker } from "@/lib/stickers";

// Who hears about every message. In a cup: its players, anyone who has written there, and the whole team.
// In a match: its two players. In the community chat: everyone with an account.
async function audience(tx: Tx, kind: "lobby" | "cup" | "match", id: number) {
  if (kind === "lobby") return (await tx.select({ id: users.id }).from(users).where(or(isNull(users.bannedUntil), lt(users.bannedUntil, new Date())))).map((u) => u.id);
  if (kind === "match") return (await tx.select({ id: entries.userId }).from(entries).innerJoin(matches, or(eq(matches.homeId, entries.id), eq(matches.awayId, entries.id))).where(eq(matches.id, id))).flatMap((r) => r.id ?? []);
  const lists = [
    await tx.select({ id: entries.userId }).from(entries).where(and(eq(entries.cupId, id), ne(entries.status, "declined"))),
    await tx.selectDistinct({ id: comments.authorId }).from(comments).where(and(eq(comments.cupId, id), isNull(comments.removedAt))),
    await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser", "moderator"])),
  ];
  return [...new Set(lists.flat().flatMap((r) => r.id ?? []))];
}

// Pictures in a cup's or match's chat come from its own players and the team. In the community chat, from anyone.
async function canShow(me: Me, kind: "lobby" | "cup" | "match", id: number) {
  if (kind === "lobby" || isStaff(me)) return true;
  const db = await getDb();
  if (kind === "cup") return (await db.select({ id: entries.id }).from(entries).where(and(eq(entries.cupId, id), eq(entries.userId, me.id), ne(entries.status, "declined")))).length > 0;
  return (await db.select({ id: entries.id }).from(entries).innerJoin(matches, or(eq(matches.homeId, entries.id), eq(matches.awayId, entries.id))).where(and(eq(matches.id, id), eq(entries.userId, me.id)))).length > 0;
}

export type Said = { ok: true; id: number } | { ok: false; message: string };
const no = (message: string): Said => ({ ok: false, message });

export async function say(where: string, what: { text?: string; sticker?: string; quote?: number | null; poll?: string[] }, files?: FormData): Promise<Said> {
  const me = await requireUser(), at = parseRoom(where);
  if (!at) return no("This chat is gone.");
  if (me.mutedUntil && me.mutedUntil > new Date()) return no(`You can't write until ${formatWhen(me.mutedUntil)}.`);
    const some = files instanceof FormData && files.has("full"), spoken = !some && files instanceof FormData && files.has("voice");
  const sticker = !spoken && isSticker(what?.sticker) ? what.sticker : null;
  const body = sticker || spoken || (some && !what?.text?.trim()) ? "" : commentBody.safeParse(what?.text);
  if (typeof body !== "string" && !body.success) return no(body.error.issues[0].message);
  const words = typeof body === "string" ? "" : body.data;
  const bad = words && textProblem(words, me, (await getSettings()).blockedWords);
  if (bad) return no(bad);
  let options: string[] | null = null;
  if (what?.poll !== undefined && !spoken) {
    if (!Array.isArray(what.poll) || what.poll.some((x) => typeof x !== "string")) return no("Give at least 2 answers to choose from.");
    options = [...new Set(what.poll.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean))];
    if (!words || words.length > 200) return no("Write a question of up to 200 characters.");
    if (options.length < 2 || options.length > POLL_MAX || options.some((x) => x.length > 60)) return no(`Give 2 to ${POLL_MAX} different answers, up to 60 characters each.`);
    const wrong = textProblem(options.join("\n"), me, (await getSettings()).blockedWords);
    if (wrong) return no(wrong);
    if (!(await canShow(me, at.kind, at.id))) return no(at.kind === "match" ? "Only the two players can ask here." : "Only this cup's players can make a poll here.");
    if (!isStaff(me) && (await overLimit(`polls:${me.id}`, 5, 1440))) return no("That's 5 polls today. Try again tomorrow.");
  }
  if (!isStaff(me) && (await overLimit(`chat:${me.id}`, isNew(me) ? 25 : 60, 5))) return no("You're sending a lot. Take a short break.");
  let picture: number | undefined;
  if (some) {
    if (!(await canShow(me, at.kind, at.id))) return no(at.kind === "match" ? "Only the two players can send pictures here." : "Only this cup's players can send pictures here.");
    const kept = await keepPictures(me, files, 1);
    if ("problem" in kept) return no(kept.problem);
    picture = kept.ids[0];
    if (!picture && !words) return no("That picture didn't work. Try another.");
  }
  if (spoken) {
    if (!(await canShow(me, at.kind, at.id))) return no(at.kind === "match" ? "Only the two players can send voice notes here." : "Only this cup's players can send voice notes here.");
    const kept = await keepVoice(me, files);
    if ("problem" in kept) return no(kept.problem);
    picture = kept.id;
  }
  const quote = Number.isInteger(what?.quote) && what.quote! > 0 && what.quote! < 2_147_483_648 ? what.quote! : null;
  return (await getDb()).transaction(async (tx): Promise<Said> => {
    const about = await aboutRoom(tx, at.kind, at.id);
    if (!about) return no("This chat is gone.");
    // A message that was just removed can still be answered; the answer simply has no quote.
    const [parent] = quote ? await tx.select({ id: comments.id, authorId: comments.authorId }).from(comments).where(and(eq(comments.id, quote), inRoom(at.kind, at.id), isNull(comments.removedAt))) : [];
    const [row] = await tx.insert(comments).values({ authorId: me.id, body: words, sticker, voice: spoken, parentId: parent?.id ?? null, lobby: at.kind === "lobby", cupId: at.kind === "cup" ? at.id : null, matchId: at.kind === "match" ? at.id : null }).returning({ id: comments.id });
    if (picture) await tx.update(pictures).set({ commentId: row.id }).where(eq(pictures.id, picture));
    if (options) await tx.insert(polls).values({ commentId: row.id, options });
    await bump(tx, at.room);
    const href = `${about.href}#c${row.id}`, said = spoken ? `${me.username} sent a voice note` : picture && !words ? `${me.username} sent a picture` : sticker ? `${me.username} sent a s${inShort({ body: "", sticker }).slice(1)}` : `${me.username}${options ? " asks" : ""}: “${inShort({ body: words, sticker })}”`;
    const names = [...new Set([...words.matchAll(/(?<![\w.-])@([a-z0-9_.-]{3,30})/gi)].map((m) => m[1].toLowerCase().replace(/[.-]+$/, "")))].slice(0, 5);
    const named = names.length ? (await tx.select({ id: users.id }).from(users).where(inArray(users.username, names))).map((u) => u.id) : [];
    // People who blocked the writer hear nothing, and neither does anyone looking at the chat right now.
    const deaf = new Set<number | null>([me.id, ...(await tx.select({ id: blocks.userId }).from(blocks).where(eq(blocks.blockedId, me.id))).map((b) => b.id),
      ...(await tx.select({ id: reads.userId }).from(reads).where(and(eq(reads.room, at.room), gt(reads.seenAt, new Date(Date.now() - 15_000))))).map((r) => r.id)]);
    const answered = parent?.authorId ?? null;
    if (!deaf.has(answered)) await notify(tx, [answered], `${me.username} replied to you in ${about.title}. ${said}`, href, "social");
    deaf.add(answered);
    await notify(tx, named.filter((n) => !deaf.has(n)), `${me.username} mentioned you in ${about.title}. ${said}`, href, "social");
    for (const n of named) deaf.add(n);
    await notifyChat(tx, (await audience(tx, at.kind, at.id)).filter((n) => !deaf.has(n)), { name: about.title, href: about.href }, said, href, at.kind === "lobby" ? "lobby" : "cup");
    return { ok: true, id: row.id };
  });
}

// Called while the chat is open: remembers how far they've read, and clears its alerts.
export async function seen(where: string, lastId: number) {
  const me = await getMe(), at = parseRoom(where);
  if (!me || !at || !Number.isInteger(lastId) || lastId < 1 || lastId > 2_147_483_647) return;
  await markRead(me.id, at.room, lastId);
  const about = await aboutRoom(await getDb(), at.kind, at.id);
  if (about && (await clearAlerts(me.id, about.href))) revalidatePath("/", "layout"); // the bell's number goes down
}

const isId = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n < 2_147_483_648;
const GONE = { ok: false, message: "That message is gone." };
// The message and its chat, held so that two changes can't cross.
async function hold(tx: Tx, id: number) {
  const [c] = await tx.select().from(comments).where(and(eq(comments.id, id), isNull(comments.removedAt))).for("update");
  const room = c && roomOf(c);
  return c && room ? { c, room } : null;
}

// Fixes the words of your own message, soon after sending it.
export async function editMessage(id: number, text: string): Promise<{ ok: boolean; message: string }> {
  const me = await requireUser();
  if (!isId(id)) return GONE;
  if (me.mutedUntil && me.mutedUntil > new Date()) return { ok: false, message: `You can't write until ${formatWhen(me.mutedUntil)}.` };
  const body = commentBody.safeParse(text);
  if (!body.success) return { ok: false, message: body.error.issues[0].message };
  const bad = textProblem(body.data, me, (await getSettings()).blockedWords);
  if (bad) return { ok: false, message: bad };
  if (await overLimit(`edit:${me.id}`, 30, 15)) return { ok: false, message: "Slow down a little." };
  return (await getDb()).transaction(async (tx) => {
    const m = await hold(tx, id);
    if (!m || m.c.authorId !== me.id || !m.c.body) return GONE;
    if (Date.now() - m.c.createdAt.getTime() > EDIT_MINUTES * 60_000) return { ok: false, message: `You can edit a message for ${EDIT_MINUTES} minutes after sending it.` };
    if ((await tx.select({ id: polls.commentId }).from(polls).where(eq(polls.commentId, id))).length) return { ok: false, message: "A poll can't be edited once people can vote. Delete it and ask again." };
    if (m.c.body !== body.data) await tx.update(comments).set({ body: body.data, editedAt: new Date() }).where(eq(comments.id, id));
    await bump(tx, m.room);
    return { ok: true, message: "" };
  });
}

// The team keeps one message at the top of a chat.
export async function pinMessage(id: number, on: boolean): Promise<{ ok: boolean; message: string }> {
  await requireStaff();
  if (!isId(id)) return GONE;
  return (await getDb()).transaction(async (tx) => {
    const m = await hold(tx, id);
    if (!m) return GONE;
    await bump(tx, m.room);
    await tx.update(rooms).set({ pinnedId: on ? id : null }).where(on ? eq(rooms.room, m.room) : and(eq(rooms.room, m.room), eq(rooms.pinnedId, id)));
    return { ok: true, message: "" };
  });
}

// One vote each. Choosing the same answer again takes it back.
export async function votePoll(id: number, choice: number): Promise<{ ok: boolean; message: string }> {
  const me = await requireUser();
  if (!isId(id) || !Number.isInteger(choice)) return GONE;
  if (await overLimit(`vote-poll:${me.id}`, 60, 10)) return { ok: false, message: "Slow down a little." };
  return (await getDb()).transaction(async (tx) => {
    const m = await hold(tx, id), [p] = m ? await tx.select().from(polls).where(eq(polls.commentId, id)) : [];
    if (!m || !p || choice < 0 || choice >= p.options.length) return GONE;
    const [had] = await tx.select({ choice: pollVotes.choice }).from(pollVotes).where(and(eq(pollVotes.commentId, id), eq(pollVotes.userId, me.id)));
    if (had?.choice === choice) await tx.delete(pollVotes).where(and(eq(pollVotes.commentId, id), eq(pollVotes.userId, me.id)));
    else await tx.insert(pollVotes).values({ commentId: id, userId: me.id, choice }).onConflictDoUpdate({ target: [pollVotes.commentId, pollVotes.userId], set: { choice } });
    await bump(tx, m.room);
    return { ok: true, message: "" };
  });
}
