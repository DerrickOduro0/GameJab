import type { Metadata } from "next";
import { goLive } from "@/app/actions/streams";
import { ActionForm, Field } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { HOURS, myMatches } from "@/lib/streams";

export const metadata: Metadata = { title: "Go live" };

export default async function Page({ searchParams }: { searchParams: Promise<{ match?: string }> }) {
  const me = await requireUser("/watch/live");
  const [{ match }, mine] = await Promise.all([searchParams, myMatches(me.id)]);
  return (
    <section className="band page"><div className="in slim">
      <h1>Go live</h1>
      <ol className="how plain"><li>Start your stream on YouTube or TikTok.</li><li>Tap Share in YouTube or TikTok, copy the link and paste it here.</li><li>It shows on Watch until you end it, or for {HOURS} hours.</li></ol>
      <ActionForm action={goLive} submit="Show my stream" className="card">
        <Field label="Link to your live" hint="YouTube plays on GameJab, so set it to public or unlisted and allow embedding. TikTok opens your live on TikTok, and your @username works too."><input name="url" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" required placeholder="Paste your link" /></Field>
        <Field label="Title"><input name="title" required maxLength={80} placeholder="Semi-final, Kofi v Ama" /></Field>
        {mine.length > 0 && <Field label="Which match is it?" hint="It shows on the match page too, and your opponent is told."><select name="matchId" defaultValue={mine.some((m) => String(m.id) === match) ? match : ""}><option value="">Not a cup match</option>{mine.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>}
      </ActionForm>
    </div></section>
  );
}
