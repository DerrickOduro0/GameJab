import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Back from "@/components/Back";
import { getMe, runsCups } from "@/lib/auth";
import { Avatar } from "@/components/Avatar";
import { LiveRefresh, Share } from "@/components/Live";
import LiveChat from "@/components/LiveChat";
import { chatReady } from "@/lib/chat";
import MatchPlan from "@/components/MatchPlan";
import ScorePanel from "@/components/ScorePanel";
import Picture from "@/components/Picture";
import HeadToHead from "@/components/HeadToHead";
import { usersOf } from "@/lib/record";
import Room from "@/components/Room";
import { Player } from "@/components/Video";
import { name, whenText } from "@/components/Match";
import { listLive } from "@/lib/streams";
import { youtubeId } from "@/lib/video";
import { getMatch, type MatchView } from "@/lib/queries";

type Props = { params: Promise<{ id: string }> };
const load = async ({ params }: Props) => {
  const id = Number((await params).id);
  const found = Number.isInteger(id) && id > 0 && id < 2_147_483_648 ? await getMatch(id) : null;
  return found && found.match.home && found.match.away ? found : null;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  return found ? { title: `${name(found.match, "home")} v ${name(found.match, "away")}`, description: found.match.stage === "friendly" ? "A friendly on GameJab." : `${found.match.label} of ${found.view.cup.name}.` } : { title: "Match not found" };
}

// The result in a sentence.
function outcome(m: MatchView) {
  const winner = m.winnerId === null ? null : name(m, m.winnerId === m.homeId ? "home" : "away");
  const how = m.walkover ? " by no-show" : m.homePens !== null ? `, ${m.homePens}–${m.awayPens} on penalties` : "";
  if (m.stage === "flag") return winner ? `${winner} ${m.winnerId === m.homeId ? "keeps" : "takes"} the flag${how}.` : m.homeScore === null ? "Not played." : `A draw, so ${name(m, "home")} keeps the flag.`;
  if (m.stage === "friendly" && m.homeScore === null) return "Not played.";
  if (!winner) return m.homeScore === null ? "Not played, so both players lose." : "Draw.";
  return `${winner} ${m.stage === "ko" ? "went through" : "won"}${how}.`;
}

const Side = ({ m, side }: { m: MatchView; side: "home" | "away" }) => {
  const p = m[side]!;
  return <span className={m.winnerId === p.id ? "won" : undefined}><Avatar name={p.name} look={p.look} size={56} />{p.username ? <Link href={`/players/${p.username}`}>{p.name}</Link> : p.name}</span>;
};

export default async function Page(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { match: m, view } = found, friendly = m.stage === "friendly";
  const own = m.state === "done" ? undefined : (await listLive()).find((x) => x.matchId === m.id && x.streamId !== null); // a player streaming it
  const stream = m.streamUrl || (m.state === "live" ? view.cup.streamUrl : "") || (own && youtubeId(own.url) ? own.url : "");
  const [me, who] = await Promise.all([getMe(), usersOf([m.homeId!, m.awayId!])]), one = who.get(m.homeId!), two = who.get(m.awayId!);
  const wonIt = me !== null && m.winnerId !== null && who.get(m.winnerId) === me.id;
  const chat = stream && (m.state === "live" || own) ? youtubeId(stream) : null;
  return (
    <>
      {m.state !== "done" && <LiveRefresh seconds={m.state === "live" ? 15 : 60} />}
      <section className="cuphead plain"><div className="in slim">
        <div className="ends"><Back href={m.stage === "flag" ? "/flag" : friendly ? "/friendlies" : view.cup.hiddenAt ? "/cups" : `/cups/${view.cup.slug}`}>{m.stage === "flag" ? "The flag" : view.cup.name}</Back><small>{m.label}</small></div>
        <h1 className="tie"><Side m={m} side="home" /><b>{m.homeScore !== null ? `${m.homeScore}–${m.awayScore}` : "v"}</b><Side m={m} side="away" /></h1>
        <p className="center">{m.state === "live" ? <b className="status live">Live</b> : m.state === "done" ? outcome(m) : whenText(m)}</p>
        {stream && <div className="frame"><Player url={stream} title="Match stream" live={m.state !== "done"} /></div>}
        {chat && <LiveChat id={chat} ready={chatReady()} />}
        <div className="acts">{!friendly && runsCups(me) && <Link className="btn small" href={m.stage === "flag" ? "/organiser/flag" : `/organiser/cups/${view.cup.id}?tab=results&match=${m.id}#m${m.id}`}>{m.state === "done" ? "Change the result" : "Enter the result"}</Link>}{stream && <a className="btn small line" href={stream} target="_blank" rel="noopener">Open on YouTube</a>}{own && !youtubeId(own.url) && <a className="btn small" href={own.url} target="_blank" rel="noopener">Watch {own.by} live on TikTok</a>}{m.state === "done" && m.homeScore !== null && <Picture src={`/matches/${m.id}/card`} title={`${name(m, "home")} v ${name(m, "away")} result`} label={wonIt ? "Share your win" : "Get picture"} />}<Share title={`${name(m, "home")} v ${name(m, "away")}`} className="btn small line" /></div>
      </div></section>
      <section className="band"><div className="in slim"><MatchPlan m={m} days={view.cup.roundDays} /><ScorePanel m={m} />{one && two && <HeadToHead a={one} b={two} names={[name(m, "home"), name(m, "away")]} now={m.id} />}<h2 className="gap">Match chat</h2><Room inline title="Match chat" room={`match-${m.id}`} path={`/matches/${m.id}`} empty="No messages yet. Agree a time or say good luck." /></div></section>
    </>
  );
}
