import Link from "next/link";
import { endStream } from "@/app/actions/streams";
import { getMe, isStaff } from "@/lib/auth";
import type { Live } from "@/lib/streams";
import { youtubeId } from "@/lib/video";
import Report from "./Report";
import { ActionButton } from "./ui";
import { Player } from "./Video";

// One stream, large, with who it belongs to underneath.
export default async function OnAir({ live }: { live: Live }) {
  const me = await getMe();
  const yt = youtubeId(live.url) !== null;
  const mine = me !== null && me.id === live.ownerId;
  return (
    <article className="onair">
      <div className="frame">{yt ? <Player url={live.url} title={live.title} live /> : <div className="oops"><h3>Live on TikTok</h3><p>TikTok only shows live streams in its own app.</p><a className="btn" href={live.url} target="_blank" rel="noopener">Watch on TikTok</a></div>}</div>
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
