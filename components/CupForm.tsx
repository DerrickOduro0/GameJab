import { toLocalInput, TIME_ZONE } from "@/lib/format";
import type { Cup } from "@/lib/db/schema";
import { SIZES, type FormState } from "@/lib/forms";
import { explain, KNOCKOUT, type Format } from "@/lib/league";
import StyleFields from "./StyleFields";
import { ActionForm, Field } from "./ui";

export type Start = { name: string; format: Format; roundDays: number; rules: string };

export default function CupForm({ cup, start, action, submit }: { cup?: Cup; start?: Start; submit: string; action: (s: FormState, d: FormData) => Promise<FormState> }) {
  const drawn = cup?.status === "live" || cup?.status === "finished";
  const days = <Field label="Time to play each round" hint="Players agree when to play, and the day ends at midnight Ghana time."><select name="roundDays" defaultValue={cup?.roundDays ?? start?.roundDays ?? 1}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n === 7 ? "1 week" : n === 1 ? "1 day" : `${n} days`}</option>)}<option value={0}>I set the kick-off times myself</option></select></Field>;
  const begins = <Field label="Start" hint={`Ghana time. Leave empty if you haven't decided.`}><input name="startsAt" type="datetime-local" defaultValue={toLocalInput(cup?.startsAt ?? null)} /></Field>;
  const extra = <>
    <Field label="Prize" hint="Optional."><input name="prize" maxLength={80} defaultValue={cup?.prize} /></Field>
    <Field label="Short description" hint="Optional."><textarea name="about" rows={3} maxLength={280} defaultValue={cup?.about} /></Field>
    <Field label="YouTube stream for the whole competition" hint="Optional. A match can have its own link too."><input name="streamUrl" type="url" placeholder="https://" defaultValue={cup?.streamUrl} /></Field>
  </>;
  return (
    <ActionForm action={action} submit={submit} className="card grid2">
      <Field label="Name"><input name="name" required maxLength={60} defaultValue={cup?.name} /></Field>
      {drawn ? <>
        <div className="field"><span>Style</span><p>{explain(cup.format, cup.capacity)} It can&apos;t change after the draw.</p></div>
        <input type="hidden" name="capacity" value={cup.capacity} /><input type="hidden" name="roundDays" value={cup.roundDays} />
        <Field label="Rules" hint="One per line."><textarea name="rules" rows={5} maxLength={3000} defaultValue={cup.rules} /></Field>
        <Field label="Name for this style" hint="Optional. Players see it."><input name="styleName" maxLength={30} defaultValue={cup.styleName} /></Field>
        {begins}{extra}
      </> : <StyleFields sizes={SIZES} capacity={cup?.capacity ?? 16} format={cup?.format ?? start?.format ?? KNOCKOUT} rules={cup?.rules ?? (start?.rules || undefined)} styleName={cup?.styleName ?? start?.name ?? ""} extra={extra}>{days}{begins}</StyleFields>}
    </ActionForm>
  );
}
