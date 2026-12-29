import assert from "node:assert/strict";
import { test } from "node:test";
import { deadline, endOfDay, lastDay, verdict } from "../lib/days.ts";

const at = (s: string) => new Date(s + "Z"), iso = (d: Date) => d.toISOString().slice(0, 16);

test("a day ends at midnight, Ghana time", () => {
  assert.equal(iso(endOfDay(at("2026-12-29T16:00"))), "2026-12-30T00:00");
  assert.equal(iso(endOfDay(at("2026-12-31T23:59"), 2)), "2027-01-03T00:00");
  assert.equal(iso(endOfDay(at("2026-12-30T00:00"))), "2026-12-31T00:00");
  assert.equal(iso(lastDay(at("2026-12-30T00:00"))), "2026-12-29T23:59");
});

test("round deadlines", () => {
  const now = at("2026-12-29T16:00");
  assert.equal(iso(deadline(1, at("2027-01-05T18:00"), now)), "2027-01-06T00:00"); // starts later: that whole day
  assert.equal(iso(deadline(3, at("2027-01-05T18:00"), now)), "2027-01-08T00:00");
  assert.equal(iso(deadline(1, at("2026-12-29T08:00"), at("2026-12-29T09:00"))), "2026-12-30T00:00");
  assert.equal(iso(deadline(1, at("2026-12-29T08:00"), at("2026-12-29T22:00"))), "2026-12-31T00:00"); // drawn late, so never only two hours
  assert.equal(iso(deadline(1, null, at("2026-12-29T22:00"))), "2026-12-31T00:00"); // later rounds get the whole next day
});

test("what happens when nobody played", () => {
  const m = { knockout: true, extended: false, reports: 0, live: false, accounts: true, homeReady: false, awayReady: false };
  assert.equal(verdict({ ...m, homeReady: true }), "home");
  assert.equal(verdict({ ...m, awayReady: true }), "away");
  assert.equal(verdict({ ...m, homeReady: true, awayReady: true }), "extra");
  assert.equal(verdict({ ...m, homeReady: true, awayReady: true, extended: true }), "ask");
  assert.equal(verdict(m), "ask");
  assert.equal(verdict({ ...m, knockout: false }), "none");
  assert.equal(verdict({ ...m, knockout: false, homeReady: true, awayReady: true }), "draw");
  assert.equal(verdict({ ...m, homeReady: true, reports: 1 }), "ask");
  assert.equal(verdict({ ...m, homeReady: true, accounts: false }), "ask");
  assert.equal(verdict({ ...m, homeReady: true, live: true }), "ask");
});
