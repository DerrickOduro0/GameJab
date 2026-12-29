import "server-only";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { hashPassword } from "./password";
import { applyResult, buildBracket } from "./cup";
import type { Tx } from "./db";
import { comments, cups, entries, matches, posts, reports, users, votes } from "./db/schema";

// Made-up people and cups for trying the site on your own computer. Never used on the live site.
const NAMES = ["KwesiFC", "NanaStrikes", "El_Toro", "Abena10", "JayPress", "Malik_CF", "TikiKojo", "SaintLeo", "Yaw_Volley", "DribbleQ", "Efo_Keeper", "Zidan99", "CounterK", "Ama_Goals", "NorthEnd7", "BoxToBoxB"];
const BIO = "Sample player";
const RULES = "One match per round. The winner goes through.\nIf it's level at full time, penalties decide it.\nBoth players report the score on the match page, with a screenshot.\nIf you miss your match time, your opponent goes through.";
const HOUR = 3_600_000;

// author, topic, hours ago, upvotes, title, text, comments as [author, hours ago, text, replies]
type Talk = [number, number, string, [number, number, string][]?];
const POSTS: [number, string, number, number, string, string, Talk[]][] = [
  [0, "tactics", 3, 12, "Is 4-2-2-2 still the best shape?", "Two deep midfielders stop the counter, but my wide players get lost.\nWhat are you all running?", [
    [13, 2.5, "I went 4-1-2-3. A Deep-Lying Forward drops in and drags the centre-back out.", [[0, 2, "Trying that tonight."], [6, 1.5, "Make sure the winger on that side runs in behind."]]],
    [8, 2, "Keep it, but use an Anchor Man and a Box-to-Box as the two. They cover for each other."]]],
  [4, "squad", 7, 9, "Rate my front three before the cup", "Fox in the Box up top with two Prolific Wingers. Is one Roaming Flank better on the right?", [
    [10, 6, "Roaming Flank only works if your full-back overlaps. Otherwise you're too narrow."], [2, 5, "I'd keep the wingers and practise near-post finishes."]]],
  [13, "match", 1.5, 5, "Anyone up for friendlies tonight?", "I'm on after 8 pm GMT. Division 2. Best of three.", [[7, 1, "Count me in. I'll find you by username."]]],
  [9, "goals", 20, 14, "Last-minute winner from a short corner", "Played it short, one-two on the edge, finesse into the far corner. Took me forty tries in training.", [[5, 18, "Short corners are so underused."], [14, 12, "Do you switch the taker first?", [[9, 11, "Yes, my best passer takes it."]]]]],
  [6, "chat", 30, 7, "What time suits everyone for cup matches?", "Weekday evenings are hard for me. Would Saturday afternoons work for most people?", [[1, 28, "Saturday works."], [11, 26, "Sunday evening is better for me, but Saturday is fine."]]],
  [15, "chat", 5, 0, "Selling a stacked account, cheap", "Message me if you want it.", []],
];

async function addCup(tx: Tx, slug: string, name: string, about: string, status: "open" | "live" | "finished", capacity: number, people: number[], ids: number[], start: number, scores: number[][]) {
  const [cup] = await tx.insert(cups).values({ slug, name, about, status, capacity, sample: true, rules: RULES, startsAt: new Date(start), createdAt: new Date(start - 72 * HOUR) }).returning();
  const rows = await tx.insert(entries).values(people.map((p) => ({ cupId: cup.id, userId: ids[p], name: NAMES[p], nameKey: NAMES[p].toLowerCase(), status: "approved" as const }))).returning({ id: entries.id });
  if (status === "open") return;
  let bracket = buildBracket(rows.map((r) => r.id));
  scores.forEach(([home, away, homePens = null, awayPens = null], i) => { bracket = applyResult(bracket, bracket[i].id, { kind: "score", home: home!, away: away!, homePens, awayPens }); });
  if (status === "live") bracket[scores.length].state = "live";
  await tx.insert(matches).values(bracket.map(({ id: _, ...m }) => ({ ...m, cupId: cup.id, playAt: new Date(start + m.round * 73 * HOUR) })));
  if (status === "finished") await tx.update(cups).set({ championId: bracket.at(-1)!.winnerId }).where(eq(cups.id, cup.id));
}

export async function fillSample(tx: Tx) {
  await clearSample(tx);
  const now = Math.ceil(Date.now() / HOUR) * HOUR;
  const ago = (hours: number) => new Date(Date.now() - hours * HOUR);
  const passwordHash = await hashPassword(randomBytes(32).toString("hex")); // nobody can sign in as them
  await tx.insert(users).values(NAMES.map((n, i) => ({ username: n.toLowerCase(), gameName: n, bio: BIO, passwordHash, createdAt: ago(24 * (40 - i)) }))).onConflictDoNothing();
  const found = new Map((await tx.select({ id: users.id, username: users.username }).from(users).where(and(eq(users.bio, BIO), inArray(users.username, NAMES.map((n) => n.toLowerCase()))))).map((u) => [u.username, u.id]));
  const ids = NAMES.map((n) => found.get(n.toLowerCase()));
  if (ids.some((id) => id === undefined)) throw new Error("A real account already uses one of the sample names.");
  const id = ids as number[];

  const all = NAMES.map((_, i) => i);
  await addCup(tx, "sample-winter-cup", "Sample Winter Cup", "A finished cup, so the player table has a champion.", "finished", 8, all.slice(0, 8), id, now - 500 * HOUR, [[2, 1], [0, 1], [3, 2], [1, 1, 5, 4], [2, 0], [1, 2], [3, 1]]);
  await addCup(tx, "sample-cup", "Sample Cup", "Sixteen made-up players, so you can see how a cup looks while it's running.", "live", 16, all, id, now - 72 * HOUR, [[3, 1], [2, 0], [1, 1, 4, 3], [0, 2], [2, 1], [4, 2], [1, 0], [2, 3], [2, 2, 5, 4]]);
  await addCup(tx, "sample-weekend-cup", "Sample Weekend Cup", "Open for entries. Make a second account and try joining.", "open", 8, [2, 5, 9, 12, 14], id, now + 96 * HOUR, []);

  const talk = async (postId: number, parentId: number | null, [who, hours, body, replies = []]: Talk) => {
    const [c] = await tx.insert(comments).values({ postId, parentId, authorId: id[who], body, createdAt: ago(hours) }).returning({ id: comments.id });
    for (const r of replies) await talk(postId, c.id, r);
  };
  for (const [who, topic, hours, likes, title, body, thread] of POSTS) {
    const [post] = await tx.insert(posts).values({ authorId: id[who], topic, title, body, score: likes, createdAt: ago(hours) }).returning({ id: posts.id });
    if (likes) await tx.insert(votes).values(id.filter((u) => u !== id[who]).slice(0, likes).map((userId) => ({ userId, postId: post.id })));
    for (const c of thread) await talk(post.id, null, c);
    if (title.startsWith("Selling")) await tx.insert(reports).values({ postId: post.id, reporterId: id[3], reason: "Scam or account selling", createdAt: ago(4) });
  }
}

export async function clearSample(tx: Tx) {
  const old = tx.select({ id: cups.id }).from(cups).where(eq(cups.sample, true));
  await tx.delete(matches).where(inArray(matches.cupId, old));
  await tx.delete(cups).where(eq(cups.sample, true));
  const people = (await tx.select({ id: users.id }).from(users).where(and(eq(users.bio, BIO), eq(users.role, "player"), inArray(users.username, NAMES.map((n) => n.toLowerCase()))))).map((u) => u.id);
  if (!people.length) return;
  await tx.delete(posts).where(inArray(posts.authorId, people));
  await tx.delete(comments).where(inArray(comments.authorId, people));
  await tx.delete(users).where(or(...people.map((p) => eq(users.id, p))));
  await tx.update(posts).set({ score: sql`(select count(*)::int from votes v where v.post_id = ${posts.id})` });
}
