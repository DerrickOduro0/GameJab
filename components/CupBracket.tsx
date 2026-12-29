import type { CupView } from "@/lib/queries";
import Bracket from "./Bracket";
import { MatchBox } from "./Match";

export default function CupBracket({ view }: { view: CupView }) {
  const ko = view.matches.filter((m) => m.stage === "ko");
  const current = ko.find((m) => m.state !== "done")?.round ?? view.rounds - 1;
  return <Bracket columns={Array.from({ length: view.rounds }, (_, r) => ({
    name: ko.find((m) => m.round === r)!.label,
    active: r === current,
    boxes: ko.filter((m) => m.round === r).map((m) => <MatchBox key={m.id} m={m} />),
  }))} />;
}
