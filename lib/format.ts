// All times are shown in one time zone, so every player reads the same kick-off.
export const TIME_ZONE = process.env.SITE_TIME_ZONE || "Africa/Accra";

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...options });
const dayFmt = fmt({ weekday: "short", day: "numeric", month: "short" });
const timeFmt = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const zoneFmt = fmt({ timeZoneName: "short" });
const partsFmt = fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const formatDay = (d: Date) => dayFmt.format(d);
export const formatTime = (d: Date) => `${timeFmt.format(d)} ${zoneFmt.formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? ""}`.trim();
export const formatWhen = (d: Date) => `${formatDay(d)}, ${formatTime(d)}`;

// For <input type="datetime-local">, in the site's time zone.
export function toLocalInput(d: Date | null): string {
  if (!d) return "";
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function fromLocalInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const guess = new Date(`${value}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  // Shift by the zone's offset. The second pass settles clock changes.
  let result = guess;
  for (let i = 0; i < 2; i++) result = new Date(result.getTime() + guess.getTime() - new Date(`${toLocalInput(result)}:00Z`).getTime());
  return result;
}
