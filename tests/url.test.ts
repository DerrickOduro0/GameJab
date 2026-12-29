import assert from "node:assert/strict";
import test from "node:test";
import { liveUrl } from "../lib/db/url.ts";

const base = "postgresql://postgres.abc:pw5432@aws-1-eu-west-1.pooler.supabase.com";
test("Supabase links always use the shared connection port", () => {
  const good = `${base}:6543/postgres?sslmode=no-verify`;
  assert.equal(liveUrl(`${base}:5432/postgres`), good);
  assert.equal(liveUrl(`${base}:5432/postgres?sslmode=no-verify`), good);
  assert.equal(liveUrl(good), good);
  assert.equal(liveUrl("postgres://u:p@localhost:5432/db"), "postgres://u:p@localhost:5432/db");
});
