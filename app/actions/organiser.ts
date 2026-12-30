"use server";
import { and, count, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomInt } from "node:crypto";
import { OWN, ownMatch } from "@/lib/own";
import { requireCupStaff, requireOrganiser } from "@/lib/auth";
import { buildBracket, type Result } from "@/lib/cup";
import { getDb, type Tx } from "@/lib/db";
import { cups, entries, matches, settings, videos, styles, users } from "@/lib/db/schema";
import { cupForm, formatForm, done, fail, fields, firstError, localTime, registerForm, scoreForm, settingsForm, streamLink, videoForm, type FormState } from "@/lib/forms";
import { deadline, endOfDay, lastDay } from "@/lib/days";
import { formatDay, formatWhen, fromLocalInput } from "@/lib/format";
import { notify } from "@/lib/notify";
import { buildTable, drawProblem, groupOf, hasTable, matchCount, type Format } from "@/lib/league";
import { cupMatches, leaveTable, lockCup, openKnockout, recordResult, rejoinTable, tellPlayers, type By } from "@/lib/results";
import { readShot } from "@/lib/shot";
import { clearSample, fillSample } from "@/lib/sample";
import { closeReserves, fillPlaces } from "@/lib/places";
import { fillRules, RULE_KEYS } from "@/lib/rules";
import { fullLink, videoProblem } from "@/lib/video-check";

const refresh = () => revalidatePath("/", "layout");

const PAST = "That kick-off time has already passed. Choose a later one.";
const past = (d: Date | null) => d !== null && d.getTime() < Date.now() - 5 * 60_000;

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

async function freeSlug(tx: Tx, name: string) {
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "cup";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await tx.select({ id: cups.id }).from(cups).where(eq(cups.slug, slug))).length) return slug;
  }
}

const tooBig = (f: Format, players: number) => (matchCount(f, players) > 1000 ? `That's ${matchCount(f, players)} matches. Choose fewer players, or play each other once.` : null);

// Keeps a set-up under its name, or replaces the one that already has it.
async function saveStyle(cup: { styleName: string; roundDays: number; rules: string }, format: Format, data: FormData) {
  if (data.get("saveStyle") !== "on" || !cup.styleName) return;
  const set = { format, roundDays: cup.roundDays, rules: cup.rules };
  await (await getDb()).insert(styles).values({ name: cup.styleName, ...set }).onConflictDoUpdate({ target: styles.name, set });
}
export async function deleteStyle(id: number): Promise<FormState> {
  await requireCupStaff();
  const gone = await (await getDb()).delete(styles).where(eq(styles.id, id)).returning({ name: styles.name });
  refresh();
  return gone.length ? done("Style removed. Competitions that used it aren't changed.") : fail("That style is already gone.");
}

export async function createCup(_: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const form = cupForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const format = formatForm.safeParse(fields(data));
  if (!format.success) return firstError(format.error);
  if (past(form.data.startsAt)) return fail(PAST);
  const problem = tooBig(format.data, form.data.capacity) ?? (await videoProblem(form.data.streamUrl));
  if (problem) return fail(problem);
  await saveStyle(form.data, format.data, data);
  const id = await (await getDb()).transaction(async (tx) =>
    (await tx.insert(cups).values({ ...form.data, format: format.data, slug: await freeSlug(tx, form.data.name) }).returning({ id: cups.id }))[0].id);
  refresh();
  redirect(`/organiser/cups/${id}`);
}

export async function updateCup(id: number, _: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const form = cupForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const format = formatForm.safeParse(fields(data));
  if (!format.success) return firstError(format.error);
  const problem = tooBig(format.data, form.data.capacity) ?? (await videoProblem(form.data.streamUrl));
  if (problem) return fail(problem);
  await saveStyle(form.data, format.data, data);
  const result = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, id);
    if (!cup) return fail("That cup no longer exists.");
    const drawn = cup.status === "live" || cup.status === "finished"; // the style is fixed once the draw is made
    const [{ n }] = await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, id), ne(entries.status, "declined")));
    if (form.data.capacity < n) return fail(`There are already ${n} entries, so the cup can't be smaller than that.`);
    const moved = form.data.startsAt?.getTime() !== cup.startsAt?.getTime();
    if (moved && past(form.data.startsAt) && (cup.status === "draft" || cup.status === "open" || cup.status === "closed")) return fail(PAST);
    await tx.update(cups).set({ ...form.data, ...(!drawn && { format: format.data }), ...(drawn && { roundDays: cup.roundDays }), ...(moved && { warnedAt: null }) }).where(eq(cups.id, id));
    await fillPlaces(tx, { ...cup, capacity: form.data.capacity });
    return done("Details saved.");
  });
  refresh();
  return result;
}

export async function setSignups(id: number, open: boolean): Promise<FormState> {
  await requireCupStaff();
  const changed = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, id);
    if (!cup || !(open ? ["draft", "closed"] : ["open"]).includes(cup.status)) return false;
    await tx.update(cups).set({ status: open ? "open" : "closed" }).where(eq(cups.id, id));
    // The first time it opens, tell everyone who asked to hear about new cups.
    if (open && cup.status === "draft" && !cup.sample) await notify(tx, (await tx.select({ id: users.id }).from(users).where(eq(users.cupAlerts, true))).map((u) => u.id), `Sign-ups are open for ${cup.name}. ${cup.capacity} places.`, `/cups/${cup.slug}`);
    return true;
  });
  refresh();
  return changed ? done(open ? "Sign-ups are open." : "Sign-ups are closed.") : fail("This cup has already moved on. Reload the page.");
}

// Takes a finished cup off the site. Its matches, title and rankings stay; phone numbers don't.
export async function hideCup(id: number, hide: boolean): Promise<FormState> {
  await requireOrganiser();
  const ok = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, id);
    if (cup?.status !== "finished") return false;
    await tx.update(cups).set({ hiddenAt: hide ? new Date() : null }).where(eq(cups.id, id));
    if (hide) await tx.update(entries).set({ phone: "" }).where(eq(entries.cupId, id));
    return true;
  });
  refresh();
  if (!ok) return fail("Only a finished cup can be removed this way.");
  if (hide) redirect("/organiser");
  return done("It's back on the site.");
}

export async function setPrizeGiven(id: number, given: boolean): Promise<FormState> {
  await requireCupStaff();
  const ok = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, id);
    if (cup?.status !== "finished" || !cup.prize || !cup.championId || (cup.prizeGivenAt !== null) === given) return false;
    await tx.update(cups).set({ prizeGivenAt: given ? new Date() : null }).where(eq(cups.id, id));
    const [winner] = await tx.select({ userId: entries.userId }).from(entries).where(eq(entries.id, cup.championId));
    if (given) await notify(tx, [winner?.userId], `Your prize for winning ${cup.name} (${cup.prize}) is marked as given. If you haven't got it, tell the organiser.`, `/cups/${cup.slug}`);
    return true;
  });
  refresh();
  return ok ? done(given ? "Marked as given. The winner has been told." : "Marked as not given yet.") : fail("Reload the page and try again.");
}

export async function deleteCup(id: number): Promise<FormState> {
  await requireOrganiser();
  await (await getDb()).transaction(async (tx) => {
    await tx.delete(matches).where(eq(matches.cupId, id));
    await tx.delete(cups).where(eq(cups.id, id));
  });
  refresh();
  redirect("/organiser");
}

export async function addEntry(cupId: number, _: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const form = registerForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const { gameName: name, phone } = form.data;
  const result = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup || cup.status === "live" || cup.status === "finished") return fail("The draw has been made, so players can't be added.");
    const [{ n }] = await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, cupId), ne(entries.status, "declined")));
    if (n >= cup.capacity) return fail("The cup is full.");
    const added = await tx.insert(entries).values({ cupId, name, nameKey: name.toLowerCase(), phone, status: "approved" })
      .onConflictDoNothing().returning({ id: entries.id });
    return added.length ? done(`${name} added.`) : fail("That username is already in this cup.");
  });
  refresh();
  return result;
}

export async function setEntry(cupId: number, entryId: number, status: "approved" | "declined"): Promise<FormState> {
  await requireCupStaff();
  if (status !== "approved" && status !== "declined") return fail("Unknown choice.");
  const result = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup || cup.status === "live" || cup.status === "finished") return fail("The draw has been made, so entries are locked.");
    if (status === "approved") {
      const [{ n }] = await tx.select({ n: count() }).from(entries).where(and(eq(entries.cupId, cupId), eq(entries.status, "approved"), ne(entries.id, entryId)));
      if (n >= cup.capacity) return fail("Every place is taken.");
    }
    const [entry] = await tx.update(entries).set({ status }).where(and(eq(entries.id, entryId), eq(entries.cupId, cupId))).returning({ userId: entries.userId });
    await notify(tx, [entry?.userId], status === "approved" ? `You're in. Your place in ${cup.name} is confirmed.` : `Your entry for ${cup.name} wasn't accepted.`, `/cups/${cup.slug}`);
    if (status === "declined") await fillPlaces(tx, cup);
    return done(status === "approved" ? "Player confirmed." : "Entry declined.");
  });
  refresh();
  return result;
}

export async function makeDraw(cupId: number): Promise<FormState> {
  await requireCupStaff();
  const result = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup || cup.status === "live" || cup.status === "finished") return fail("The draw has already been made.");
    const players = await tx.select({ id: entries.id, userId: entries.userId }).from(entries).where(and(eq(entries.cupId, cupId), eq(entries.status, "approved")));
    const problem = drawProblem(cup.format, players.length);
    if (problem) return fail(problem);
    const due = cup.roundDays ? deadline(cup.roundDays, cup.startsAt ?? new Date()) : null;
    const order = shuffle(players.map((p) => p.id));
    if (hasTable(cup.format)) {
      for (const [i, id] of order.entries()) await tx.update(entries).set({ grp: groupOf(cup.format, i), outAt: null }).where(eq(entries.id, id));
      const slots = new Map<number, number>();
      const rows = buildTable(cup.format, order).map((m) => {
        const slot = slots.get(m.round) ?? 0;
        slots.set(m.round, slot + 1);
        return { ...m, cupId, stage: "table" as const, slot, playAt: m.round === 0 && !cup.roundDays ? cup.startsAt : null, dueAt: due && (m.round ? endOfDay(due, m.round * cup.roundDays - 1) : due) };
      });
      for (let i = 0; i < rows.length; i += 400) await tx.insert(matches).values(rows.slice(i, i + 400));
    } else await tx.insert(matches).values(buildBracket(order).map(({ id: _, ...m }) => ({
      ...m, cupId, playAt: m.round === 0 && !cup.roundDays ? cup.startsAt : null, dueAt: m.homeId !== null && m.awayId !== null && m.state !== "done" ? due : null,
    })));
    await tx.update(cups).set({ status: "live", championId: null }).where(eq(cups.id, cupId));
    await closeReserves(tx, cup);
    await notify(tx, players.map((p) => p.userId), `The draw for ${cup.name} is out. See who you play first${due ? `, and play by the end of ${formatDay(lastDay(due))}` : ""}.`, `/cups/${cup.slug}`);
    return done(hasTable(cup.format) ? "The draw is made and the table is live." : "The draw is made and the bracket is live.");
  });
  refresh();
  return result;
}

export async function undoDraw(cupId: number): Promise<FormState> {
  await requireOrganiser();
  const result = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup || (cup.status !== "live" && cup.status !== "finished")) return fail("There is no draw to undo.");
    await tx.delete(matches).where(eq(matches.cupId, cupId));
    await tx.update(entries).set({ grp: 0, outAt: null }).where(eq(entries.cupId, cupId));
    await tx.update(cups).set({ status: "closed", championId: null }).where(eq(cups.id, cupId));
    return done("The draw and its results were removed.");
  });
  refresh();
  return result;
}

const inTx = async (work: (tx: Tx) => Promise<FormState>) => { const result = await (await getDb()).transaction(work); refresh(); return result; };

export async function startKnockout(cupId: number): Promise<FormState> {
  await requireCupStaff();
  return inTx((tx) => openKnockout(tx, cupId));
}
export async function undoKnockout(cupId: number): Promise<FormState> {
  await requireOrganiser();
  return inTx(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup || !hasTable(cup.format)) return fail("There's no knockout to undo.");
    const gone = await tx.delete(matches).where(and(eq(matches.cupId, cupId), eq(matches.stage, "ko"))).returning({ id: matches.id });
    if (!gone.length) return fail("There's no knockout to undo.");
    await tx.update(cups).set({ status: "live", championId: null }).where(eq(cups.id, cupId));
    return done("The knockout was removed. You can correct the table now.");
  });
}
// A co-organiser who is also playing can't take rivals out or put them back.
export async function setOut(cupId: number, entryId: number, out: boolean): Promise<FormState> {
  const me = await requireCupStaff();
  return inTx(async (tx) => {
    if (me.role !== "organiser" && (await tx.select({ id: entries.id }).from(entries).where(and(eq(entries.cupId, cupId), eq(entries.userId, me.id), eq(entries.status, "approved")))).length) return fail("You're playing in this one, so the organiser has to do that.");
    return out ? leaveTable(tx, cupId, entryId, me.id) : rejoinTable(tx, cupId, entryId, me.id);
  });
}

// The organiser's own deadline for a round, or for one match. It also clears earlier warnings.
export async function setDeadline(cupId: number, at: { stage: "table" | "ko"; round: number } | { match: number }, _: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const day = fromLocalInput(`${data.get("day")}T12:00`);
  if (!day) return fail("Choose a day.");
  const dueAt = endOfDay(day);
  if (dueAt <= new Date()) return fail("That day has passed. Choose a later one.");
  const n = await (await getDb()).transaction(async (tx) => {
    const cup = await lockCup(tx, cupId);
    if (!cup?.roundDays) return -1;
    const changed = await tx.update(matches).set({ dueAt, warnedAt: null, chasedAt: null, extended: false }).where(and(eq(matches.cupId, cupId), "round" in at ? and(eq(matches.stage, at.stage), eq(matches.round, at.round)) : eq(matches.id, at.match), ne(matches.state, "done"), isNotNull(matches.homeId), isNotNull(matches.awayId))).returning();
    for (const m of changed) await tellPlayers(tx, m, (rival) => `You have until the end of ${formatDay(lastDay(dueAt))} to play ${rival}.`);
    return changed.length;
  });
  refresh();
  return n > 0 ? done("Deadline saved, and the players have been told.") : fail(n < 0 ? "This cup uses set kick-off times." : "There's nothing left to play there.");
}

export async function setRoundTime(cupId: number, stage: "table" | "ko", round: number, _: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const time = localTime.safeParse(data.get("playAt") ?? "");
  if (!time.success) return firstError(time.error);
  await (await getDb()).transaction(async (tx) => {
    const changed = await tx.update(matches).set({ playAt: time.data, remindedAt: null }).where(and(eq(matches.cupId, cupId), eq(matches.stage, stage), eq(matches.round, round), ne(matches.state, "done"))).returning();
    if (time.data) for (const m of changed) await tellPlayers(tx, m, (rival) => `Your match against ${rival} kicks off ${formatWhen(time.data!)}.`);
  });
  refresh();
  return done(time.data ? "Kick-off set for the round." : "Kick-off removed.");
}

async function saveResult(cupId: number, matchId: number, result: Result | null, by: By): Promise<FormState> {
  const outcome = await (await getDb()).transaction((tx) => recordResult(tx, cupId, matchId, result, by));
  refresh();
  return outcome;
}

export async function saveScore(cupId: number, matchId: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireCupStaff();
  if (await ownMatch(me, matchId)) return fail(OWN);
  const form = scoreForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const { home, away, homePens, awayPens } = form.data;
  if (home === null || away === null) return fail("Enter both scores.");
  const shot = await readShot(data.get("shot"));
  if (shot === "bad") return fail("That picture didn't work. Try another screenshot.");
  return saveResult(cupId, matchId, { kind: "score", home, away, homePens, awayPens }, { userId: me.id, how: "entered by hand", shot });
}

export async function saveWalkover(cupId: number, matchId: number, winner: "home" | "away"): Promise<FormState> {
  const me = await requireCupStaff();
  if (await ownMatch(me, matchId)) return fail(OWN);
  if (winner !== "home" && winner !== "away") return fail("Unknown choice.");
  return saveResult(cupId, matchId, { kind: "walkover", winner }, { userId: me.id, how: "entered by hand" });
}

export async function clearResult(cupId: number, matchId: number): Promise<FormState> {
  const me = await requireCupStaff();
  if (await ownMatch(me, matchId)) return fail(OWN);
  return saveResult(cupId, matchId, null, { userId: me.id, how: "Result removed" });
}

export async function setLive(cupId: number, matchId: number, live: boolean): Promise<FormState> {
  await requireCupStaff();
  const result = await (await getDb()).transaction(async (tx) => {
    await lockCup(tx, cupId);
    const match = (await cupMatches(tx, cupId)).find((m) => m.id === matchId);
    if (!match || match.homeId === null || match.awayId === null || match.state === "done") return fail("Only an unplayed match with both players can go live.");
    await tx.update(matches).set({ state: live ? "live" : "scheduled" }).where(eq(matches.id, matchId));
    if (live) await tellPlayers(tx, match, (rival) => `Your match against ${rival} is live now.`);
    return done(live ? "The match is live on the site." : "The match is no longer live.");
  });
  refresh();
  return result;
}

export async function saveMatchDetails(cupId: number, matchId: number, _: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  const time = localTime.safeParse(data.get("playAt") ?? "");
  if (!time.success) return firstError(time.error);
  const stream = streamLink.safeParse(data.get("streamUrl") ?? "");
  if (!stream.success) return firstError(stream.error);
  const problem = await videoProblem(stream.data);
  if (problem) return fail(problem);
  await (await getDb()).transaction(async (tx) => {
    const [before] = await tx.select().from(matches).where(and(eq(matches.id, matchId), eq(matches.cupId, cupId))).for("update");
    if (!before) return;
    await tx.update(matches).set({ playAt: time.data, streamUrl: stream.data, ...(time.data?.getTime() === before.playAt?.getTime() ? {} : { remindedAt: null }) }).where(eq(matches.id, matchId));
    if (time.data && before.state !== "done" && time.data.getTime() !== before.playAt?.getTime()) await tellPlayers(tx, before, (rival) => `Your match against ${rival} kicks off ${formatWhen(time.data!)}.`);
  });
  refresh();
  return done("Match details saved.");
}

export async function addVideo(_: FormState, data: FormData): Promise<FormState> {
  await requireCupStaff();
  data.set("url", await fullLink(data.get("url")));
  const form = videoForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  const problem = await videoProblem(form.data.url);
  if (problem) return fail(problem);
  await (await getDb()).insert(videos).values(form.data);
  refresh();
  return done("Added to highlights.");
}

export async function deleteVideo(id: number): Promise<FormState> {
  await requireCupStaff();
  await (await getDb()).delete(videos).where(eq(videos.id, id));
  refresh();
  return done("Removed.");
}

export async function saveSettings(_: FormState, data: FormData): Promise<FormState> {
  await requireOrganiser();
  const form = settingsForm.safeParse(fields(data));
  if (!form.success) return firstError(form.error);
  await (await getDb()).insert(settings).values({ id: 1, ...form.data }).onConflictDoUpdate({ target: settings.id, set: form.data });
  refresh();
  return done("Settings saved.");
}

// The numbers behind the flag, alerts, friendlies and pictures. `reset` puts them all back.
export async function saveRules(_: FormState, data: FormData): Promise<FormState> {
  await requireOrganiser();
  const rules = fillRules(data.get("reset") ? {} : Object.fromEntries(RULE_KEYS.map((k) => [k, Number(data.get(k) ?? NaN)])));
  if (rules.flagFrom === rules.flagTo) return fail("The flag's two times are the same. Choose 00:00 and midnight for all day.");
  const db = await getDb(), resetAt = data.get("reset") ? Date.now() : (await db.select({ rules: settings.rules }).from(settings))[0]?.rules.resetAt; // lets the page show a fresh form after a reset
  const saved = { ...rules, resetAt };
  await db.insert(settings).values({ id: 1, rules: saved }).onConflictDoUpdate({ target: settings.id, set: { rules: saved } });
  refresh();
  return done(data.get("reset") ? "Back to the usual settings." : "Saved. It applies from now on.");
}

// Sample data is for your own computer only, so made-up people never appear on the live site.
export async function setSample(on: boolean): Promise<FormState> {
  await requireOrganiser();
  if (process.env.NODE_ENV === "production") return fail("Sample data only works on your own computer.");
  await (await getDb()).transaction((tx) => (on ? fillSample(tx) : clearSample(tx)));
  refresh();
  return done(on ? "Sample data added." : "Sample data removed.");
}
