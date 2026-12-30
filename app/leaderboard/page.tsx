import type { Metadata } from "next";
import Halves, { CUPS } from "@/components/Halves";
import Table, { Podium } from "@/components/Table";
import Link from "next/link";
import { getLeaderboard } from "@/lib/queries";

export const metadata: Metadata = { title: "Rankings", description: "All-time results across every GameJab cup." };

export default async function Page() {
  const { table, sample } = await getLeaderboard();
  return (
    <section className="band page"><div className="in">
      <h1>Rankings</h1>
      <Halves links={CUPS} on="/leaderboard" />
      <p className="lead">All cups together. Titles count first, then wins, then goal difference.</p>
      {sample && <p className="tag">Sample data</p>}
      {table.length >= 3 && <Podium rows={table} />}
      {table.length ? <div className="card flat"><Table rows={table} /></div> : <p className="empty">The table starts with the first result.</p>}
      <p><Link href="/invite">Who brought the most friends?</Link></p>
    </div></section>
  );
}
