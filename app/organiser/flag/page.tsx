import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { giveFlag, pauseFlag, removeFromLine } from "@/app/actions/flag";
import MatchEditor, { listLog, listSaid } from "@/components/MatchEditor";
import Organiser from "@/components/Organiser";
import { ActionButton, ActionForm, Field } from "@/components/ui";
import { requireCupStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cups, entries, users } from "@/lib/db/schema";
import { defended, getFlag, heldFor } from "@/lib/flag";
import { viewCup } from "@/lib/queries";

export default async function Page() {
  await requireCupStaff();
  const db = await getDb();
  const [flag, winners] = await Promise.all([getFlag(),
    db.select({ username: users.username, cup: cups.name }).from(cups).innerJoin(entries, eq(entries.id, cups.championId)).innerJoin(users, eq(users.id, entries.userId)).where(eq(cups.sample, false)).orderBy(desc(cups.id)).limit(3)]);
  const [cup] = flag.cupId ? await db.select().from(cups).where(eq(cups.id, flag.cupId)) : [];
  const [view, said, log] = cup ? await Promise.all([viewCup(cup), listSaid(cup.id), listLog(cup.id)]) : [null, [], []];
  const games = view?.matches.toReversed().slice(0, 12) ?? [];
  return (
    <Organiser title="The flag" actions={flag.started && <Link className="btn small line" href="/flag">View page</Link>}>
      <div className="card next"><p>{flag.holder ? <><b>{flag.holder.name}</b> has held it for {heldFor(flag.holder.since)}, with {defended(flag.holder.defences)}.{flag.paused && " Challenges are paused."}</> : flag.started ? "Nobody holds it now. Choose who gets it next." : "Give the flag to a player to start. From then on, whoever beats them takes it."}</p>
        {flag.holder && <div className="acts"><ActionButton className="btn small line" action={pauseFlag.bind(null, !flag.paused)}>{flag.paused ? "Open challenges" : "Pause challenges"}</ActionButton></div>}</div>
      <ActionForm action={giveFlag} submit={flag.holder ? "Hand it over" : "Give the flag"} reset className="card">
        <h3>{flag.holder ? "Hand it to someone else" : "Choose the first holder"}</h3>
        <Field label="GameJab username" hint={winners.length ? `Recent winners: ${winners.map((w) => `${w.username} (${w.cup})`).join(", ")}.` : flag.holder ? "Use this to fix a wrong result. It ends any flag match being played." : "Pick anyone with an account."}><input name="username" required maxLength={31} autoCapitalize="none" autoCorrect="off" /></Field>
      </ActionForm>
      {flag.line.length > 0 && <div className="card"><h3>In line</h3><ul className="people">{flag.line.map((p) => <li key={p.entryId}><b>{p.name}</b><ActionButton className="btn small line" action={removeFromLine.bind(null, p.userId)} confirm="Tap to remove">Remove</ActionButton></li>)}</ul></div>}
      {cup && games.length > 0 && <><h2>Flag matches</h2><div className="card">{games.map((m) => <MatchEditor key={m.id} m={m} cupId={cup.id} phones={new Map()} reports={said.filter((r) => r.matchId === m.id)} log={log.filter((l) => l.matchId === m.id)} />)}</div></>}
    </Organiser>
  );
}
