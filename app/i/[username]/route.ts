import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { INVITE_COOKIE } from "@/lib/site";

// Someone's invite link. It remembers who sent them for 30 days, then goes to the sign-up page.
export async function GET(_: Request, { params }: { params: Promise<{ username: string }> }) {
  const name = (await params).username.toLowerCase().slice(0, 40);
  const [user] = await (await getDb()).select({ username: users.username }).from(users).where(eq(users.username, name));
  if (await getMe()) redirect(user ? `/players/${user.username}` : "/");
  if (!user) redirect("/signup");
  (await cookies()).set(INVITE_COOKIE, user.username, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 30 * 86_400, path: "/" });
  redirect("/signup?next=/cups");
}
