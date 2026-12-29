// Creates or updates the tables in the database named by DATABASE_URL.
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
const pool = new PatientPool({ connectionString: liveUrl(process.env.DATABASE_URL), max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("Database is up to date.");
} finally {
  await pool.end();
}
