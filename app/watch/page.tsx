import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Highlights from "@/components/Highlights";
import { LiveRefresh } from "@/components/Live";
import OnAir, { Play } from "@/components/OnAir";
import { getMe } from "@/lib/auth";
import { formatWhen } from "@/lib/format";
import { getSettings, listVideos } from "@/lib/queries";
import { listLive, listUpcoming, type Live } from "@/lib/streams";
import { youtubeId } from "@/lib/video";

export const metadata: Metadata = { title: "Watch", description: "Live eFootball Mobile streams, upcoming matches and highlights." };

// YouTube streams play on this page. TikTok ones go straight to TikTok, which won't play lives anywhere else.
const Open = ({ x, yt, children }: { x: Live; yt: string | null; children: ReactNode }) => yt ? <Link href={`/watch?s=${x.key}`}>{children}</Link> : <a href={x.url} target="_blank" rel="noopener">{children}</a>;

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const [me, { s }, live, next, videos, links] = await Promise.all([getMe(), searchParams, listLive(), listUpcoming(), listVideos(), getSettings()]);
  const main = live.find((x) => x.key === s) ?? live.find((x) => me && x.ownerId === me.id) ?? live[0];
  const rest = live.filter((x) => x !== main);
  return (
    <>
      <LiveRefresh seconds={30} />
      <section className="band page"><div className="in">
        <div className="ends"><h1>Watch</h1><Link className="btn" href="/watch/live">Go live</Link></div>
        {main ? <OnAir key={main.key} live={main} chat /> : <div className="nolive"><h2>Nobody is live right now</h2><p>Streaming a match on YouTube or TikTok? Add your link and it shows here for everyone.</p><div className="acts">{links.youtubeUrl && <a className="btn small line" href={links.youtubeUrl} target="_blank" rel="noopener">GameJab on YouTube</a>}{links.tiktokUrl && <a className="btn small line" href={links.tiktokUrl} target="_blank" rel="noopener">GameJab on TikTok</a>}</div></div>}
        {rest.length > 0 && <div><h2>Also live</h2><ul className="alsolive">{rest.map((x) => {
          const yt = youtubeId(x.url);
          return <li key={x.key}><Open x={x} yt={yt}><span className="still">{yt && <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" width={320} height={180} />}{!yt && <span className="tt"><Play /></span>}<b className="live">Live</b></span><span><b>{x.title}</b><small>{x.by}{yt ? "" : ", opens TikTok"}</small></span></Open></li>;
        })}</ul></div>}
        {next.length > 0 && <div><h2>Coming up on stream</h2><ul className="rows">{next.map((m) => <li key={m.id}><Link className="row" href={`/matches/${m.id}`}><span className="team">{m.home}</span><b>v</b><span className="team">{m.away}</span><small>{m.cup}, {m.playAt ? formatWhen(m.playAt) : "time to be set"}</small></Link></li>)}</ul></div>}
        <div id="highlights"><div className="ends"><h2>Highlights</h2>{links.tiktokUrl && <a href={links.tiktokUrl} target="_blank" rel="noopener">More on TikTok</a>}</div>
          {videos.length ? <Highlights videos={videos} /> : <p className="empty">Highlights go up here after the first matches.</p>}</div>
      </div></section>
    </>
  );
}
