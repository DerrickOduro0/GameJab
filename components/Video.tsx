"use client";
import { useEffect, useRef, useState } from "react";
import { embedUrl, youtubeId, youtubeProblem } from "@/lib/video";

const YOUTUBE = "https://www.youtube-nocookie.com";

// Plays a video, listens for the player's own error messages, and explains them.
// `live` streams are tried again every minute, in case the broadcast comes back.
export function Player({ url, title, autoplay = false, live = false }: { url: string; title: string; autoplay?: boolean; live?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const yt = youtubeId(url) !== null;
  const src = embedUrl(url, autoplay);

  useEffect(() => { setProblem(""); }, [url]);
  useEffect(() => {
    // YouTube starts reporting once it has been greeted. The greeting is repeated until it answers.
    let heard = false;
    const greet = () => { if (yt && !heard) frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YOUTUBE); };
    // When TikTok is only busy (TOO_MANY_REQUESTS) it shows its own "Watch now" button, so that is left alone.
    const listen = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      try {
        if (yt && e.origin === YOUTUBE) {
          heard = true;
          const data = JSON.parse(String(e.data));
          if (data.event === "onError") setProblem(youtubeProblem(Number(data.info?.errorCode ?? data.info)));
        } else if (e.origin === "https://www.tiktok.com" && e.data?.type === "onPlayerError" && e.data.value?.errorType !== "TOO_MANY_REQUESTS") setProblem("TikTok couldn't play this video. It may be private or removed.");
      } catch {}
    };
    addEventListener("message", listen);
    const timer = setInterval(greet, 500);
    const stop = setTimeout(() => clearInterval(timer), 20_000);
    return () => { removeEventListener("message", listen); clearInterval(timer); clearTimeout(stop); };
  }, [yt, src, attempt]);
  const again = () => { setProblem(""); setAttempt((n) => n + 1); };
  useEffect(() => {
    if (!problem || !live) return;
    const timer = setTimeout(again, 60_000);
    return () => clearTimeout(timer);
  }, [problem, live, attempt]);

  if (!src) return null;
  if (problem) return (
    <div className="oops" role="status"><h3>{live ? "The stream isn't playing" : "This video isn't playing"}</h3><p>{problem}{live && " We'll keep trying."}</p>
      <div className="acts"><button type="button" className="btn small" onClick={again}>Try again</button><a className="btn small line" href={url} target="_blank" rel="noopener">Open on {yt ? "YouTube" : "TikTok"}</a></div></div>
  );
  return <iframe ref={frame} key={attempt} src={src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />;
}

// Shows a poster first. YouTube or TikTok only loads when someone presses play.
export default function Video({ url, title }: { url: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const yt = youtubeId(url);
  return (
    <article className={yt ? "clip" : "clip tall"}>
      <div className="frame">
        {playing ? <Player url={url} title={title} autoplay /> : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${title}`}>
            {yt && <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />}
            <svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="30" /><path d="M26 20l20 12-20 12z" /></svg>
          </button>
        )}
      </div>
      <h3>{title}</h3>
      <a href={url} target="_blank" rel="noopener">Open on {yt ? "YouTube" : "TikTok"}</a>
    </article>
  );
}
