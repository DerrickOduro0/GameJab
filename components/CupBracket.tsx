import { roundName } from "@/lib/cup";
import type { CupView } from "@/lib/queries";
import Bracket from "./Bracket";
import { MatchBox } from "./Match";

export default function CupBracket({ view }: { view: CupView }) {
  const current = view.matches.find((m) => m.state !== "done")?.round ?? view.rounds - 1;
  return <Bracket columns={Array.from({ length: view.rounds }, (_, r) => ({
    name: roundName(r, view.rounds),
    active: r === current,
    boxes: view.matches.filter((m) => m.round === r).map((m) => <MatchBox key={m.id} m={m} />),
  }))} />;
}
