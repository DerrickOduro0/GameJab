import { asc } from "drizzle-orm";
import Link from "next/link";
import { createCup, deleteStyle } from "@/app/actions/organiser";
import CupForm from "@/components/CupForm";
import Organiser from "@/components/Organiser";
import { ActionButton } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { styles } from "@/lib/db/schema";

export default async function Page({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  await requireCupStaff();
  const [{ style }, saved] = await Promise.all([searchParams, (await getDb()).select().from(styles).orderBy(asc(styles.name))]);
  const start = saved.find((s) => String(s.id) === style);
  return (
    <Organiser title="New competition">
      <p>It stays hidden until you open sign-ups.</p>
      {saved.length > 0 && <div className="card"><h3>Start from one of your styles</h3><ul className="people">{saved.map((s) => <li key={s.id}><Link href={`/organiser/cups/new?style=${s.id}`} aria-current={s === start ? "true" : undefined}>{s.name}{s === start && " (chosen)"}</Link><ActionButton className="btn small line" action={deleteStyle.bind(null, s.id)} confirm="Tap to remove">Remove</ActionButton></li>)}</ul></div>}
      <CupForm key={start?.id ?? 0} start={start} action={createCup} submit="Create it" />
    </Organiser>
  );
}
