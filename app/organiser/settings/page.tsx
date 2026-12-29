import { saveSettings } from "@/app/actions/organiser";
import Link from "next/link";
import Organiser from "@/components/Organiser";
import { ActionForm, Field } from "@/components/ui";
import { requireOrganiser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";

export default async function Page() {
  await requireOrganiser();
  const s = await getSettings();
  return (
    <Organiser title="Site settings">
      <ActionForm action={saveSettings} submit="Save settings" className="card">
        <h3>Your links</h3>
        <Field label="YouTube channel"><input name="youtubeUrl" type="url" placeholder="https://www.youtube.com/@" defaultValue={s.youtubeUrl} /></Field>
        <Field label="TikTok profile" hint="Also adds a Watch on TikTok button beside the stream."><input name="tiktokUrl" type="url" placeholder="https://www.tiktok.com/@" defaultValue={s.tiktokUrl} /></Field>
        <Field label="WhatsApp group invite"><input name="whatsappUrl" type="url" placeholder="https://chat.whatsapp.com/" defaultValue={s.whatsappUrl} /></Field>
        <h3>Blocked words</h3>
        <Field label="Words nobody can use" hint="One per line, or separated by commas. Applies to posts, comments, usernames and bios."><textarea name="blockedWords" rows={4} maxLength={2000} defaultValue={s.blockedWords} /></Field>
      </ActionForm>
      <p>Your own password is under <Link href="/settings">your settings</Link>.</p>
    </Organiser>
  );
}
