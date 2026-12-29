import assert from "node:assert/strict";
import { test } from "node:test";
import { isBye } from "../lib/cup.ts";
import { buildKnockout, buildTable, drawProblem, explain, KNOCKOUT, matchCount, qualifiers, roundRobin, standings, straight, type Format, type Played } from "../lib/league.ts";

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const f = (x: Partial<Format>): Format => ({ ...KNOCKOUT, ...x });
const g = (homeId: number, awayId: number, homeScore: number | null, awayScore: number | null): Played =>
  ({ homeId, awayId, homeScore, awayScore, state: "done", winnerId: homeScore === null || homeScore === awayScore ? null : homeScore > awayScore! ? homeId : awayId });

test("everyone meets everyone, and nobody plays twice in a round", () => {
  for (let n = 2; n <= 33; n++) for (const legs of [1, 2]) {
    const all = roundRobin(ids(n), legs);
    assert.equal(all.length, ((n * (n - 1)) / 2) * legs);
    assert.equal(new Set(all.map((m) => `${m.homeId}-${m.awayId}`)).size, all.length); // the return match is the other way round
    const pairs = new Set(all.map((m) => [m.homeId, m.awayId].sort((a, b) => a - b).join()));
    assert.equal(pairs.size, (n * (n - 1)) / 2);
    const seen = new Set<string>();
    for (const m of all) for (const p of [m.homeId, m.awayId]) { const k = `${m.round}:${p}`; assert.ok(!seen.has(k)); seen.add(k); }
    for (const p of ids(n)) { const home = all.filter((m) => m.homeId === p).length, away = all.filter((m) => m.awayId === p).length; assert.ok(Math.abs(home - away) <= (legs === 2 ? 0 : 2), `${n} players: ${p} has ${home} home, ${away} away`); }
  }
});

test("Champions League style gives everyone the same number of different opponents", () => {
  for (const [n, games] of [[8, 3], [16, 5], [36, 8], [6, 5]]) {
    const all = buildTable(f({ kind: "swiss", games, through: 4 }), ids(n));
    for (const p of ids(n)) {
      const rivals = all.filter((m) => m.homeId === p || m.awayId === p).map((m) => (m.homeId === p ? m.awayId : m.homeId));
      assert.equal(rivals.length, games); assert.equal(new Set(rivals).size, games);
    }
    assert.equal(all.length + 4 - 1, matchCount(f({ kind: "swiss", games, through: 4 }), n));
  }
});

test("groups are even and only play inside themselves", () => {
  const form = f({ kind: "groups_knockout", groups: 4, through: 2 });
  const all = buildTable(form, ids(18));
  for (const m of all) assert.equal((m.homeId - 1) % 4, (m.awayId - 1) % 4);
  assert.equal(all.length + 7, matchCount(form, 18));
});

test("points, draws, no-shows by both, and custom points", () => {
  const games = [g(1, 2, 2, 1), g(2, 3, 1, 1), g(1, 3, null, null)];
  const t = standings(f({ kind: "league" }), ids(3), games);
  assert.deepEqual(t.map((r) => [r.id, r.points, r.played, r.won, r.drawn, r.lost]), [[1, 3, 2, 1, 0, 1], [3, 1, 2, 0, 1, 1], [2, 1, 2, 0, 1, 1]]);
  assert.equal(standings(f({ kind: "league", win: 2, loss: 1 }), ids(3), games)[0].points, 2);
});

test("level on points: goals, or the match between them", () => {
  // 1 beat 2, but 2 has far better goals. Both on 6.
  const games = [g(1, 2, 1, 0), g(2, 3, 9, 0), g(2, 4, 9, 0), g(1, 3, 1, 0), g(4, 1, 1, 0), g(3, 4, 0, 0)];
  assert.equal(standings(f({ kind: "league", tie: "goals" }), ids(4), games)[0].id, 2);
  assert.equal(standings(f({ kind: "league", tie: "head" }), ids(4), games)[0].id, 1);
  assert.equal(standings(f({ kind: "league" }), ids(4), games, new Set([2])).at(-1)!.id, 2); // taken out
});

test("group winners don't meet someone from their own group first", () => {
  for (const [groups, through] of [[2, 2], [4, 2], [8, 2], [4, 4], [2, 4], [3, 2], [6, 2], [4, 1]]) {
    const n = groups * 5, form = f({ kind: "groups_knockout", groups, through });
    for (let turn = 0; turn < 40; turn++) {
      const games = buildTable(form, ids(n)).map((m) => g(m.homeId, m.awayId, (m.homeId * 7 + turn * 3 + m.awayId) % 5, (m.awayId * 5 + turn * 11) % 4));
      const tables = Array.from({ length: groups }, (_, x) => standings(form, ids(n).filter((i) => (i - 1) % groups === x), games));
      const seeds = qualifiers(form, tables);
      assert.equal(new Set(seeds).size, groups * through);
      for (const t of tables) assert.deepEqual(t.slice(0, through).map((r) => r.id).sort(), seeds.filter((s) => t.some((r) => r.id === s)).sort());
      for (const m of buildKnockout(seeds).filter((x) => x.round === 0 && !isBye(x))) assert.notEqual((m.homeId! - 1) % groups, (m.awayId! - 1) % groups, `${groups} groups, ${through} through`);
    }
  }
});

test("the top players skip the play-off", () => {
  const form = f({ kind: "swiss", games: 4, through: 12 });
  const table = ids(16).map((id) => ({ id, played: 4, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 40 - id }));
  const first = buildKnockout(qualifiers(form, [table])).filter((m) => m.round === 0);
  assert.equal(straight(12), 4); assert.equal(straight(24), 8); assert.equal(straight(8), 0);
  assert.deepEqual(first.filter(isBye).map((m) => m.homeId).sort(), [1, 2, 3, 4]);
  assert.deepEqual(first.filter((m) => !isBye(m)).map((m) => [m.homeId, m.awayId]).sort(), [[5, 12], [6, 11], [7, 10], [8, 9]]);
  assert.match(explain(f({ kind: "swiss", games: 8, through: 24 }), 36), /top 8 go straight through, and 9 to 24/);
});

test("draws that can't work are refused in plain words", () => {
  assert.match(drawProblem(f({ kind: "groups_knockout", groups: 4, through: 2 }), 7)!, /at least 8/);
  assert.match(drawProblem(f({ kind: "groups_knockout", groups: 4, through: 2 }), 8)!, /fewer than 2/);
  assert.equal(drawProblem(f({ kind: "groups_knockout", groups: 4, through: 2 }), 12), null);
  assert.match(drawProblem(f({ kind: "swiss", games: 4, through: 8 }), 15)!, /even/);
  assert.match(drawProblem(f({ kind: "swiss", games: 8, through: 4 }), 8)!, /at most 7/);
  assert.equal(drawProblem(f({ kind: "league" }), 5), null);
});
