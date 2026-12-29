export const youtubeId = (url: string) =>
  url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/|embed\/))([\w-]{11})(?![\w-])/)?.[1] ?? null;

export const tiktokId = (url: string) =>
  url.match(/^https?:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/video\/(\d+)/)?.[1] ?? null;

// The short links TikTok's own Share button gives out.
export const isTiktokShort = (url: string) => /^https:\/\/(?:(?:vm|vt)\.tiktok\.com\/[\w-]+|(?:www\.)?tiktok\.com\/t\/[\w-]+|m\.tiktok\.com\/[\w/-]+)\/?(?:\?.*)?$/.test(url);

// TikTok lives can be linked to, but TikTok doesn't let other sites show them.
export const isTiktokLive = (url: string) => isTiktokShort(url) || /^https?:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/live\/?(?:\?.*)?$/.test(url);

// Phones share short TikTok links, so a username (or a profile link) is enough to find someone's live.
export function toLiveLink(text: string): string {
  const name = text.trim().match(/^@([\w.]{2,24})$/)?.[1] ?? text.trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@([\w.]{2,24})\/?(?:live\/?)?(?:\?.*)?$/)?.[1];
  return name ? `https://www.tiktok.com/@${name}/live` : text.trim();
}

export function embedUrl(url: string, autoplay = false): string | null {
  const yt = youtubeId(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1&enablejsapi=1${autoplay ? "&autoplay=1" : ""}`;
  const tk = tiktokId(url);
  return tk ? `https://www.tiktok.com/player/v1/${tk}${autoplay ? "?autoplay=1" : ""}` : null;
}

// What YouTube's player error numbers mean, in plain words.
export function youtubeProblem(code: number): string {
  if (code === 100) return "This video is private or has been removed.";
  if (code === 101 || code === 150) return "This video is unavailable here. The stream may have ended, or it may be private, removed or not allowed on other sites.";
  if (code === 2) return "This YouTube link isn't right.";
  return "YouTube couldn't play this video.";
}
