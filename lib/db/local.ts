import "server-only";
import { count, eq } from "drizzle-orm";
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Db } from ".";
import { checkPassword, hashPassword } from "../password";
import { cups, posts, users } from "./schema";

const FILE = ".data/organiser-login.txt"; // Git ignores the .data folder
const WORDS = "amber banjo comet delta ember falcon garnet harbor island jungle kettle lemon marble nectar orchid pepper quartz rocket saddle timber velvet walnut yellow zephyr".split(" ");

async function saveOrganiser(db: Db, username: string, password: string) {
  const login = { role: "organiser" as const, bannedUntil: null, passwordHash: await hashPassword(password) };
  await db.insert(users).values({ username, ...login }).onConflictDoUpdate({ target: users.username, set: login });
}

// Runs only with the built-in database on your own computer, never with DATABASE_URL.
export async function setUpLocal(db: Db) {
  const username = process.env.LOCAL_ORGANISER_USERNAME?.trim().toLowerCase();
  const password = process.env.LOCAL_ORGANISER_PASSWORD;
  if (username && password) {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    if (!user || user.role !== "organiser" || user.bannedUntil || !(await checkPassword(password, user.passwordHash))) await saveOrganiser(db, username, password);
  } else await seedOrganiser(db);

  if (process.env.LOCAL_SAMPLE !== "off") {
    const [[a], [b]] = await Promise.all([db.select({ n: count() }).from(cups), db.select({ n: count() }).from(posts)]);
    if (a.n + b.n === 0) {
      const { fillSample } = await import("../sample");
      await db.transaction((tx) => fillSample(tx)).catch((error) => console.error("Sample data not added:", error));
    }
  }
}

// Makes an admin login with a random password and keeps it in a private file.
// To get a new password, delete the file and restart the site.
async function seedOrganiser(db: Db) {
  const username = "wizzpaplay";
  const isNew = !existsSync(FILE);
  if (isNew) {
    const password = `${[1, 2, 3].map(() => WORDS[randomInt(WORDS.length)]).join("-")}-${randomInt(1000, 10_000)}`;
    writeFileSync(FILE, `Username: ${username}\nPassword: ${password}\n`, { mode: 0o600 });
  }
  const text = readFileSync(FILE, "utf8");
  const password = text.match(/^Password: (.+)$/m)?.[1].trim();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (password && (isNew || !user)) await saveOrganiser(db, username, password);
  console.log(`\n  Your admin login for this computer (saved in ${FILE})\n  ${text.trim().replace("\n", "\n  ")}\n  Sign in at http://localhost:3000/login\n`);
}
