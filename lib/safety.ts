import type { Me } from "./auth";

const DAY = 86_400_000;
export const isNew = (me: Pick<Me, "createdAt">) => Date.now() - me.createdAt.getTime() < 3 * DAY;

const PHONE = /\+\d[\d\s().-]{7,}\d|\b0\d{2}[\s-]?\d{3}[\s-]?\d{3,4}\b|\d{9,}/;
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|xyz|gg|io|co|me|ly|link|site|online|shop|top|club|info|live|app)\b/i;

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function hasBlockedWord(text: string, list: string) {
  const words = list.split(/[\n,]/).map((w) => w.trim()).filter(Boolean);
  return words.length > 0 && new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "iu").test(text);
}

// Why a post or comment can't go up, or null if it's fine.
export function textProblem(text: string, me: Pick<Me, "createdAt" | "role">, blockedWords: string): string | null {
  if (hasBlockedWord(text, blockedWords)) return "That includes a word that isn't allowed here.";
  if (PHONE.test(text)) return "Leave out phone numbers and User IDs. Anyone can read this.";
  if (me.role === "player" && isNew(me) && LINK.test(text)) return "New accounts can't post links in text for the first three days.";
  return null;
}
