"use server";
import { and, eq, gt, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getMe, isStaff, overLimit, requireUser, type Me } from "@/lib/auth";
import { getDb, type Tx } from "@/lib/db";
import { blocks, comments, entries, matches, pictures, reads, users } from "@/lib/db/schema";
import { formatWhen } from "@/lib/format";
import { commentBody } from "@/lib/forms";
import { notify, notifyChat } from "@/lib/notify";
import { keepPictures } from "@/lib/picture-store";
import { getSettings } from "@/lib/queries";
import { aboutRoom, bump, clearAlerts, inRoom, inShort, markRead } from "@/lib/room-data";
import { parseRoom } from "@/lib/rooms";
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

export async function say(where: string, what: { text?: string; sticker?: string; quote?: number | null }, files?: FormData): Promise<Said> {
  const me = await requireUser(), at = parseRoom(where);
  if (!at) return no("This chat is gone.");
  if (me.mutedUntil && me.mutedUntil > new Date()) return no(`You can't write until ${formatWhen(me.mutedUntil)}.`);
  const sticker = isSticker(what?.sticker) ? what.sticker : null;
  const some = files instanceof FormData && files.has("full");
  const body = sticker || (some && !what?.text?.trim()) ? "" : commentBody.safeParse(what?.text);
  if (typeof body !== "string" && !body.success) return no(body.error.issues[0].message);
  const words = typeof body === "string" ? "" : body.data;
  const bad = words && textProblem(words, me, (await getSettings()).blockedWords);
  if (bad) return no(bad);
  if (!isStaff(me) && (await overLimit(`chat:${me.id}`, isNew(me) ? 25 : 60, 5))) return no("You're sending a lot. Take a short break.");
  let picture: number | undefined;
  if (some) {
    if (!(await canShow(me, at.kind, at.id))) return no(at.kind === "match" ? "Only the two players can send pictures here." : "Only this cup's players can send pictures here.");
    const kept = await keepPictures(me, files, 1);
    if ("problem" in kept) return no(kept.problem);
    picture = kept.ids[0];
    if (!picture && !words) return no("That picture didn't work. Try another.");
  }
  const quote = Number.isInteger(what?.quote) && what.quote! > 0 && what.quote! < 2_147_483_648 ? what.quote! : null;
  return (await getDb()).transaction(async (tx): Promise<Said> => {
    const about = await aboutRoom(tx, at.kind, at.id);
    if (!about) return no("This chat is gone.");
    // A message that was just removed can still be answered; the answer simply has no quote.
    const [parent] = quote ? await tx.select({ id: comments.id, authorId: comments.authorId }).from(comments).where(and(eq(comments.id, quote), inRoom(at.kind, at.id), isNull(comments.removedAt))) : [];
    const [row] = await tx.insert(comments).values({ authorId: me.id, body: words, sticker, parentId: parent?.id ?? null, lobby: at.kind === "lobby", cupId: at.kind === "cup" ? at.id : null, matchId: at.kind === "match" ? at.id : null }).returning({ id: comments.id });
    if (picture) await tx.update(pictures).set({ commentId: row.id }).where(eq(pictures.id, picture));
    await bump(tx, at.room);
    const href = `${about.href}#c${row.id}`, said = picture && !words ? `${me.username} sent a picture` : sticker ? `${me.username} sent a s${inShort({ body: "", sticker }).slice(1)}` : `${me.username}: “${inShort({ body: words, sticker })}”`;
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
