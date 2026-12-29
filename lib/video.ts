export const youtubeId = (url: string) =>
  url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/|embed\/))([\w-]{11})(?![\w-])/)?.[1];

export const tiktokId = (url: string) =>
  url.match(/^https?:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/video\/(\d+)/)?.[1];

export const isTiktokProfile = (url: string) => /^https:\/\/(www\.)?tiktok\.com\/@/.test(url);

export function embedUrl(url: string) {
  const yt = youtubeId(url);
  if (yt) return `https://www.youtube.com/embed/${yt}`;
  const tk = tiktokId(url);
  return tk ? `https://www.tiktok.com/player/v1/${tk}` : null;
}
