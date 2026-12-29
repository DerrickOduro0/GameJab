import { z } from "zod";
import { fromLocalInput } from "./format";
import { lookSchema } from "./look";
import { embedUrl, isTiktokLive, toLiveLink, youtubeId } from "./video";

export type FormState = { ok: boolean; message: string } | null;
export const fail = (message: string): FormState => ({ ok: false, message });
export const done = (message: string): FormState => ({ ok: true, message });
export const firstError = (e: z.ZodError) => fail(e.issues[0].message);
export const fields = (data: FormData) => Object.fromEntries([...data].filter(([k, v]) => typeof v === "string" && !k.startsWith("$")));

const line = (label: string, min: number, max: number) =>
  z.string({ error: `Enter ${label}.` }).trim().min(min, `Enter ${label}.`).max(max, `Keep ${label} under ${max + 1} characters.`);
const long = (label: string, max: number) => z.string().trim().max(max, `Keep ${label} under ${max + 1} characters.`).default("");
const link = (test: (v: string) => boolean, message: string) => z.string().trim().max(300, message).refine((v) => v === "" || test(v), message).default("");
const onHost = (hosts: RegExp) => (v: string) => {
  try { const u = new URL(v); return u.protocol === "https:" && hosts.test(u.hostname); } catch { return false; }
};
export const localTime = z.string().default("").transform((v, ctx) => {
  if (!v) return null;
  const date = fromLocalInput(v);
  if (!date) ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
  return date;
});

export const streamLink = link((v) => youtubeId(v) !== null, "Use a link to one YouTube video or live stream.");

const gameName = z.string({ error: "Enter your in-game username." }).trim().min(2, "Enter your in-game username.").max(24, "Keep your in-game username under 25 characters.")
  .refine((v) => !/^[\d\s-]{8,}$/.test(v), "That looks like a User ID. Use the username other players see, and keep your User ID private.");
const phone = z.string().default("").transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => v === "" || /^\+[1-9]\d{7,14}$/.test(v), "Enter the WhatsApp number with its country code, like +233 24 123 4567, or leave it empty.");

export const registerForm = z.object({ gameName, phone });
export const profileForm = z.object({ gameName: z.union([z.literal(""), gameName]), phone, bio: long("your bio", 200) });

export const lookForm = z.object({
  team: long("your team name", 28),
  club: long("the club's name", 40),
  look: z.string().max(400).transform((v, ctx) => {
    try { const r = lookSchema.safeParse(JSON.parse(v)); if (r.success) return r.data; } catch {}
    ctx.addIssue({ code: "custom", message: "That look couldn't be read. Reload the page and try again." });
    return z.NEVER;
  }),
});

export const cupForm = z.object({
  name: line("a cup name", 3, 60),
  about: long("the description", 280),
  prize: long("the prize", 80),
  rules: long("the rules", 3000),
  capacity: z.coerce.number().refine((n) => [4, 8, 16, 32, 64].includes(n), "Choose a cup size."),
  startsAt: localTime,
  roundDays: z.coerce.number().refine((n) => [0, 1, 2, 3, 5, 7].includes(n), "Choose how long each round lasts.").default(0),
  streamUrl: streamLink,
});

export const videoForm = z.object({
  title: line("a title", 2, 80),
  url: z.string({ error: "Paste a link." }).trim().max(300).refine((v) => embedUrl(v) !== null,
    "Use a YouTube video link, or a full TikTok link with /video/ in it. Short vm.tiktok.com links won't play."),
});

export const liveForm = z.object({
  title: line("a title", 3, 80),
  url: z.string({ error: "Paste your stream's link." }).trim().max(300).transform(toLiveLink).refine((v) => youtubeId(v) !== null || isTiktokLive(v),
    "Use the link to your YouTube live stream, or your TikTok username, like @you."),
});

export const settingsForm = z.object({
  youtubeUrl: link(onHost(/^(www\.)?youtube\.com$/), "Use your full YouTube channel link, starting https://www.youtube.com/"),
  tiktokUrl: link(onHost(/^(www\.)?tiktok\.com$/), "Use your full TikTok profile link, starting https://www.tiktok.com/@"),
  blockedWords: long("the word list", 2000),
  whatsappUrl: link(onHost(/^(chat\.whatsapp\.com|(www\.)?whatsapp\.com|wa\.me)$/), "Use a WhatsApp invite link, starting https://chat.whatsapp.com/"),
});

export const accountForm = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,30}$/, "Use 3 to 30 letters, numbers, dots, dashes or underscores."),
  password: z.string().min(12, "Use at least 12 characters for the password.").max(200, "That password is too long."),
});

const goals = z.string().default("").transform((v, ctx) => {
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 99) ctx.addIssue({ code: "custom", message: "Scores must be whole numbers from 0 to 99." });
  return n;
});
export const scoreForm = z.object({ home: goals, away: goals, homePens: goals, awayPens: goals });

export const TOPICS = { chat: "General", tactics: "Tactics", squad: "Squad help", goals: "Goals and clips", match: "Find a match" } as const;
export type Topic = keyof typeof TOPICS;
export const isTopic = (v: unknown): v is Topic => typeof v === "string" && Object.hasOwn(TOPICS, v);
export const postForm = z.object({
  topic: z.string().refine(isTopic, "Choose a topic."),
  title: line("a title", 4, 120),
  body: long("the post", 5000),
  videoUrl: link((v) => embedUrl(v) !== null, "Use a YouTube video link, or a full TikTok link with /video/ in it."),
});
export const commentBody = z.string().trim().min(1, "Write something first.").max(2000, "Keep comments under 2,001 characters.");
export const REASONS = ["Bullying or hate", "Scam or account selling", "Asking for personal details", "Sexual or violent content", "Spam", "Something else"] as const;
