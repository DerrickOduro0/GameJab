import { formatDay, formatTime, formatWhen, fromLocalInput, toLocalInput } from "./format.ts";

const DAY = 86_400_000, HOUR = 3_600_000;
type Kind = { stage: string };
export const readyBy = (m: Kind) => (m.stage === "flag" ? HOUR / 4 : 2 * HOUR); // "ready" must be said this long before the deadline
export const WARN = 4 * HOUR; // the last warning goes out this long before it

// Flag matches are quick, so the line keeps moving. The organiser sets how long they last and which hours they can start in.
type FlagRules = { flagFrom: number; flagTo: number };
export function flagAwake({ flagFrom, flagTo }: FlagRules, now = new Date()) {
  const hour = Number(toLocalInput(now).slice(11, 13));
  return flagFrom < flagTo ? hour >= flagFrom && hour < flagTo : hour >= flagFrom || hour < flagTo; // from 18:00 to 02:00 runs past midnight
}
export const inHours = (hours: number, now = new Date()) => new Date(now.getTime() + hours * HOUR);
export const flagWarn = (hours: number) => Math.min(HOUR, (hours * HOUR) / 3);

// Midnight at the end of the day that is `days` after `from`, in the site's time zone.
export function endOfDay(from: Date, days = 0): Date {
  const date = toLocalInput(new Date(from.getTime() + (days + 1) * DAY)).slice(0, 10);
  return fromLocalInput(`${date}T00:00`)!;
}

// When a round must be played by. The first round counts its opening day. Later ones give full days from now.
export function deadline(days: number, first: Date | null, now = new Date()): Date {
  if (first === null) return endOfDay(now, days);
  const due = endOfDay(first > now ? first : now, days - 1);
  return due.getTime() - now.getTime() < 12 * HOUR ? endOfDay(due) : due; // never a day that's nearly over
}

// The deadline is midnight, so the day to show is the one before it.
export const lastDay = (due: Date) => new Date(due.getTime() - 1000);
// How to say a deadline: "the end of Fri 1 Jan", or "21:30 GMT" when it's a set hour.
export const byWhen = (due: Date, now = new Date()) => {
  const at = toLocalInput(due);
  return at.endsWith("T00:00") ? `the end of ${formatDay(lastDay(due))}` : at.slice(0, 10) === toLocalInput(now).slice(0, 10) ? formatTime(due) : formatWhen(due);
};

// In a league every match is known from the start, so "ready" only counts during the match's own days, not weeks ahead.
export const opensAt = (m: { stage: string; round: number; dueAt: Date | null }, days: number) => (m.dueAt && m.stage === "table" && m.round > 0 ? new Date(m.dueAt.getTime() - days * DAY) : null);

export type Verdict = "ask" | "home" | "away" | "draw" | "extra" | "none";

// What happens to an unplayed match once its day is over.
export function verdict(m: { knockout: boolean; extended: boolean; reports: number; live: boolean; accounts: boolean; homeReady: boolean; awayReady: boolean }): Verdict {
  if (m.reports > 0 || m.live || !m.accounts) return "ask";
  if (m.homeReady !== m.awayReady) return m.homeReady ? "home" : "away";
  if (m.homeReady) return !m.knockout ? "draw" : m.extended ? "ask" : "extra";
  return m.knockout ? "ask" : "none";
}
