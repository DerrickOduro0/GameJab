import { isBye } from "@/lib/cup";
import { bracketPoster, fixturesPoster, tablePoster } from "@/lib/poster";
import { getCup } from "@/lib/queries";
import { groupColour } from "@/lib/shape";

// Ready-made pictures to share: ?of=bracket, table, ko0 (a round), table0 (a matchday) or group0.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const url = new URL(req.url), of = url.searchParams.get("of") ?? "", host = url.host;
  const view = await getCup((await params).slug);
  if (!view || view.cup.format.kind === "flag" || view.cup.format.kind === "friendly") return new Response("Not found", { status: 404 });
  if (of === "bracket" && view.rounds) return bracketPoster(view, host);
  if (of === "table" && view.tables.length) return tablePoster(view, host);
  const [, kind, digits] = /^(ko|table|group)(\d{1,3})$/.exec(of) ?? [];
  const n = Number(digits);
  const list = view.matches.filter((m) => (kind === "group" ? m.stage === "table" && (m.grp ?? 0) === n : m.stage === kind && m.round === n) && !isBye(m));
  if (!kind || !list.length || list.length > 70) return new Response("Not found", { status: 404 });
  const name = kind === "group" ? view.tables[n].name : kind === "ko" ? list[0].label : `Matchday ${n + 1}`;
  return fixturesPoster(view, name, list, kind === "group" ? groupColour(n) : null, host);
}
