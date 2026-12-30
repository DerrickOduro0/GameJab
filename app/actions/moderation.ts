"use server";
import { and, eq, exists, isNotNull, isNull, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { hashToken, requireOrganiser, requireStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { comments, pictures, posts, reports, resetLinks, sessions, users } from "@/lib/db/schema";
import { done, fail, type FormState } from "@/lib/forms";
import { forgetComment, notify } from "@/lib/notify";
import { bumpAll, bumpFor } from "@/lib/room-data";
import { SITE_URL } from "@/lib/site";

const refresh = () => revalidatePath("/", "layout");
const now = () => new Date();
const RANK = { player: 0, moderator: 1, co_organiser: 2, organiser: 3 };
const NEWS = { moderator: ["You're a moderator now. You can remove posts and suspend players.", "/organiser/reports"], co_organiser: ["You're a co-organiser now. You can run cups from the dashboard.", "/organiser"] } as const;

export async function setRemoved(kind: "post" | "comment", id: number, removed: boolean): Promise<FormState> {
  await requireStaff();
  await (await getDb()).transaction(async (tx) => {
    const table = kind === "post" ? posts : comments;
    const [row] = await tx.update(table).set({ removedAt: removed ? now() : null }).where(eq(table.id, id)).returning({ authorId: table.authorId });
    if (row && kind === "comment") await bumpFor(tx, id);
    if (!row || !removed) return;
    if (kind === "comment") await forgetComment(tx, id);
    await notify(tx, [row.authorId], `A moderator removed your ${kind} for breaking the community rules.`, "/rules");
    await tx.update(reports).set({ resolvedAt: now() }).where(and(eq(kind === "post" ? reports.postId : reports.commentId, id), isNull(reports.resolvedAt)));
  });
  refresh();
  return done(removed ? "Removed." : "Put back.");
}

export async function setPostFlag(id: number, flag: "pinned" | "locked", on: boolean): Promise<FormState> {
  await requireStaff();
  if (flag !== "pinned" && flag !== "locked") return fail("Unknown choice.");
  await (await getDb()).update(posts).set({ [flag]: Boolean(on) }).where(eq(posts.id, id));
  refresh();
  return done("Saved.");
}

export async function resolveReport(id: number): Promise<FormState> {
  await requireStaff();
  await (await getDb()).transaction(async (tx) => {
    const [r] = await tx.select().from(reports).where(and(eq(reports.id, id), isNull(reports.resolvedAt)));
    if (!r) return;
    // The answer covers everyone who reported the same thing, and brings it back if the reports had hidden it.
    const same = r.postId ? eq(reports.postId, r.postId) : r.commentId ? eq(reports.commentId, r.commentId) : eq(reports.id, id);
    await tx.update(reports).set({ resolvedAt: now() }).where(and(same, isNull(reports.resolvedAt)));
    if (r.postId) await tx.update(posts).set({ removedAt: null }).where(and(eq(posts.id, r.postId), ne(posts.title, "Deleted post")));
    if (r.commentId) { await tx.update(comments).set({ removedAt: null }).where(and(eq(comments.id, r.commentId), or(ne(comments.body, ""), isNotNull(comments.sticker), comments.voice, exists(tx.select({ id: pictures.id }).from(pictures).where(eq(pictures.commentId, r.commentId)))))); await bumpFor(tx, r.commentId); }
  });
  refresh();
  return done("Closed.");
}

export async function ban(userId: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireStaff();
  const days = { "1": 1, "7": 7, "30": 30, forever: 0 }[String(data.get("length"))];
  if (days === undefined) return fail("Choose how long.");
  const reason = String(data.get("reason") ?? "").trim().slice(0, 200);
  const result = await (await getDb()).transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user) return fail("That account is gone.");
    if (RANK[user.role] >= RANK[me.role] || (user.role !== "player" && me.role !== "organiser")) return fail("You can't ban that account.");
    await tx.update(users).set({ bannedUntil: days ? new Date(Date.now() + days * 86_400_000) : new Date("9999-01-01"), banReason: reason, role: "player" }).where(eq(users.id, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    if (data.get("wipe") === "on") {
      await tx.update(posts).set({ removedAt: now() }).where(and(eq(posts.authorId, userId), isNull(posts.removedAt)));
      await tx.update(comments).set({ removedAt: now() }).where(and(eq(comments.authorId, userId), isNull(comments.removedAt)));
      await bumpAll(tx);
    }
    await tx.update(reports).set({ resolvedAt: now() }).where(and(eq(reports.userId, userId), isNull(reports.resolvedAt)));
    return done(`${user.username} is ${days ? `suspended for ${days} day${days > 1 ? "s" : ""}` : "banned"}.`);
  });
  refresh();
  return result;
}

export async function unban(userId: number): Promise<FormState> {
  await requireStaff();
  await (await getDb()).update(users).set({ bannedUntil: null, banReason: "" }).where(eq(users.id, userId));
  refresh();
  return done("They can sign in again.");
}

// Muted players can still play and report scores. They just can't write for a while.
export async function setMute(userId: number, days: number): Promise<FormState> {
  const me = await requireStaff();
  if (![0, 1, 7].includes(days)) return fail("Choose how long.");
  const [user] = await (await getDb()).select({ role: users.role, username: users.username }).from(users).where(eq(users.id, userId));
  if (!user || RANK[user.role] >= RANK[me.role]) return fail("You can't mute that account.");
  await (await getDb()).update(users).set({ mutedUntil: days ? new Date(Date.now() + days * 86_400_000) : null }).where(eq(users.id, userId));
  refresh();
  return done(days ? `${user.username} can't write for ${days === 1 ? "a day" : "a week"}.` : `${user.username} can write again.`);
}

// Only the organiser gives out roles, and nobody can be made a second organiser.
export async function setRole(userId: number, _: FormState, data: FormData): Promise<FormState> {
  await requireOrganiser();
  const role = String(data.get("role"));
  if (role !== "player" && role !== "moderator" && role !== "co_organiser") return fail("Choose a role.");
  const result = await (await getDb()).transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || user.role === "organiser") return fail("That role can't be changed.");
    if (role !== "player" && user.bannedUntil && user.bannedUntil > now()) return fail("Lift the suspension first.");
    if (user.role === role) return done("Nothing to change.");
    await tx.update(users).set({ role }).where(eq(users.id, userId));
    if (role !== "player") await notify(tx, [userId], NEWS[role][0], NEWS[role][1]);
    return done(role === "player" ? `${user.username} is a player again.` : `${user.username} is a ${role === "moderator" ? "moderator" : "co-organiser"} now.`);
  });
  refresh();
  return result;
}

// Makes a link the organiser passes on themselves. It works once, for a day.
export async function makeResetLink(userId: number): Promise<FormState> {
  await requireOrganiser();
  const token = randomBytes(32).toString("base64url");
  const db = await getDb();
  const [user] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId));
  if (!user || user.role === "organiser") return fail("That account can't be reset here.");
  await db.delete(resetLinks).where(eq(resetLinks.userId, userId));
  await db.insert(resetLinks).values({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + 86_400_000) });
  return done(`Send them this link. It works once, within 24 hours: ${SITE_URL}/reset/${token}`);
}
