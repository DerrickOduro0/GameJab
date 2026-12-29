"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { OWN, ownMatch } from "@/lib/own";
import { overLimit, requireCupStaff, requireUser } from "@/lib/auth";
import { resultError, type Result } from "@/lib/cup";
import { getDb } from "@/lib/db";
import { entries, matches, scoreReports, users } from "@/lib/db/schema";
import { done, fail, fields, firstError, scoreForm, type FormState } from "@/lib/forms";
import { notify } from "@/lib/notify";
import { readShot } from "@/lib/shot";
import { lockCup, recordResult, sameScore, sayScore } from "@/lib/results";

const refresh = () => revalidatePath("/", "layout");
export async function reportScore(matchId: number, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!Number.isInteger(matchId)) return fail("That match is gone.");
  const noShow = data.get("noShow") === "on";
  const form = scoreForm.safeParse(noShow ? {} : fields(data));
  if (!form.success) return firstError(form.error);
  const { home, away } = form.data;
  const level = home === away;
  const said = { noShow, home, away, homePens: level && !noShow ? form.data.homePens : null, awayPens: level && !noShow ? form.data.awayPens : null };
  if (!noShow) {
    if (home === null || away === null) return fail("Enter both scores.");
  }
  const shot = await readShot(data.get("shot"));
  if (shot === "bad") return fail("That picture didn't work. Try another screenshot.");
  if (await overLimit(`score:${me.id}`, 20, 60)) return fail("Too many tries. Wait an hour.");

  const result = await (await getDb()).transaction(async (tx) => {
    const [found] = await tx.select({ cupId: matches.cupId }).from(matches).where(eq(matches.id, matchId));
    const cup = found && (await lockCup(tx, found.cupId)); // both players reporting at once take turns
    const [m] = await tx.select().from(matches).where(eq(matches.id, matchId));
    if (!cup || !m || m.homeId === null || m.awayId === null) return fail("That match is gone.");
    const people = await tx.select({ id: entries.id, name: entries.name, userId: entries.userId }).from(entries).where(inArray(entries.id, [m.homeId, m.awayId]));
    const mine = people.find((p) => p.userId === me.id);
    if (!mine) return fail("Only the two players can report this score.");
    if (m.stage !== "ko") Object.assign(said, { homePens: null, awayPens: null });
    else if (!noShow) {
      const problem = resultError({ kind: "score", home: home!, away: away!, homePens: said.homePens, awayPens: said.awayPens });
      if (problem) return fail(problem);
    }
    if (m.state === "done") return fail("The result is already in. Message the organiser if it's wrong.");
    const friendly = m.stage === "friendly";
    if (friendly && noShow) return fail("Friendlies have no no-shows. It just won't count if you don't play.");
    if (!m.dueAt && m.playAt && m.state !== "live" && m.playAt.getTime() > Date.now()) return fail("You can report the score once the match has kicked off.");
    const rival = people.find((p) => p.id !== mine.id)!;

    const [old] = await tx.select({ shot: scoreReports.shot }).from(scoreReports).where(and(eq(scoreReports.matchId, matchId), eq(scoreReports.userId, me.id)));
    const [theirs] = rival.userId ? await tx.select().from(scoreReports).where(and(eq(scoreReports.matchId, matchId), eq(scoreReports.userId, rival.userId))) : [];
    const agreed = theirs !== undefined && sameScore(said, theirs);
    const picture = shot ?? old?.shot ?? null;
    if (!picture && !noShow && !agreed && !friendly) return fail(theirs ? "Add a screenshot of the final score, so the organiser can see who's right." : "Add a screenshot of the final score first.");
    const row = { ...said, shot: picture, createdAt: new Date() };
    await tx.insert(scoreReports).values({ matchId, userId: me.id, ...row }).onConflictDoUpdate({ target: [scoreReports.matchId, scoreReports.userId], set: row });
    const organisers = (await tx.select({ id: users.id }).from(users).where(inArray(users.role, ["organiser", "co_organiser"]))).map((u) => u.id);
    const desk = m.stage === "flag" ? "/organiser/flag" : `/organiser/cups/${m.cupId}?tab=results&match=${m.id}`;

    if (agreed) {
      const saved = await recordResult(tx, m.cupId, matchId, { kind: "score", home: home!, away: away!, homePens: said.homePens, awayPens: said.awayPens }, { userId: me.id, how: "both players agreed" });
      return saved?.ok ? done("You both agree, so the result is saved.") : saved;
    }
    if (friendly && theirs) {
      await notify(tx, [rival.userId], `${mine.name} says your friendly ended ${sayScore(said)}, not ${sayScore(theirs)}. Agree on one score, or it won't count.`, `/matches/${matchId}`);
      return done("Your scores don't match. Agree on one in the match chat, or it won't count.");
    }
    if (theirs || noShow) {
      await notify(tx, organisers, `${mine.name} and ${rival.name} need you to decide their ${cup.name} result.`, desk);
      if (!theirs) await notify(tx, [rival.userId], `${mine.name} says you didn't turn up. If you played, report the score.`, `/matches/${matchId}`);
      return done(theirs ? "Your scores don't match, so the organiser will decide." : "Sent to the organiser to decide.");
    }
    if (!rival.userId) {
      await notify(tx, organisers, `${mine.name} reported ${sayScore(said)} against ${rival.name}. Please check it.`, desk);
      return done("Sent to the organiser to check.");
    }
    await notify(tx, [rival.userId], `${mine.name} reported ${sayScore(said)} (${people.find((p) => p.id === m.homeId)!.name} v ${people.find((p) => p.id === m.awayId)!.name}). Is that right?`, `/matches/${matchId}`);
    return done(`Sent. It counts once ${rival.name} agrees.`);
  });
  refresh();
  return result;
}

// The organiser picks one player's version.
export async function acceptReport(reportId: number): Promise<FormState> {
  const me = await requireCupStaff();
  const result = await (await getDb()).transaction(async (tx) => {
    const [r] = await tx.select({ report: scoreReports, match: matches }).from(scoreReports).innerJoin(matches, eq(matches.id, scoreReports.matchId)).where(eq(scoreReports.id, reportId));
    if (!r) return fail("That report is gone.");
    if (await ownMatch(me, r.match.id)) return fail(OWN);
    const [entry] = await tx.select({ id: entries.id, name: entries.name }).from(entries).where(and(eq(entries.cupId, r.match.cupId), eq(entries.userId, r.report.userId)));
    const outcome: Result = r.report.noShow ? { kind: "walkover", winner: entry?.id === r.match.homeId ? "home" : "away" }
      : { kind: "score", home: r.report.home!, away: r.report.away!, homePens: r.report.homePens, awayPens: r.report.awayPens };
    return recordResult(tx, r.match.cupId, r.match.id, outcome, { userId: me.id, how: `${entry?.name ?? "one player"}'s report picked` });
  });
  refresh();
  return result;
}
