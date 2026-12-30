import { resultPoster } from "@/lib/poster";
import { getMatch } from "@/lib/queries";
import { shotId } from "@/lib/shot-access";

// A picture of the result, to post on a status or a story.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = shotId((await params).id), found = id ? await getMatch(id) : null;
  if (!found || found.match.state !== "done" || found.match.homeScore === null || !found.match.home || !found.match.away) return new Response("Not found", { status: 404 });
  return resultPoster(found.view, found.match, new URL(req.url).host);
}
