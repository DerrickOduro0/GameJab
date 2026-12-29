import { report } from "@/app/actions/community";
import { REASONS } from "@/lib/forms";
import { ActionForm, Field } from "./ui";

export default function Report({ kind, id }: { kind: "post" | "comment" | "user"; id: number }) {
  return (
    <details className="more"><summary>Report</summary>
      <ActionForm action={report.bind(null, kind, id)} submit="Send report" tone="btn small">
        <Field label="What's wrong?"><select name="reason" required defaultValue=""><option value="" disabled>Choose a reason</option>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
      </ActionForm>
    </details>
  );
}
