import type { Metadata } from "next";
import { redeemResetLink } from "@/app/actions/account";
import { ActionForm, Field } from "@/components/ui";

export const metadata: Metadata = { title: "New password", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <section className="band page"><div className="in narrow">
      <h1>Choose a new password</h1>
      <ActionForm action={redeemResetLink.bind(null, token)} submit="Save password" className="card">
        <Field label="New password" hint="At least 12 characters."><input name="password" type="password" required minLength={12} autoComplete="new-password" /></Field>
        <Field label="New password again"><input name="again" type="password" required minLength={12} autoComplete="new-password" /></Field>
      </ActionForm>
    </div></section>
  );
}
