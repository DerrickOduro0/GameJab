import "server-only";
import { tiktokId, youtubeId } from "./video";

// Asks YouTube or TikTok whether a link can be shown here, so a bad one is caught when it's added.
// If they can't be reached, the link is allowed and the player deals with any problem.
export async function videoProblem(url: string): Promise<string | null> {
  const yt = youtubeId(url);
  if (!yt && !tiktokId(url)) return null;
  const ask = yt ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}` : `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;
  try {
    const { status } = await fetch(ask, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (yt && (status === 401 || status === 403)) return "YouTube says this video is private, or its owner doesn't allow it on other sites. In YouTube Studio, make it public or unlisted and turn on “Allow embedding”.";
    if (status === 400 || status === 404) return `${yt ? "YouTube" : "TikTok"} can't find that video. Check the link.`;
  } catch {}
  return null;
}
