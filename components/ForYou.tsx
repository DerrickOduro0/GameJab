import Link from "next/link";
import type { Step } from "@/lib/next";

export default function ForYou({ name, steps }: { name: string; steps: Step[] }) {
  return (
    <section className="band foryou"><div className="in"><h2>Hi {name}. Here&apos;s what&apos;s next</h2>
      <ul>{steps.map((s) => <li key={s.href + s.title} className={s.tone}><Link href={s.href}><div><h3>{s.title}</h3><p>{s.text}</p></div><b className={s.urgent ? "btn small" : "btn small line"}>{s.label}</b></Link></li>)}</ul>
    </div></section>
  );
}
