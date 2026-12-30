// The numbers the organiser can change on the Site settings page. Each has a short list to pick from, so none can be set to something that breaks.
const hours = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`, days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
export const clock = (h: number) => (h === 24 ? "midnight" : `${String(h).padStart(2, "0")}:00`);
const buzz = (n: number) => (n < 0 ? "Never, only in the bell" : n === 0 ? "For every message" : n === 60 ? "At most once an hour" : `At most once every ${n} minutes`);
const every = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

type Rule = { group: string; label: string; hint?: string; start: number; options: number[]; say: (n: number) => string };
export const RULES = {
  flagHours: { group: "The flag", label: "Time to play a flag match", hint: "If the time runs out and only one player said they're ready, that player wins.", start: 3, options: [1, 2, 3, 4, 6, 12, 24], say: hours },
  flagWait: { group: "The flag", label: "Wait after losing before trying again", hint: "Only for the player who beat them.", start: 5, options: [0, 1, 2, 3, 5, 8, 12, 24, 48], say: (n) => (n ? hours(n) : "No wait") },
  flagFrom: { group: "The flag", label: "Flag matches start from", start: 8, options: every(0, 23), say: clock },
  flagTo: { group: "The flag", label: "No new flag match after", hint: "People can join the line at any time. Choose 00:00 and midnight for all day and night.", start: 21, options: every(1, 24), say: clock },
  lobbyBuzz: { group: "Phone alerts", label: "Community chat", hint: "Replies and @names always come through at once. The bell always counts every message.", start: 10, options: [0, 5, 10, 30, 60, -1], say: buzz },
  cupBuzz: { group: "Phone alerts", label: "Cup and match chats", start: 0, options: [0, 5, 10, 30, 60, -1], say: buzz },
  playDays: { group: "Friendlies", label: "Time to play after accepting", start: 3, options: [1, 2, 3, 5, 7], say: days },
  answerDays: { group: "Friendlies", label: "Time to answer a challenge", start: 2, options: [1, 2, 3, 7], say: days },
  freeMinutes: { group: "Friendlies", label: "“I'm free to play” lasts", start: 60, options: [30, 60, 120, 180], say: (n) => (n < 60 ? `${n} minutes` : hours(n / 60)) },
  pictures: { group: "Pictures and voice notes", label: "Pictures each person can send a day", hint: "Your team has no limit.", start: 20, options: [0, 5, 10, 20, 50], say: (n) => (n ? String(n) : "None") },
  voices: { group: "Pictures and voice notes", label: "Voice notes each person can send a day", hint: "Your team has no limit.", start: 20, options: [0, 5, 10, 20, 50], say: (n) => (n ? String(n) : "None") },
  chatDays: { group: "Pictures and voice notes", label: "Chat pictures and voice notes are kept for", hint: "Pictures in posts always stay.", start: 30, options: [7, 14, 30, 60], say: days },
} satisfies Record<string, Rule>;
export type RuleKey = keyof typeof RULES;
export type Rules = Record<RuleKey, number>;
export const RULE_KEYS = Object.keys(RULES) as RuleKey[];

// Anything missing or no longer offered goes back to its usual value.
export const fillRules = (saved: Partial<Rules> | null | undefined) => Object.fromEntries(RULE_KEYS.map((k) => [k, (RULES[k].options as number[]).includes(saved?.[k] as number) ? saved![k] : RULES[k].start])) as Rules;
