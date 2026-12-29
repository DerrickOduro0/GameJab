// Knockout rules. Nothing here touches the database or React, so it is easy to test.
export type BracketMatch = {
  id: number;
  round: number;
  slot: number;
  homeId: number | null;
  awayId: number | null;
  homeScore: number | null;
  awayScore: number | null;
  homePens: number | null;
  awayPens: number | null;
  winnerId: number | null;
  walkover: boolean;
  state: "scheduled" | "live" | "done";
};

export type Result =
  | { kind: "score"; home: number; away: number; homePens: number | null; awayPens: number | null }
  | { kind: "walkover"; winner: "home" | "away" };

export function roundName(round: number, totalRounds: number): string {
  const left = totalRounds - round;
  if (left === 1) return "Final";
  if (left === 2) return "Semi-finals";
  if (left === 3) return "Quarter-finals";
  return `Round of ${2 ** left}`;
}

// Standard seeding: 1 and 2 can only meet in the final.
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, sum - seed]);
  }
  return order;
}

// A first-round match with one player. That player goes straight through.
export const isBye = (m: Pick<BracketMatch, "round" | "homeId" | "awayId">) =>
  m.round === 0 && (m.homeId === null) !== (m.awayId === null);

const blank = { homeScore: null, awayScore: null, homePens: null, awayPens: null, winnerId: null, walkover: false, state: "scheduled" } as const;

// Builds every round for players already in drawn order. Ids are temporary.
export function buildBracket(playerIds: number[]): BracketMatch[] {
  if (playerIds.length < 2) throw new Error("A cup needs at least two players.");
  const size = 2 ** Math.ceil(Math.log2(playerIds.length));
  const places = seedOrder(size).map((seed) => playerIds[seed - 1] ?? null);
  const matches: BracketMatch[] = [];
  for (let round = 0, count = size / 2; count >= 1; round++, count /= 2) {
    for (let slot = 0; slot < count; slot++) {
      matches.push({
        id: matches.length + 1, round, slot,
        homeId: round === 0 ? places[slot * 2] : null,
        awayId: round === 0 ? places[slot * 2 + 1] : null,
        ...blank,
      });
    }
  }
  for (const m of matches.filter(isBye)) {
    Object.assign(m, { winnerId: m.homeId ?? m.awayId, walkover: true, state: "done" });
    advance(matches, m);
  }
  return matches;
}

// Puts a match's winner into the next round. If that changes who plays there,
// the later result no longer counts, so it is cleared, and so on up the bracket.
function advance(matches: BracketMatch[], from: BracketMatch): void {
  const next = matches.find((m) => m.round === from.round + 1 && m.slot === from.slot >> 1);
  if (!next) return;
  const side = from.slot % 2 === 0 ? "homeId" : "awayId";
  if (next[side] === from.winnerId) return;
  next[side] = from.winnerId;
  Object.assign(next, blank);
  advance(matches, next);
}

export function resultError(r: Result): string | null {
  if (r.kind === "walkover") return null;
  if (r.home !== r.away) return null;
  if (r.homePens === null || r.awayPens === null) return "The score is level, so enter the penalty shoot-out too.";
  if (r.homePens === r.awayPens) return "Penalties need a winner.";
  return null;
}

// Returns a new list with the result saved (or removed, when result is null).
export function applyResult(matches: BracketMatch[], matchId: number, result: Result | null): BracketMatch[] {
  const next = matches.map((m) => ({ ...m }));
  const match = next.find((m) => m.id === matchId);
  if (!match) throw new Error("That match does not exist.");
  if (match.homeId === null || match.awayId === null) throw new Error("Both players must be known first.");

  Object.assign(match, blank);
  if (result?.kind === "walkover") {
    Object.assign(match, { walkover: true, state: "done", winnerId: result.winner === "home" ? match.homeId : match.awayId, homeScore: result.winner === "home" ? 3 : 0, awayScore: result.winner === "home" ? 0 : 3 });
  } else if (result) {
    const problem = resultError(result);
    if (problem) throw new Error(problem);
    const level = result.home === result.away;
    const homeWon = level ? result.homePens! > result.awayPens! : result.home > result.away;
    Object.assign(match, {
      homeScore: result.home,
      awayScore: result.away,
      homePens: level ? result.homePens : null,
      awayPens: level ? result.awayPens : null,
      winnerId: homeWon ? match.homeId : match.awayId,
      state: "done",
    });
  }
  advance(next, match);
  return next;
}
