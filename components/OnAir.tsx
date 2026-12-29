import Link from "next/link";
import { endStream } from "@/app/actions/streams";
import { getMe, isStaff } from "@/lib/auth";
import type { Live } from "@/lib/streams";
import { youtubeId } from "@/lib/video";
import { chatReady } from "@/lib/chat";
import LiveChat from "./LiveChat";
import Report from "./Report";
import { ActionButton } from "./ui";
import { Player } from "./Video";

export const Play = () => <svg viewBox="0 0 60 60" aria-hidden><circle cx="30" cy="30" r="30" /><path d="M24 18l19 12-19 12z" /></svg>;

// One stream, large, with who it belongs to underneath.
export default async function OnAir({ live, chat = false }: { live: Live; chat?: boolean }) {
  const me = await getMe();
  const yt = youtubeId(live.url);
  const mine = me !== null && me.id === live.ownerId;
  return (
    <article className={yt && chat ? "onair with-chat" : "onair"}>
      <div className="frame">{yt ? <Player url={live.url} title={live.title} live /> : <a className="tt" href={live.url} target="_blank" rel="noopener"><Play /><b>Watch live on TikTok</b><span>{live.url.match(/@[\w.]+/)?.[0]}</span></a>}</div>
      {yt && chat && <LiveChat key={yt} id={yt} ready={chatReady()} />}
      <div className="caption">
        <div><h2><b className="live">Live</b> {live.title}</h2><p>{live.username ? <>Streamed by <Link href={`/players/${live.username}`}>{live.username}</Link></> : live.by}</p></div>
        <div className="acts">
          {live.matchId && <Link className="btn small line" href={`/matches/${live.matchId}`}>Match page</Link>}
          {yt && <a className="btn small line" href={live.url} target="_blank" rel="noopener">Open on YouTube</a>}
          {live.streamId && (mine || isStaff(me)) && <ActionButton action={endStream.bind(null, live.streamId)} confirm="Tap to end it here" className="btn small line">{mine ? "End my stream" : "Take down"}</ActionButton>}
        </div>
      </div>
      {live.ownerId && me && !mine && <Report kind="user" id={live.ownerId} />}
    </article>
  );
}
