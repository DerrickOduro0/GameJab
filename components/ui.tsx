"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/forms";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

// A form that shows the server's answer and keeps what was typed if something needs fixing.
export function ActionForm({ action, submit, children, reset = false, className, tone = "btn" }: {
  action: Action; submit: string; children?: ReactNode; reset?: boolean; className?: string; tone?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && reset) form.current?.reset(); }, [state, reset]);
  return (
    <form ref={form} action={run} className={className} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => run(data));
    }}>
      {children}
      <div className="submit">
        <button className={tone} disabled={pending}>{pending ? "Saving…" : submit}</button>
        <p role="status" className={state?.ok ? "msg good" : "msg bad"}>{state?.message}</p>
      </div>
    </form>
  );
}

// A single button. With `confirm`, it asks for a second tap before doing anything.
export function ActionButton({ action, children, confirm, className = "btn small" }: {
  action: () => Promise<FormState>; children: ReactNode; confirm?: string; className?: string;
}) {
  const [state, run, pending] = useActionState(async () => action(), null as FormState);
  const [asking, setAsking] = useState(false);
  return (
    <span className="act">
      <button type="button" className={className} disabled={pending} onBlur={() => setAsking(false)} onClick={() => {
        if (confirm && !asking) return setAsking(true);
        setAsking(false);
        startTransition(() => run());
      }}>{pending ? "Working…" : asking ? confirm : children}</button>
      <span role="status" className={state?.ok ? "msg good" : "msg bad"}>{state?.message}</span>
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
