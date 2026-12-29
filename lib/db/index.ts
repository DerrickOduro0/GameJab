import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { mkdirSync, statSync } from "node:fs";
import { attachDatabasePool } from "@vercel/functions";
import { PatientPool } from "./patient-pool.mjs";
import * as schema from "./schema";
import { liveUrl } from "./url";

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const store = globalThis as typeof globalThis & { gamejabDb?: Promise<Db>; gamejabReady?: Promise<Db>; gamejabStamp?: number };

const isLocal = () => !process.env.DATABASE_URL;

async function connect(): Promise<Db> {
  if (!isLocal()) {
    const pool = new PatientPool({ connectionString: liveUrl(process.env.DATABASE_URL!), max: 3, idleTimeoutMillis: 5000 });
    attachDatabasePool(pool); // closes idle connections before Vercel pauses the server, so they don't pile up at the database
    return drizzle(pool, { schema });
  }
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set. Add your Postgres connection string.");
  // Development without a server: a real Postgres engine that saves to the .data folder.
  const [{ PGlite }, lite] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  mkdirSync(".data", { recursive: true });
  return lite.drizzle(new PGlite("./.data/postgres"), { schema }) as unknown as Db;
}

async function prepareLocal(db: Db): Promise<Db> {
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(db as never, { migrationsFolder: "./drizzle" });
  await (await import("./local")).setUpLocal(db);
  return db;
}

export function getDb(): Promise<Db> {
  const db = (store.gamejabDb ??= connect().catch((error) => {
    store.gamejabDb = undefined; // allow a retry on the next request
    throw error;
  }));
  if (!isLocal()) return db;
  // On your own computer, new tables are added as soon as the code changes, with no restart.
  const stamp = statSync("./drizzle/meta/_journal.json").mtimeMs;
  if (!store.gamejabReady || store.gamejabStamp !== stamp) {
    store.gamejabStamp = stamp;
    store.gamejabReady = db.then(prepareLocal).catch((error) => {
      store.gamejabReady = undefined;
      throw error;
    });
  }
  return store.gamejabReady;
}
