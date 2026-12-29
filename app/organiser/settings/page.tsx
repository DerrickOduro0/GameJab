import { saveRules, saveSettings } from "@/app/actions/organiser";
import Link from "next/link";
import Organiser from "@/components/Organiser";
import { ActionForm, Field } from "@/components/ui";
import { requireOrganiser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { fillRules, RULE_KEYS, RULES, type RuleKey } from "@/lib/rules";

export default async function Page() {
  await requireOrganiser();
  const s = await getSettings();
  const rules = fillRules(s.rules), groups = [...new Set(RULE_KEYS.map((k) => RULES[k].group))];
  const usual = RULE_KEYS.every((k) => rules[k] === RULES[k].start);
  const pick = (k: RuleKey) => { const r: { label: string; hint?: string; start: number; options: number[]; say: (n: number) => string } = RULES[k]; return <Field key={k} label={r.label} hint={r.hint}><select name={k} defaultValue={rules[k]}>{r.options.map((n) => <option key={n} value={n}>{r.say(n)}{n === r.start ? " (usual)" : ""}</option>)}</select></Field>; };
  return (
    <Organiser title="Site settings">
      <ActionForm key={s.rules.resetAt ?? 0} action={saveRules} submit="Save changes" className="card">
        {groups.map((g) => <div key={g} className="rulebox"><h3>{g}</h3><div className="grid2">{RULE_KEYS.filter((k) => RULES[k].group === g).map(pick)}</div></div>)}
      </ActionForm>
      {!usual && <ActionForm action={saveRules} submit="Put them all back to usual" tone="btn small line"><input type="hidden" name="reset" value="1" /></ActionForm>}
      <ActionForm action={saveSettings} submit="Save links and words" className="card">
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
