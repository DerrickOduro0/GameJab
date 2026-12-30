import "server-only";
import { and, asc, count, eq, inArray, isNull, lte, ne } from "drizzle-orm";
import { getDb, type Tx } from "./db";
import { cups, entries, reserves, type Cup } from "./db/schema";
import { notify } from "./notify";

// The reserve list: people waiting for a place in a full cup, first come first served.
const taken = async (tx: Pick<Tx, "select">, cupId: number) => (await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, cupId), ne(entries.status, "declined"))))[0].n;

// Gives free places to whoever is next. The cup's row must be locked, so two people can't take the same one.
export async function fillPlaces(tx: Tx, cup: Cup) {
  if ((cup.status !== "open" && cup.status !== "closed") || cup.hiddenAt) return;
  let room = cup.capacity - (await taken(tx, cup.id));
  while (room > 0) {
    const [next] = await tx.select().from(reserves).where(eq(reserves.cupId, cup.id)).orderBy(asc(reserves.id)).limit(1);
    if (!next) return;
    await tx.delete(reserves).where(eq(reserves.id, next.id));
    const added = await tx.insert(entries).values({ cupId: cup.id, userId: next.userId, name: next.name, nameKey: next.name.toLowerCase(), phone: next.phone }).onConflictDoNothing().returning({ id: entries.id });
    if (!added.length) continue; // that name got in another way
    room--;
    await notify(tx, [next.userId], `A place opened in ${cup.name}, and it's yours. The organiser will confirm it soon.`, `/cups/${cup.slug}`);
  }
}

// Picks up places that opened some other way, such as a deleted account.
export async function tendPlaces() {
  const db = await getDb();
  const waiting = await db.selectDistinct({ id: reserves.cupId }).from(reserves);
  if (!waiting.length) return;
  await db.transaction(async (tx) => { for (const c of await tx.select().from(cups).where(inArray(cups.id, waiting.map((w) => w.id))).orderBy(asc(cups.id)).for("update")) await fillPlaces(tx, c); });
}

// The draw is made, so nobody else can get in.
export async function closeReserves(tx: Tx, cup: Cup) {
  const gone = await tx.delete(reserves).where(eq(reserves.cupId, cup.id)).returning({ userId: reserves.userId });
  await notify(tx, gone.map((g) => g.userId), `${cup.name} has started, and no place opened for you this time.`, "/cups");
}

export const listReserves = async (cupId: number) => (await getDb()).select({ id: reserves.id, userId: reserves.userId, name: reserves.name, phone: reserves.phone }).from(reserves).where(eq(reserves.cupId, cupId)).orderBy(asc(reserves.id));
export async function myReserve(cupId: number, userId: number) {
  const db = await getDb();
  const [mine] = await db.select({ id: reserves.id }).from(reserves).where(and(eq(reserves.cupId, cupId), eq(reserves.userId, userId)));
  return mine ? (await db.select({ n: count() }).from(reserves).where(and(eq(reserves.cupId, cupId), lte(reserves.id, mine.id))))[0].n : null;
}
export const showing = isNull(cups.hiddenAt);
