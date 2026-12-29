import "server-only";
import { isTiktokShort, tiktokId, youtubeId } from "./video";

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

// Finds the link in whatever was pasted (apps add words around it), and opens TikTok's short links to get the full one.
// Only TikTok's own addresses are ever asked. If that fails, the short link comes back as it was.
export async function fullLink(pasted: FormDataEntryValue | null): Promise<string> {
  const text = String(pasted ?? "").trim().slice(0, 1000), link = /https?:\/\/[^\s"'<>]+/i.exec(text)?.[0].replace(/^http:/i, "https:") ?? (/^(?:vm|vt|www|m)\.tiktok\.com\/\S+$/i.test(text) ? `https://${text}` : text);
  if (!isTiktokShort(link)) return link;
  let at = link;
  for (let hops = 0; hops < 5; hops++) {
    const found = /tiktok\.com\/(@[\w.]+)(\/video\/\d+)?/.exec(at);
    if (found) return `https://www.tiktok.com/${found[1]}${found[2] ?? "/live"}`;
    try {
      const next = (await fetch(at, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(4000), headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36" } })).headers.get("location");
      const url = next && new URL(next, at);
      if (!url || url.protocol !== "https:" || !/(^|\.)tiktok\.com$/.test(url.hostname) || url.port) break;
      at = url.href;
    } catch { break; }
  }
  return link.split("?")[0];
}
