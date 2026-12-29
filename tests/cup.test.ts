import assert from "node:assert/strict";
import { test } from "node:test";
import { applyResult, buildBracket, isBye, roundName, seedOrder, type Result } from "../lib/cup.ts";

const score = (home: number, away: number, homePens: number | null = null, awayPens: number | null = null): Result =>
  ({ kind: "score", home, away, homePens, awayPens });
const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

test("seeding keeps the top two apart until the final", () => {
  assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
});

test("round names", () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => roundName(r, 4)), ["Round of 16", "Quarter-finals", "Semi-finals", "Final"]);
});

test("every size from 2 to 64 can be played to one champion", () => {
  for (let n = 2; n <= 64; n++) {
    let m = buildBracket(ids(n));
    const first = m.filter((x) => x.round === 0);
    assert.deepEqual(first.flatMap((x) => [x.homeId, x.awayId]).filter(Boolean).sort((a, b) => a! - b!), ids(n));
    for (const { id } of m) {
      const now = m.find((x) => x.id === id)!;
      if (!isBye(now)) m = applyResult(m, id, score(2, 1));
    }
    assert.ok(m.at(-1)!.winnerId, `no champion with ${n} players`);
    assert.equal(m.filter((x) => !isBye(x)).length, n - 1);
  }
});

test("changing a winner clears later results on that path only", () => {
  let m = buildBracket(ids(8));
  for (const { id } of m) m = applyResult(m, id, score(1, 0));
  const other = m.find((x) => x.round === 1 && x.slot === 1)!;
  m = applyResult(m, 1, score(0, 3));
  const semi = m.find((x) => x.round === 1 && x.slot === 0)!;
  assert.equal(semi.homeId, 8);
  assert.equal(semi.state, "scheduled");
  assert.equal(m.at(-1)!.homeId, null);
  assert.equal(m.at(-1)!.winnerId, null);
  assert.deepEqual(m.find((x) => x.id === other.id), other);
});

test("correcting a score keeps later results when the winner is the same", () => {
  let m = buildBracket(ids(4));
  for (const { id } of m) m = applyResult(m, id, score(1, 0));
  const champion = m.at(-1)!.winnerId;
  m = applyResult(m, 1, score(5, 4));
  assert.equal(m.at(-1)!.winnerId, champion);
});

test("level scores need penalties with a winner", () => {
  const m = buildBracket(ids(2));
  assert.throws(() => applyResult(m, 1, score(1, 1)), /penalty/);
  assert.throws(() => applyResult(m, 1, score(1, 1, 3, 3)), /winner/);
  assert.equal(applyResult(m, 1, score(1, 1, 3, 4))[0].winnerId, 2);
  assert.equal(applyResult(m, 1, score(2, 1, 0, 5))[0].homePens, null);
});

test("no-shows and removed results", () => {
  let m = buildBracket(ids(4));
  m = applyResult(m, 1, { kind: "walkover", winner: "away" });
  assert.equal(m.at(-1)!.homeId, 4);
  m = applyResult(m, 1, null);
  assert.equal(m.at(-1)!.homeId, null);
  assert.throws(() => applyResult(m, 3, score(1, 0)), /Both players/);
});
