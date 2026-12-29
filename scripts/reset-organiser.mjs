// Forgot the organiser password? Stop the site, then run: npm run organiser:reset
// It prints a one-time link for setting a new password. Only someone with access to this database can use it.
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { liveUrl } from "../lib/db/live-url.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}
let query, close;
if (process.env.DATABASE_URL) {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: liveUrl(process.env.DATABASE_URL), max: 1 });
  [query, close] = [(text, values) => pool.query(text, values), () => pool.end()];
} else if (existsSync("./.data/postgres")) {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite("./.data/postgres");
  [query, close] = [(text, values) => db.query(text, values), () => db.close()];
} else {
  console.error("No database found. Set DATABASE_URL, or run the site once first.");
  process.exit(1);
}
try {
  const { rows: [user] } = await query("select id, username from users where role = 'organiser' order by id limit 1");
  if (!user) console.log("There is no organiser yet. Open /organiser to create one.");
  else {
    const token = randomBytes(32).toString("base64url");
    await query("delete from reset_links where user_id = $1", [user.id]);
    await query("insert into reset_links (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [createHash("sha256").update(token).digest("hex"), user.id]);
    const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    console.log(`Start the site, then open this within an hour to set a new password for ${user.username}:\n${site}/reset/${token}`);
  }
} finally {
  await close();
}
