import { toLocalInput, TIME_ZONE } from "@/lib/format";
import type { Cup } from "@/lib/db/schema";
import type { FormState } from "@/lib/forms";
import { ActionForm, Field } from "./ui";

const RULES = "One match per round. The winner goes through.\nIf it's level at full time, penalties decide it.\nBoth players report the score on the match page, with a screenshot.\nIf you don't play by the deadline, your opponent goes through if they said they were ready.";

export default function CupForm({ cup, action, submit }: { cup?: Cup; submit: string; action: (s: FormState, d: FormData) => Promise<FormState> }) {
  return (
    <ActionForm action={action} submit={submit} className="card grid2">
      <Field label="Cup name"><input name="name" required maxLength={60} defaultValue={cup?.name} /></Field>
      <Field label="Places"><select name="capacity" defaultValue={cup?.capacity ?? 16}>{[4, 8, 16, 32, 64].map((n) => <option key={n} value={n}>{n} players</option>)}</select></Field>
      <Field label="Time to play each round" hint="Players agree when to play, and the day ends at midnight Ghana time."><select name="roundDays" defaultValue={cup?.roundDays ?? 1}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n === 7 ? "1 week" : n === 1 ? "1 day" : `${n} days`}</option>)}<option value={0}>I set the kick-off times myself</option></select></Field>
      <Field label="Start" hint={`${TIME_ZONE} time. Leave empty if you haven't decided.`}><input name="startsAt" type="datetime-local" defaultValue={toLocalInput(cup?.startsAt ?? null)} /></Field>
      <Field label="Prize" hint="Optional."><input name="prize" maxLength={80} defaultValue={cup?.prize} /></Field>
      <Field label="Short description" hint="Shown under the cup's name."><textarea name="about" rows={3} maxLength={280} defaultValue={cup?.about} /></Field>
      <Field label="Rules" hint="One per line."><textarea name="rules" rows={5} maxLength={3000} defaultValue={cup?.rules ?? RULES} /></Field>
      <Field label="YouTube stream for the whole cup" hint="Optional. A match can have its own link too."><input name="streamUrl" type="url" placeholder="https://" defaultValue={cup?.streamUrl} /></Field>
    </ActionForm>
  );
}
