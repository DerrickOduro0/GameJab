import type { CupView } from "@/lib/queries";
import Bracket from "./Bracket";
import { MatchBox } from "./Match";
import { Crest } from "./Crest";
import { Trophy } from "./Bits";

export default function CupBracket({ view }: { view: CupView }) {
  const ko = view.matches.filter((m) => m.stage === "ko");
  const current = ko.find((m) => m.state !== "done")?.round ?? view.rounds - 1;
  const won = ko.find((m) => m.round === view.rounds - 1 && m.winnerId !== null);
  const champion = won ? (won.winnerId === won.homeId ? won.home : won.away) : null;
  return <Bracket prize={<div className={champion ? "slot gold" : "slot"}><div><Trophy size={62} tone={champion ? "gold" : "silver"} />{champion ? <p><Crest name={champion.name} look={champion.look} size={22} /><b>{champion.name}</b><small>Champion</small></p> : <p><small>Who will lift it?</small></p>}</div></div>} columns={Array.from({ length: view.rounds }, (_, r) => ({
    name: ko.find((m) => m.round === r)!.label,
    active: r === current,
    gold: ko.filter((m) => m.round === r).map((m) => !!won && m.winnerId === won.winnerId), // the champion's road to the trophy
    boxes: ko.filter((m) => m.round === r).map((m) => <MatchBox key={m.id} m={m} />),
  }))} />;
}
