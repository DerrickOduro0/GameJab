import type { CupView, MatchView, Player } from "./queries";

type Column = { round: number; list: MatchView[]; semi?: MatchView };
// A bracket drawn from both sides, with the final in the middle. From 16 players up, each
// semi-final sits between its two quarter-finals, so it needs no column of its own.
export function bracketShape(view: CupView) {
  const ko = view.matches.filter((m) => m.stage === "ko");
  const rounds = Array.from({ length: view.rounds }, (_, r) => ko.filter((m) => m.round === r).sort((a, b) => a.slot - b.slot));
  const final = rounds[view.rounds - 1][0];
  const side = (right: boolean): Column[] => {
    const all = rounds.slice(0, -1).map((list, round) => ({ round, list: list.slice(right ? list.length / 2 : 0, right ? undefined : list.length / 2) }));
    if (all.length < 3) return all;
    const semi = all.pop()!.list[0];
    return [...all.slice(0, -1), { ...all[all.length - 1], semi }];
  };
  const champion: Player | null = final.winnerId === null ? null : final.winnerId === final.homeId ? final.home : final.away;
  return { rounds, final, champion, sides: { left: side(false), right: side(true) } };
}

export const GROUP_COLOURS = ["#ff9640", "#ff5f9e", "#ff6f61", "#3fd0d8", "#6aa5ff", "#7f9bff", "#ffd60a", "#8fdcff"];
export const groupColour = (i: number) => GROUP_COLOURS[i % GROUP_COLOURS.length];
