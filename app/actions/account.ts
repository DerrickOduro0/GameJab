"use server";
import { and, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, timingSafeEqual } from "node:crypto";
import { checkPassword, clientIp, endSession, hashPassword, hashToken, isBanned, overLimit, requireUser, safePath, startSession } from "@/lib/auth";
import { bumpAll } from "@/lib/room-data";
import { getDb } from "@/lib/db";
import { comments, cups, entries, pictures, posts, resetLinks, sessions, users } from "@/lib/db/schema";
import { accountForm, done, fail, fields, firstError, lookForm, profileForm, type FormState } from "@/lib/forms";
import { formatWhen } from "@/lib/format";
import { getSettings } from "@/lib/queries";
import { getProfile } from "@/lib/community";
import { CHAMPION } from "@/lib/look";
import { notify } from "@/lib/notify";
import { INVITE_COOKIE } from "@/lib/site";
import { hasBlockedWord, textProblem } from "@/lib/safety";

// Names that could pass as staff or as Konami.
const RESERVED = /admin|organi[sz]er|moderator|gamejab|konami|efootball|official|support|^(mod|staff|deleted)[\d_.-]*$/;
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

// Creates the first organiser. It refuses once one exists.
export async function setup(_: FormState, data: FormData): Promise<FormState> {
  if (await overLimit(`setup:${await clientIp()}`, 10, 15)) return fail("Too many tries. Wait 15 minutes.");
  if (process.env.NODE_ENV === "production") {
    const code = process.env.SETUP_CODE;
    if (!code) return fail("Set SETUP_CODE in your host's settings first.");
    if (!same(String(data.get("code") ?? ""), code)) return fail("That setup code isn't right.");
  }
  const form = accountForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  if (data.get("password") !== data.get("again")) return fail("The two passwords don't match.");
  const passwordHash = await hashPassword(form.data.password);
  const result = await (await getDb()).transaction(async (tx): Promise<number | "exists" | "taken"> => {
    await tx.execute(sql`select pg_advisory_xact_lock(4711)`);
    if ((await tx.select({ id: users.id }).from(users).where(eq(users.role, "organiser")).limit(1)).length) return "exists";
    const [row] = await tx.insert(users).values({ username: form.data.username, passwordHash, role: "organiser" }).onConflictDoNothing().returning({ id: users.id });
    return row?.id ?? "taken";
  });
  if (result === "exists") return fail("The organiser account already exists. Sign in instead.");
  if (result === "taken") return fail("That username is taken.");
  await startSession(result);
  redirect("/organiser");
}

export async function signup(next: string, _: FormState, data: FormData): Promise<FormState> {
  if (data.get("website")) return fail("Something went wrong. Try again."); // hidden field that only bots fill in
  const form = accountForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  if (data.get("age") !== "on") return fail("You need to be 13 or older to join.");
  if (data.get("agree") !== "on") return fail("Please agree to the community rules.");
  const { username, password } = form.data;
  if (RESERVED.test(username) || hasBlockedWord(username, (await getSettings()).blockedWords)) return fail("That username isn't available.");
  if (await overLimit(`signup:${await clientIp()}`, 10, 60)) return fail("Too many new accounts from this connection. Try again in an hour.");
  const from = (await cookies()).get(INVITE_COOKIE)?.value;
  const [host] = from ? await (await getDb()).select({ id: users.id }).from(users).where(eq(users.username, from.toLowerCase().slice(0, 40))) : [];
  const [row] = await (await getDb()).insert(users).values({ username, passwordHash: await hashPassword(password), invitedBy: host?.id ?? null }).onConflictDoNothing().returning({ id: users.id });
  if (!row) return fail("That username is taken.");
  if (host) { (await cookies()).delete(INVITE_COOKIE); await (await getDb()).transaction((tx) => notify(tx, [host.id], `${username} joined with your invite link.`, "/invite", "social")); }
  await startSession(row.id);
  redirect(safePath(next));
}

export async function login(next: string, _: FormState, data: FormData): Promise<FormState> {
  const username = String(data.get("username") ?? "").trim().toLowerCase().slice(0, 60);
  const password = String(data.get("password") ?? "").slice(0, 200);
  const blocked = (await overLimit(`login-ip:${await clientIp()}`, 10, 15)) || (await overLimit(`login-user:${username}`, 30, 15));
  if (blocked) return fail("Too many tries. Wait 15 minutes.");
  const [row] = await (await getDb()).select().from(users).where(eq(users.username, username));
  if (!(await checkPassword(password, row?.passwordHash))) return fail("That username or password isn't right.");
  if (isBanned(row)) return fail(row.bannedUntil!.getFullYear() > 9000 ? `This account is banned. ${row.banReason}` : `This account is suspended until ${formatWhen(row.bannedUntil!)}. ${row.banReason}`);
  await startSession(row.id);
  redirect(safePath(next));
}

export async function logout() {
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function saveProfile(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  const form = profileForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  if (hasBlockedWord(`${form.data.gameName} ${form.data.bio}`, (await getSettings()).blockedWords)) return fail("That includes a word that isn't allowed here.");
  await (await getDb()).update(users).set(form.data).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return done("Profile saved.");
}

export async function saveLook(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser("/settings/look");
  const form = lookForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const { look, team, club } = form.data;
  const bad = textProblem(`${team}\n${club}`, me, (await getSettings()).blockedWords);
  if (bad) return fail(bad);
  if (look.scene === CHAMPION && !(await getProfile(me.username))?.stats.titles) return fail("The Champion background unlocks when you win a cup.");
  await (await getDb()).update(users).set({ look, team, club }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return done("Saved. Everyone sees your new look.");
}

export async function changePassword(_: FormState, data: FormData): Promise<FormState> {
  const { id, username } = await requireUser();
  if (await overLimit(`password:${id}`, 10, 15)) return fail("Too many tries. Wait 15 minutes.");
  const form = accountForm.safeParse({ username, password: String(data.get("password") ?? "") });
  if (!form.success) return firstError(form.error);
  if (data.get("password") !== data.get("again")) return fail("The two passwords don't match.");
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.id, id));
  if (!(await checkPassword(String(data.get("current") ?? ""), row.passwordHash))) return fail("Your current password isn't right.");
  await db.update(users).set({ passwordHash: await hashPassword(form.data.password) }).where(eq(users.id, id));
  await db.delete(sessions).where(eq(sessions.userId, id)); // signs out every device
  await startSession(id);
  return done("Password changed. Other devices are signed out.");
}

export async function redeemResetLink(token: string, _: FormState, data: FormData): Promise<FormState> {
  if (await overLimit(`reset:${await clientIp()}`, 10, 15)) return fail("Too many tries. Wait 15 minutes.");
  const password = accountForm.shape.password.safeParse(String(data.get("password") ?? ""));
  if (!password.success) return firstError(password.error);
  if (data.get("password") !== data.get("again")) return fail("The two passwords don't match.");
  const passwordHash = await hashPassword(password.data);
  const id = await (await getDb()).transaction(async (tx) => {
    const [link] = await tx.delete(resetLinks).where(and(eq(resetLinks.tokenHash, hashToken(String(token))), gt(resetLinks.expiresAt, new Date()))).returning();
    if (!link) return null;
    await tx.update(users).set({ passwordHash }).where(eq(users.id, link.userId));
    await tx.delete(sessions).where(eq(sessions.userId, link.userId));
    return link.userId;
  });
  if (id === null) return fail("This link has expired or was already used. Ask the organiser for a new one.");
  redirect("/login");
}

export async function deleteAccount(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  if (me.role === "organiser") return fail("The organiser account can't be deleted here.");
  if (await overLimit(`password:${me.id}`, 10, 15)) return fail("Too many tries. Wait 15 minutes.");
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.id, me.id));
  if (!(await checkPassword(String(data.get("current") ?? ""), row.passwordHash))) return fail("Your password isn't right.");
  await db.transaction(async (tx) => {
    const drawn = tx.select({ id: cups.id }).from(cups).where(inArray(cups.status, ["live", "finished"]));
    await tx.delete(entries).where(and(eq(entries.userId, me.id), notInArray(entries.cupId, drawn)));
    await tx.update(entries).set({ phone: "" }).where(eq(entries.userId, me.id));
    const now = new Date();
    await tx.update(posts).set({ title: "Deleted post", body: "", videoUrl: "", removedAt: now }).where(eq(posts.authorId, me.id));
    await tx.update(comments).set({ body: "", sticker: null, removedAt: now }).where(eq(comments.authorId, me.id));
    await tx.update(pictures).set({ postId: null, commentId: null }).where(eq(pictures.userId, me.id));
    await bumpAll(tx);
    await tx.delete(users).where(eq(users.id, me.id)); // sessions, votes and notifications go with it
  });
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}
