// Creates or updates the tables in the database named by DATABASE_URL.
import { randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { PatientPool } from "../lib/db/patient-pool.mjs";
import { liveUrl } from "../lib/db/live-url.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add it to .env.local or your host's settings.");
  process.exit(1);
}

// On the live site, Supabase itself calls the reminders page every five minutes. If that can't be set up, the site
// still checks whenever someone visits, so this never stops a deploy.
async function scheduleReminders() {
  const host = process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host || !/^[a-z0-9.-]+$/i.test(host) || !/supabase/.test(process.env.DATABASE_URL)) return;
  try {
    await pool.query("create extension if not exists pg_cron");
    await pool.query("create extension if not exists pg_net");
    await pool.query("insert into server_keys (name, public_key, private_key) values ('cron', '', $1) on conflict (name) do nothing", [randomBytes(32).toString("hex")]);
    await pool.query("select cron.schedule('gamejab-reminders', '*/5 * * * *', $1)", [
      `select net.http_get(url := 'https://${host}/api/reminders', headers := jsonb_build_object('Authorization', 'Bearer ' || (select private_key from public.server_keys where name = 'cron')), timeout_milliseconds := 55000)`,
    ]);
    // Old run records aren't needed.
    await pool.query("delete from cron.job_run_details where end_time < now() - interval '3 days'").catch(() => {});
    console.log("Reminders are scheduled every five minutes.");
  } catch (error) { console.warn("Reminders couldn't be scheduled:", error.message); }
}

const pool = new PatientPool({ connectionString: liveUrl(process.env.DATABASE_URL), max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("Database is up to date.");
  await scheduleReminders();
} finally {
  await pool.end();
}
