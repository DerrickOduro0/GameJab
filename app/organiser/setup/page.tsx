import { redirect } from "next/navigation";
import { setup } from "@/app/actions/account";
import { ActionForm, Field } from "@/components/ui";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";

export default async function Setup() {
  if ((await (await getDb()).select({ id: users.id }).from(users).where(eq(users.role, "organiser")).limit(1)).length) redirect("/login?next=/organiser");
  return (
    <section className="band page"><div className="in narrow">
      <h1>Create your organiser account</h1>
      <p>This is the only account that can run cups. This page closes once it&apos;s made.</p>
      <ActionForm action={setup} submit="Create account" className="card">
        {process.env.NODE_ENV === "production" && <Field label="Setup code" hint="The SETUP_CODE from your host's settings."><input name="code" type="password" required autoComplete="off" /></Field>}
        <Field label="Username"><input name="username" required autoComplete="username" autoCapitalize="none" /></Field>
        <Field label="Password" hint="At least 12 characters."><input name="password" type="password" required minLength={12} autoComplete="new-password" /></Field>
        <Field label="Password again"><input name="again" type="password" required minLength={12} autoComplete="new-password" /></Field>
      </ActionForm>
    </div></section>
  );
}
