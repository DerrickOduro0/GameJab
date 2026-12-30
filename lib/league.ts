// League, group and Champions League style rules. Nothing here touches the database or React, so it is easy to test.
import { buildBracket, type BracketMatch } from "./cup.ts";

export const KINDS = ["knockout", "league", "groups", "groups_knockout", "swiss"] as const;
export type Kind = (typeof KINDS)[number] | "flag" | "friendly"; // the last two aren't styles anyone can choose
export type Format = {
  kind: Kind;
  legs: 1 | 2; // league and groups: play everyone once or twice
  groups: number;
  through: number; // from each group, or from the whole table in Champions League style
  games: number; // Champions League style: matches each player gets
  win: number; draw: number; loss: number;
  tie: "goals" | "head"; // what separates players level on points
  misses: number; // out after this many no-shows, or 0 for never
};
export const KNOCKOUT: Format = { kind: "knockout", legs: 1, groups: 1, through: 0, games: 0, win: 3, draw: 1, loss: 0, tie: "goals", misses: 0 };
export const KIND: Record<Kind, string> = { knockout: "knockout", league: "league", groups: "groups", groups_knockout: "groups and knockout", swiss: "Champions League style", flag: "the flag", friendly: "friendlies" };
export const hasTable = (f: Format) => f.kind !== "knockout" && f.kind !== "flag" && f.kind !== "friendly";
export const hasKnockout = (f: Format) => f.kind === "knockout" || f.kind === "groups_knockout" || f.kind === "swiss";
export const groupName = (g: number) => `Group ${String.fromCharCode(65 + g)}`;

export type Fixture = { round: number; grp: number; homeId: number; awayId: number };

// Everyone in `ids` plays everyone, one match each per round (the circle method).
export function roundRobin(ids: number[], legs: number): Omit<Fixture, "grp">[] {
  const ring: (number | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = ring.length, out: Omit<Fixture, "grp">[] = [];
  for (let round = 0; round < n - 1; round++) {
    for (let i = 0; i < n / 2; i++) {
      const a = ring[i], b = ring[n - 1 - i];
      if (a === null || b === null) continue; // a rest this round
      const flip = i === 0 ? round % 2 === 1 : i % 2 === 1; // shares out home and away
      out.push({ round, homeId: flip ? b : a, awayId: flip ? a : b });
    }
    ring.splice(1, 0, ring.pop()!);
  }
  return legs === 2 ? [...out, ...out.map((f) => ({ round: f.round + n - 1, homeId: f.awayId, awayId: f.homeId }))] : out;
}

// Why these players can't be drawn in this format, or null if they can.
export function drawProblem(f: Format, players: number): string | null {
  if (players < 2) return "Confirm at least two players first.";
  if (f.kind === "groups" || f.kind === "groups_knockout") {
    if (players < f.groups * 2) return `${f.groups} groups need at least ${f.groups * 2} players. Confirm more, or use fewer groups.`;
    const smallest = Math.floor(players / f.groups);
    if (f.kind === "groups_knockout" && f.through >= smallest) return `With ${players} players the smallest group has ${smallest}, so fewer than ${smallest} can go through from each.`;
    if (f.kind === "groups_knockout" && f.groups * f.through < 2) return "At least two players must go through to the knockout.";
  }
  if (f.kind === "swiss") {
    if (players % 2) return "This style needs an even number of players. Confirm or remove one.";
    if (f.games >= players) return `With ${players} players, each can play at most ${players - 1} matches. Choose fewer.`;
    if (f.through > players) return `Only ${players} players are confirmed, so ${f.through} can't go through.`;
  }
  return null;
}

// The table stage's matches for players already in drawn order.
export function buildTable(f: Format, ids: number[]): Fixture[] {
  if (f.kind === "swiss") return roundRobin(ids, 1).filter((x) => x.round < f.games).map((x) => ({ ...x, grp: 0 }));
  const groups = f.kind === "league" ? 1 : f.groups;
  const out: Fixture[] = [];
  for (let g = 0; g < groups; g++) out.push(...roundRobin(ids.filter((_, i) => i % groups === g), f.legs).map((x) => ({ ...x, grp: g })));
  return out.sort((a, b) => a.round - b.round || a.grp - b.grp);
}
export const groupOf = (f: Format, index: number) => (f.kind === "groups" || f.kind === "groups_knockout" ? index % f.groups : 0);

export type Played = { homeId: number | null; awayId: number | null; homeScore: number | null; awayScore: number | null; winnerId: number | null; state: string };
export type Row = { id: number; played: number; won: number; drawn: number; lost: number; scored: number; conceded: number; points: number };

function tally(f: Format, ids: number[], games: Played[]): Map<number, Row> {
  const rows = new Map(ids.map((id) => [id, { id, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0 }]));
  for (const g of games) {
    const h = rows.get(g.homeId ?? 0), a = rows.get(g.awayId ?? 0);
    if (g.state !== "done" || !h || !a) continue;
    h.played++; a.played++;
    h.scored += g.homeScore ?? 0; h.conceded += g.awayScore ?? 0; a.scored += g.awayScore ?? 0; a.conceded += g.homeScore ?? 0;
    if (g.homeScore === null) { h.lost++; a.lost++; } // neither turned up, so both lose and nobody gets points
    else if (g.winnerId === null) { h.drawn++; a.drawn++; h.points += f.draw; a.points += f.draw; }
    else {
      const [w, l] = g.winnerId === h.id ? [h, a] : [a, h];
      w.won++; l.lost++; w.points += f.win; l.points += f.loss;
    }
  }
  return rows;
}
const byGoals = (a: Row, b: Row) => (b.scored - b.conceded) - (a.scored - a.conceded) || b.scored - a.scored || b.won - a.won;

// The table, best first. Anyone taken out (`out`) sinks to the bottom.
export function standings(f: Format, ids: number[], games: Played[], out: ReadonlySet<number> = new Set()): Row[] {
  const rows = [...tally(f, ids, games).values()];
  const order = new Map(ids.map((id, i) => [id, i]));
  const last = (a: Row, b: Row) => byGoals(a, b) || order.get(a.id)! - order.get(b.id)!;
  rows.sort((a, b) => Number(out.has(a.id)) - Number(out.has(b.id)) || b.points - a.points || last(a, b));
  if (f.tie === "goals") return rows;
  // Level on points: compare only the matches they played against each other.
  const done: Row[] = [];
  for (let i = 0; i < rows.length;) {
    let j = i;
    while (j < rows.length && rows[j].points === rows[i].points && out.has(rows[j].id) === out.has(rows[i].id)) j++;
    const level = rows.slice(i, j), mini = tally(f, level.map((r) => r.id), games);
    done.push(...level.sort((a, b) => { const x = mini.get(a.id)!, y = mini.get(b.id)!; return y.points - x.points || byGoals(x, y) || last(a, b); }));
    i = j;
  }
  return done;
}

// The players who go through, best first, ready for a bracket. In groups, winners come before runners-up.
export function qualifiers(f: Format, tables: Row[][], out: ReadonlySet<number> = new Set()): number[] {
  if (f.kind === "swiss") return tables[0].filter((r) => !out.has(r.id)).slice(0, f.through).map((r) => r.id);
  const group = new Map(tables.flatMap((t, g) => t.map((r) => [r.id, g] as const)));
  const seeds: number[] = [], tier: number[] = [];
  for (let place = 0; place < f.through; place++) {
    const here = tables.map((t) => t.filter((r) => !out.has(r.id))[place]).filter((r) => r !== undefined)
      .sort((a, b) => b.points / (b.played || 1) - a.points / (a.played || 1) || byGoals(a, b));
    for (const r of here) { seeds.push(r.id); tier.push(place); }
  }
  // Keep players from the same group apart in the first round, by swapping with someone who finished in the same place.
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, seeds.length)));
  const rival = (i: number) => size - 1 - i;
  const clash = (i: number) => rival(i) < seeds.length && group.get(seeds[i]) === group.get(seeds[rival(i)]);
  for (let i = seeds.length - 1; i >= size / 2; i--) {
    if (!clash(i)) continue;
    for (let j = 0; j < seeds.length; j++) {
      if (j === i || tier[j] !== tier[i]) continue;
      [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
      if (!clash(i) && !clash(j)) break;
      [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
    }
  }
  return seeds;
}
export const buildKnockout = (seeds: number[]): BracketMatch[] => buildBracket(seeds);

// How many skip the first knockout round because the number going through isn't 2, 4, 8, 16 or 32.
export const straight = (through: number) => 2 ** Math.ceil(Math.log2(Math.max(2, through))) - through;

export const matchCount = (f: Format, players: number) => {
  const pairs = (n: number) => (n * (n - 1)) / 2;
  if (f.kind === "knockout") return players - 1;
  if (f.kind === "swiss") return (players * f.games) / 2 + f.through - 1;
  if (f.kind === "league") return pairs(players) * f.legs;
  let n = 0;
  for (let g = 0; g < f.groups; g++) n += pairs(Math.floor(players / f.groups) + (g < players % f.groups ? 1 : 0)) * f.legs;
  return n + (f.kind === "groups_knockout" ? f.groups * f.through - 1 : 0);
};

// One line that says how it works, for players and for the form.
export function explain(f: Format, players: number): string {
  const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const legs = f.legs === 2 ? "home and away" : "once";
  if (f.kind === "knockout") return "One match per round. Lose and you're out.";
  if (f.kind === "flag") return "Beat the holder and the flag is yours.";
  if (f.kind === "friendly") return "Challenge anyone from their profile.";
  if (f.kind === "league") return `Everyone plays everyone ${legs}. Top of the table wins.`;
  if (f.kind === "groups") return `${s(f.groups, "group")}. Everyone in a group plays each other ${legs}. The top of each group wins it.`;
  if (f.kind === "groups_knockout") return `${s(f.groups, "group")}, playing each other ${legs}. The top ${f.through === 1 ? "player" : f.through} from each go through to the knockout.`;
  const skip = straight(f.through), last = f.through;
  return `One table of ${players}, with ${s(f.games, "match", "matches")} each. ${skip ? `The top ${skip} go straight through, and ${skip + 1} to ${last} play off to join them.` : `The top ${last} go through to the knockout.`}`;
}

// How to name where a match was played.
export const matchName = (stage: string, cup: string) => (stage === "flag" ? "Flag match" : stage === "friendly" ? "Friendly" : cup);
