import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signup } from "@/app/actions/account";
import { ActionForm, Field } from "@/components/ui";
import { getMe, safePath } from "@/lib/auth";
import { INVITE_COOKIE } from "@/lib/site";

export const metadata: Metadata = { title: "Create an account" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await getMe()) redirect(next);
  const from = (await cookies()).get(INVITE_COOKIE)?.value;
  return (
    <section className="band page"><div className="in narrow">
      <h1>Create an account</h1>
      {from && <p><b>{from} invited you.</b></p>}
      <p>Enter cups, build your record and join the community. It&apos;s free.</p>
      <ActionForm action={signup.bind(null, next)} submit="Create account" className="card">
        <Field label="Username" hint="Everyone sees this, so don't use your full name."><input name="username" required minLength={3} maxLength={30} autoComplete="username" autoCapitalize="none" /></Field>
        <Field label="Password" hint="At least 8 characters. Don't reuse your KONAMI ID password."><input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
        <label className="tick"><input type="checkbox" name="age" required /> <span>I&apos;m 13 or older</span></label>
        <label className="tick"><input type="checkbox" name="agree" required /> <span>I agree to the <Link href="/rules" target="_blank">community rules</Link> and have read the <Link href="/privacy" target="_blank">privacy page</Link></span></label>
        <div className="trap" aria-hidden><input name="website" tabIndex={-1} autoComplete="off" /></div>
      </ActionForm>
      <p>Already have one? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p>
    </div></section>
  );
}
