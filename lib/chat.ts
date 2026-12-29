import "server-only";
import { and, eq, gt, ilike, lte, or, sql } from "drizzle-orm";
import { getDb } from "./db";
import { chats, cups, matches, rateLimits, streams, type ChatLine } from "./db/schema";
import { getSettings } from "./queries";
import { hasBlockedWord } from "./safety";

const API = process.env.YOUTUBE_API_URL || "https://www.googleapis.com/youtube/v3"; // only changed by the tests
export const chatReady = () => !!process.env.YOUTUBE_API_KEY;
const KEEP = 80; // messages shown

// "on" has messages, "off" means there's no chat to show, and "wait" means YouTube couldn't be asked just now.
export type Chat = { state: "on" | "off" | "wait"; lines: ChatLine[] };

// Google allows 10,000 units a day and each check costs 5, so checks slow down as the day's share runs out.
export const pause = (used: number) => (used < 1000 ? 5 : used < 1600 ? 12 : used < 1950 ? 45 : 900);

// Only streams on GameJab right now are read, so nobody can use this to follow other chats.
async function onAir(id: string) {
  const db = await getDb();
  const like = `%${id.replace(/[\\%_]/g, "\\$&")}%`;
  const [[own], [official]] = await Promise.all([
    db.select({ id: streams.id }).from(streams).where(and(gt(streams.endsAt, new Date()), ilike(streams.url, like))).limit(1),
    db.select({ id: matches.id }).from(matches).innerJoin(cups, eq(cups.id, matches.cupId)).where(and(eq(matches.state, "live"), or(ilike(matches.streamUrl, like), ilike(cups.streamUrl, like)))).limit(1),
  ]);
  return !!(own || official);
}

async function ask(path: string, query: Record<string, string>) {
  const res = await fetch(`${API}/${path}?${new URLSearchParams(query)}`, { headers: { "X-Goog-Api-Key": process.env.YOUTUBE_API_KEY! }, signal: AbortSignal.timeout(6000), cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body?.error?.message ?? `YouTube said ${res.status}`), { reason: String(body?.error?.errors?.[0]?.reason ?? res.status) });
  return body;
}
const spend = async (n: number) => {
  // Counted by Pacific day, which is when Google starts the count again.
  const key = `youtube:${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date())}`;
  const [row] = await (await getDb()).insert(rateLimits).values({ key, count: n, resetAt: new Date(Date.now() + 2 * 86_400_000) })
    .onConflictDoUpdate({ target: rateLimits.key, set: { count: sql`${rateLimits.count} + ${n}` } }).returning({ n: rateLimits.count });
  return row.n;
};

// Everyone watching shares one copy of the chat. Whoever asks after it's due refreshes it for all of them.
export async function readChat(id: string): Promise<Chat> {
  if (!chatReady()) return { state: "off", lines: [] };
  const db = await getDb();
  const [saved] = await db.select().from(chats).where(eq(chats.videoId, id));
  if (saved && saved.nextAt > new Date()) return { state: saved.state as Chat["state"], lines: saved.lines };
  if (!(await onAir(id))) return { state: "off", lines: [] };
  const hold = new Date(Date.now() + 10_000);
  const [mine] = await db.insert(chats).values({ videoId: id, nextAt: hold }).onConflictDoUpdate({ target: chats.videoId, set: { nextAt: hold }, setWhere: lte(chats.nextAt, new Date()) }).returning();
  if (!mine) return { state: (saved?.state as Chat["state"]) ?? "wait", lines: saved?.lines ?? [] }; // someone else is refreshing it

  const store = async (set: Partial<typeof chats.$inferInsert>, seconds: number) => {
    const [row] = await db.update(chats).set({ ...set, nextAt: new Date(Date.now() + seconds * 1000) }).where(eq(chats.videoId, id)).returning();
    return { state: row.state as Chat["state"], lines: row.lines };
  };
  try {
    let chatId = mine.chatId;
    if (!chatId) {
      await spend(1);
      chatId = (await ask("videos", { part: "liveStreamingDetails", id, fields: "items/liveStreamingDetails/activeLiveChatId" })).items?.[0]?.liveStreamingDetails?.activeLiveChatId ?? "";
      if (!chatId) return store({ state: "off" }, 90);
    }
    const used = await spend(1);
    const page = await ask("liveChat/messages", {
      liveChatId: chatId, part: "snippet,authorDetails", maxResults: "200", ...(mine.pageToken && { pageToken: mine.pageToken }),
      fields: "nextPageToken,pollingIntervalMillis,offlineAt,items(id,snippet(type,displayMessage),authorDetails(displayName,isChatOwner,isChatModerator))",
    });
    const words = (await getSettings()).blockedWords;
    type Item = { id: string; snippet?: { type?: string; displayMessage?: string }; authorDetails?: { displayName?: string; isChatOwner?: boolean; isChatModerator?: boolean } };
    const fresh: ChatLine[] = ((page.items ?? []) as Item[])
      .filter((x) => (x.snippet?.type === "textMessageEvent" || x.snippet?.type === "superChatEvent") && x.snippet.displayMessage && !hasBlockedWord(x.snippet.displayMessage, words))
      .map((x) => ({ id: x.id, name: String(x.authorDetails?.displayName ?? "Someone").slice(0, 60), text: x.snippet!.displayMessage!.slice(0, 300), ...(x.authorDetails?.isChatOwner ? { tag: "Streamer" } : x.authorDetails?.isChatModerator ? { tag: "Mod" } : {}) }));
    const known = new Set(mine.lines.map((l) => l.id));
    const lines = [...mine.lines, ...fresh.filter((l) => !known.has(l.id))].slice(-KEEP);
    return store({ state: page.offlineAt ? "off" : "on", chatId, pageToken: page.nextPageToken ?? "", lines }, Math.max(pause(used), Math.min(60, Math.ceil((page.pollingIntervalMillis ?? 0) / 1000))));
  } catch (error) {
    const { reason, message } = error as Error & { reason?: string };
    if (reason === "liveChatEnded" || reason === "liveChatDisabled" || reason === "liveChatNotFound") return store({ state: "off", chatId: "", pageToken: "" }, 120);
    if (reason === "pageTokenInvalid") return store({ pageToken: "" }, 5);
    console.error("YouTube chat:", reason, message);
    return store({ ...(mine.lines.length ? {} : { state: "wait" }) }, /quota|rateLimit/i.test(reason ?? "") ? 600 : 30);
  }
}
