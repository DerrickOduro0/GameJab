import Link from "next/link";
import type { Step } from "@/lib/next";

// One slim line for each thing that needs this person. Nothing shows when nothing does.
export default function Todo({ steps }: { steps: Step[] }) {
  if (!steps.length) return null;
  return <nav className="todo" aria-label="Needs you"><ul>{steps.map((s) => <li key={s.href + s.title}><Link href={s.href}><span><b>{s.title}</b> <small>{s.text}</small></span><i>{s.label}</i></Link></li>)}</ul></nav>;
}
