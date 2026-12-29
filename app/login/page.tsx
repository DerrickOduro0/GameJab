import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/app/actions/account";
import { ActionForm, Field } from "@/components/ui";
import { getMe, safePath } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await getMe()) redirect(next);
  return (
    <section className="band page"><div className="in narrow">
      <h1>Sign in</h1>
      <ActionForm action={login.bind(null, next)} submit="Sign in" className="card">
        <Field label="Username"><input name="username" required autoComplete="username" autoCapitalize="none" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
      </ActionForm>
      <p>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link>. Forgot your password? Ask the organiser for a reset link.</p>
    </div></section>
  );
}
