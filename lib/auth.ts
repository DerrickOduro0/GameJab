import "server-only";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { getDb } from "./db";
import { checkPassword, hashPassword } from "./password";
import { rateLimits, sessions, users, type User } from "./db/schema";

const COOKIE = "gamejab_session";
const DAYS = { player: 180, moderator: 30, co_organiser: 30, organiser: 30 }; // players stay signed in, like an app
export { checkPassword, hashPassword };
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: number) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const [{ role }] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId));
  const expiresAt = new Date(Date.now() + DAYS[role] * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
}

export async function sessionHash() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? hashToken(token) : null;
}

export type Me = Pick<User, "id" | "username" | "role" | "gameName" | "createdAt" | "look" | "mutedUntil">;
export const isBanned = (u: Pick<User, "bannedUntil">) => u.bannedUntil !== null && u.bannedUntil > new Date();
export const isStaff = (u: Pick<User, "role"> | null) => u !== null && u.role !== "player";

export const getMe = cache(async (): Promise<Me | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: users.id, username: users.username, role: users.role, gameName: users.gameName, createdAt: users.createdAt, look: users.look, mutedUntil: users.mutedUntil, bannedUntil: users.bannedUntil })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  if (!row || isBanned(row)) return null;
  const { bannedUntil: _, ...me } = row;
  return me;
});

// Every page and action that needs a sign-in calls one of these first.
export async function requireUser(next = "") {
  const me = await getMe();
  if (!me) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return me;
}
export async function requireStaff() {
  const me = await requireUser("/organiser/reports");
  if (!isStaff(me)) redirect("/");
  return me;
}
// Runs cups: the organiser and any co-organisers.
export const runsCups = (u: Pick<User, "role"> | null) => u?.role === "organiser" || u?.role === "co_organiser";
export const deskFor = (u: Pick<User, "role"> | null) => (runsCups(u) ? "/organiser" : isStaff(u) ? "/organiser/reports" : null);
export async function requireCupStaff() {
  const me = await requireUser("/organiser");
  if (!runsCups(me)) redirect(deskFor(me) ?? "/");
  return me;
}
// The site's owner only: settings, roles, password links, and anything that wipes a cup.
export async function requireOrganiser() {
  const me = await requireUser("/organiser");
  if (me.role !== "organiser") redirect(deskFor(me) ?? "/");
  return me;
}

// Only paths on this site, so a sign-in link can't send someone elsewhere.
export const safePath = (path: unknown) => (typeof path === "string" && /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : "/");

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

// Counts attempts in the database, so the limit holds across servers.
export async function overLimit(key: string, max: number, minutes: number) {
  const db = await getDb();
  const reset = sql`now() + ${minutes} * interval '1 minute'`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt: reset as unknown as Date })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then ${reset} else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  return row.count > max;
}
