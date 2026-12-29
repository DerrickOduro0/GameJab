import type { CupView } from "@/lib/queries";
import { MatchRow } from "./Match";

export const spotlight = ({ matches }: CupView) =>
  matches.find((m) => m.state === "live")
  ?? matches.filter((m) => m.state === "scheduled" && m.home && m.away).sort((a, b) => (a.playAt?.getTime() ?? Infinity) - (b.playAt?.getTime() ?? Infinity))[0]
  ?? null;

export function ComingUp({ view, limit = 4 }: { view: CupView; limit?: number }) {
  const ready = view.matches.filter((x) => x.state !== "done" && x.home && x.away);
  const done = view.matches.filter((x) => x.homeScore !== null).reverse();
  const list = ready.length ? ready : done;
  if (!list.length) return null;
  return <div className="card"><h3>{ready.length ? "Coming up" : "Latest results"}</h3><ul className="rows">{list.slice(0, limit).map((x) => <MatchRow key={x.id} m={x} rounds={view.rounds} />)}</ul></div>;
}
