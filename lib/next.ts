import "server-only";
import { and, count, desc, eq, inArray, ne, or } from "drizzle-orm";
import { deskFor, runsCups, type Me } from "./auth";
import { openReports } from "./community";
import { getDb } from "./db";
import { cups, entries, matches, plans, scoreReports, users } from "./db/schema";
import { lastDay } from "./days";
import { formatDay, formatWhen } from "./format";
import { sameScore, sayScore } from "./results";
import { isOverdue } from "./status";

export type Step = { title: string; text: string; href: string; label: string; urgent?: boolean };

// What this person should do now, most pressing first. Shown at the top of their home page.
export async function nextSteps(me: Me): Promise<Step[]> {
  const db = await getDb();
  const [mine, opened, [person]] = await Promise.all([
    db.select({ entry: entries, cup: cups }).from(entries).innerJoin(cups, eq(cups.id, entries.cupId))
      .where(and(eq(entries.userId, me.id), ne(entries.status, "declined"), inArray(cups.status, ["open", "closed", "live"]))),
    db.select().from(cups).where(and(eq(cups.status, "open"), eq(cups.sample, false))).orderBy(desc(cups.createdAt)),
    db.select({ look: users.look }).from(users).where(eq(users.id, me.id)),
  ]);
  const steps: Step[] = [];
  const ids = mine.map((x) => x.entry.id);

  if (ids.length) {
    const games = await db.select().from(matches).where(and(ne(matches.state, "done"), or(inArray(matches.homeId, ids), inArray(matches.awayId, ids))));
    const ready = games.filter((m) => m.homeId !== null && m.awayId !== null);
    const [names, reports, planned] = ready.length ? await Promise.all([
      db.select({ id: entries.id, name: entries.name }).from(entries).where(inArray(entries.id, ready.flatMap((m) => [m.homeId!, m.awayId!]))),
      db.select({ matchId: scoreReports.matchId, userId: scoreReports.userId, noShow: scoreReports.noShow, home: scoreReports.home, away: scoreReports.away, homePens: scoreReports.homePens, awayPens: scoreReports.awayPens }).from(scoreReports).where(inArray(scoreReports.matchId, ready.map((m) => m.id))),
      db.select().from(plans).where(inArray(plans.matchId, ready.map((m) => m.id))),
    ]) : [[], [], []];
    const name = (id: number) => names.find((n) => n.id === id)!.name;
    for (const m of ready.sort((a, b) => ((a.playAt ?? a.dueAt)?.getTime() ?? 0) - ((b.playAt ?? b.dueAt)?.getTime() ?? 0))) {
      const rival = name(ids.includes(m.homeId!) ? m.awayId! : m.homeId!);
      const said = reports.find((r) => r.matchId === m.id && r.userId === me.id);
      const theirs = reports.find((r) => r.matchId === m.id && r.userId !== me.id);
      const href = `/matches/${m.id}`;
      const plan = planned.find((x) => x.matchId === m.id && x.userId !== me.id);
      const over = m.dueAt !== null && m.dueAt <= new Date();
      const by = m.dueAt && `Play by the end of ${formatDay(lastDay(m.dueAt))}.`;
      const early = m.state !== "live" && m.playAt !== null && m.playAt > new Date();
      if (theirs && !said) steps.push({  urgent: true, title: `Check the score against ${rival}`, text: `${rival} reported ${sayScore(theirs)}. Is that right?`, href, label: "Check it" });
      else if (said && theirs && !sameScore(said, theirs)) steps.push({  title: `You and ${rival} don't agree`, text: "The organiser will decide the result.", href, label: "See the match" });
      else if (said) steps.push({  title: `Waiting for ${rival}`, text: `You reported ${sayScore(said)}. It counts once they agree.`, href, label: "See the match" });
      else if (over) steps.push({ title: `Your match against ${rival} is late`, text: "If you played, report the score. If not, it will be settled soon.", href, label: "See the match" });
      else if (plan?.offerAt && plan.offerAt > new Date()) steps.push({ urgent: true, title: `${rival} suggests a time`, text: `${formatWhen(plan.offerAt)}. Does that work?`, href, label: "Answer" });
      else if (plan?.readyAt) steps.push({ urgent: true, title: `${rival} is ready to play`, text: by || "Find them in eFootball by username.", href, label: "Open the match" });
      else if (early) steps.push({  title: `Your next match: ${rival}`, text: formatWhen(m.playAt!), href, label: "Match page" });
      else if (by) steps.push({ urgent: m.dueAt!.getTime() - Date.now() < 86_400_000, title: `Play ${rival}`, text: by, href, label: "Plan it" });
      else steps.push({  urgent: true, title: `Play ${rival}`, text: "Find them in eFootball by username. Then report the score.", href, label: "Report the score" });
    }
  }
  for (const { entry, cup } of mine) if (cup.status !== "live") steps.push({
    title: entry.status === "approved" ? `You're in ${cup.name}` : `Your entry for ${cup.name} is in`, href: `/cups/${cup.slug}`, label: "See the cup",
    text: entry.status === "pending" ? "The organiser will confirm it soon." : cup.startsAt && !isOverdue(cup) ? `It starts ${formatWhen(cup.startsAt)}.` : "You'll be told when the draw is made.",
  });

  if (runsCups(me)) {
    const [waiting, filled] = await Promise.all([
      db.select({ cupId: entries.cupId, n: count() }).from(entries).innerJoin(cups, and(eq(cups.id, entries.cupId), inArray(cups.status, ["open", "closed"]))).where(eq(entries.status, "pending")).groupBy(entries.cupId),
      db.select({ cup: cups, n: count(entries.id) }).from(cups).leftJoin(entries, and(eq(entries.cupId, cups.id), eq(entries.status, "approved"))).where(and(inArray(cups.status, ["open", "closed"]), eq(cups.sample, false))).groupBy(cups.id),
    ]);
    for (const { cup, n } of filled) {
      const href = `/organiser/cups/${cup.id}`, wait = waiting.find((w) => w.cupId === cup.id)?.n ?? 0;
      if (wait) steps.push({  urgent: true, title: `${wait} ${wait === 1 ? "player is" : "players are"} waiting`, text: `Confirm who's in for ${cup.name}.`, href, label: "Confirm players" });
      else if (isOverdue(cup)) steps.push({  urgent: true, title: `${cup.name} is past its start time`, text: n > 1 ? `${n} players are ready. Make the draw, or choose a new date.` : `${n === 1 ? "Only 1 player is" : "No players are"} confirmed. Choose a new date and share the link.`, href, label: n > 1 ? "Sort it out" : "Choose a date" });
    }
  }
  if (deskFor(me)) {
    const reports = await openReports();
    if (reports) steps.push({  urgent: true, title: `${reports} ${reports === 1 ? "report" : "reports"} to look at`, text: "A player has flagged something.", href: "/organiser/reports", label: "Open reports" });
  }

  if (opened.length) {
    const taken = new Map((await db.select({ cupId: entries.cupId, n: count() }).from(entries).where(and(inArray(entries.cupId, opened.map((c) => c.id)), ne(entries.status, "declined"))).groupBy(entries.cupId)).map((t) => [t.cupId, t.n]));
    for (const cup of opened) {
      const left = cup.capacity - (taken.get(cup.id) ?? 0);
      if (left > 0 && !(runsCups(me) && isOverdue(cup)) && !mine.some((x) => x.cup.id === cup.id)) steps.push({  title: `${cup.name} is open`, text: `${left} of ${cup.capacity} places left.`, href: `/cups/${cup.slug}#enter`, label: "Enter this cup" });
    }
  }
  if (!person?.look) steps.push({  title: "Make your avatar", text: "Pick a face, a kit and your team's crest.", href: "/settings/look", label: "Design it" });
  if (!steps.length) steps.push({  title: "Find someone to play", text: "No cup needs you right now. Post when you're free for a match.", href: "/community/new?topic=match", label: "Find a match" });
  return steps.sort((a, b) => Number(b.urgent ?? false) - Number(a.urgent ?? false)).slice(0, 3);
}
