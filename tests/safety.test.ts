import assert from "node:assert/strict";
import { test } from "node:test";
import { hasBlockedWord, textProblem } from "../lib/safety.ts";

const fresh = { createdAt: new Date(), role: "player" as const };
const settled = { createdAt: new Date(Date.now() - 10 * 86_400_000), role: "player" as const };

test("ordinary football talk is allowed", () => {
  for (const t of ["4-2-3-1 beats 4-3-3 for me", "Won 3-2, 5-4 on pens", "Kick-off 2027-01-09 18:00", "Got 1,250,000 GP and 300 coins", "Epic 104 rated.Great card", "50 50 100 200 300"])
    assert.equal(textProblem(t, fresh, ""), null, t);
});
test("phone numbers and long IDs are refused", () => {
  for (const t of ["call +233 24 123 4567", "0241234567", "024 123 4567", "my id 123456789"]) assert.match(textProblem(t, settled, "") ?? "", /phone/, t);
});
test("new accounts can't post links, older ones can", () => {
  for (const t of ["free coins at coins-gift.xyz", "https://evil.example"]) {
    assert.match(textProblem(t, fresh, "") ?? "", /links/, t);
    assert.equal(textProblem(t, settled, ""), null, t);
  }
});
test("blocked words match whole words only", () => {
  assert.equal(hasBlockedWord("What a CLASSIC", "class, foo"), false);
  assert.equal(hasBlockedWord("you Foo!", "class, foo"), true);
  assert.equal(hasBlockedWord("anything", ""), false);
});
