import Link from "next/link";
import CupCard from "@/components/CupCard";
import { FlagArt } from "@/components/Flag";
import Highlights from "@/components/Highlights";
import { LiveRefresh } from "@/components/Live";
import { MatchRow } from "@/components/Match";
import OnAir from "@/components/OnAir";
import PostCard from "@/components/PostCard";
import Stadium from "@/components/Stadium";
import { TopPlayers } from "@/components/Table";
import Todo from "@/components/Todo";
import { FlagBoard, Scoreboard, spotlight } from "@/components/Watch";
import { getMe } from "@/lib/auth";
import { listPosts } from "@/lib/community";
import { defended, getBout, getHolder, heldFor } from "@/lib/flag";
import { explain } from "@/lib/league";
import { nextSteps } from "@/lib/next";
import { getFeaturedCup, getLeaderboard, getScores, listCups, listVideos } from "@/lib/queries";
import { listLive } from "@/lib/streams";

const HOW = [
  ["Join", "Make a free account and add your in-game username.", "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7z"],
  ["Enter", "Take a place in a cup or league while sign-ups are open. The draw picks your opponents.", "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z"],
  ["Play", "Find each other in eFootball by username and play your match.", "M4 5h16v14H4zM10 9v6l5-3z"],
  ["Report", "You both enter the score. When it matches, it counts.", "M9 16.200l-4-4L3.600 13.600 9 19 20.400 7.600 19 6.200z"],
];

const Head = ({ title, href, all }: { title: string; href: string; all: string }) => <div className="ends"><h2>{title}</h2><Link href={href}>{all}</Link></div>;
const ORDER = { live: 0, open: 1, closed: 2, finished: 3, draft: 4 };

// Each thing appears once: the flag (or the main cup) at the top, then competitions, matches, talk and videos.
export default async function Home() {
  const [me, holder, bout, view, scores, cups, videos, board, talk, live] = await Promise.all([
    getMe(), getHolder(), getBout(), getFeaturedCup(), getScores(), listCups(), listVideos(3), getLeaderboard(), listPosts({ limit: 3 }), listLive(),
  ]);
  const steps = (me ? await nextSteps(me) : []).filter((s) => s.urgent || s.href !== `/matches/${bout?.match.id}`); // the panel already has the flag match
  const mine = holder !== null && me?.username === holder.username;
  const playing = me && bout && [bout.holder, bout.challenger].some((p) => p.username === me.username);
  const top = !holder && view ? spotlight(view)?.id : null; // the match already in the panel at the top
  const list = cups.filter((c) => holder || c.cup.id !== view?.cup.id).sort((a, b) => ORDER[a.cup.status] - ORDER[b.cup.status]);
  const shown = (list.some((c) => c.cup.status !== "finished") ? list.filter((c) => c.cup.status !== "finished") : list).slice(0, 3);
  const games = scores.filter((s) => s.match.id !== top);
  const next = games.filter((s) => s.match.state !== "done").slice(0, 3), past = games.filter((s) => s.match.state === "done").slice(0, 6 - next.length);
  return (
    <>
      <LiveRefresh seconds={view?.cup.status === "live" || bout ? 15 : 60} />
      <Todo steps={steps} />
      {live[0] && <section className="band"><div className="in"><OnAir live={live[0]} />{live.length > 1 && <p><Link href="/watch">{live.length - 1} more live now</Link></p>}</div></section>}
      <section className="hero">
        <Stadium />
        <div className="in">
          {holder ? <div>
            <h1><FlagArt size={48} />{mine ? "You hold the flag" : `${holder.name} holds the flag`}</h1>
            <p>Held for {heldFor(holder.since)}, with {defended(holder.defences)}. {mine ? "Keep winning to keep it." : "Beat them and it's yours."}</p>
            <div className="acts">{playing ? <Link className="btn" href={`/matches/${bout!.match.id}`}>Open your flag match</Link> : <Link className="btn" href="/flag">{mine ? "See who's in line" : "Challenge for the flag"}</Link>}{!me && <Link className="btn ghost" href="/signup">Join the community</Link>}</div>
          </div> : <div>
            <h1>{view?.cup.name ?? "eFootball Mobile cups"}</h1>
            <p>{view ? view.cup.about || explain(view.cup.format, view.cup.status === "open" ? view.cup.capacity : Math.max(2, view.players.length)) : "Cups and leagues for eFootball Mobile, played by the community."}</p>
            <div className="acts">
              {view && <Link className="btn" href={`/cups/${view.cup.slug}${view.cup.status === "open" ? "#enter" : ""}`}>{view.cup.status === "open" ? "Enter" : view.cup.status === "finished" ? "See how it went" : "Follow it"}</Link>}
              {!me && <Link className={view ? "btn ghost" : "btn"} href="/signup">Join the community</Link>}
              {view?.cup.sample && <span className="tag">Sample data</span>}
            </div>
          </div>}
          {holder ? <FlagBoard holder={holder} bout={bout} mine={!!playing} /> : view && <Scoreboard view={view} />}
        </div>
      </section>
      {!me && <section className="band"><div className="in"><h2>How it works</h2><ol className="steps">{HOW.map(([t, d, icon]) => <li key={t}><svg viewBox="0 0 24 24" aria-hidden><path d={icon} fillRule="evenodd" /></svg><div><h3>{t}</h3><p>{d}</p></div></li>)}</ol></div></section>}

      {shown.length > 0 && <section className="band"><div className="in"><Head title={holder ? "Cups and leagues" : "More cups and leagues"} href="/cups" all="See all" />
        <ul className="cups">{shown.map((c) => <CupCard key={c.cup.id} {...c} href={`/cups/${c.cup.slug}`} />)}</ul></div></section>}
      {(next.length + past.length > 0 || board.table.length > 0) && <section className="band"><div className={board.table.length && next.length + past.length ? "in hub" : "in"}>
        {next.length + past.length > 0 && <div>
          {next.length > 0 && <><h2>Next matches</h2><ul className="rows">{next.map((s) => <MatchRow key={s.match.id} m={s.match} cup={s.cup} />)}</ul></>}
          {past.length > 0 && <><h2 className={next.length ? "gap" : undefined}>Latest results</h2><ul className="rows">{past.map((s) => <MatchRow key={s.match.id} m={s.match} cup={s.cup} />)}</ul></>}
        </div>}
        {board.table.length > 0 && <aside><div><Head title="Top players" href="/leaderboard" all="Rankings" /><TopPlayers rows={board.table} /></div></aside>}
      </div></section>}
      <section className="band"><div className="in lane">
        <Head title="From the community" href="/community/posts" all="All posts" />
        {talk.posts.length ? talk.posts.map((p) => <PostCard key={p.id} post={p} />) : <div className="card"><h3>Start the conversation</h3><p>Share a tactic, ask for squad help or find someone to play.</p><Link className="btn" href="/community/new">Write the first post</Link></div>}
      </div></section>
      {videos.length > 0 && <section className="band"><div className="in"><Head title="Highlights" href="/watch#highlights" all="All highlights" /><Highlights videos={videos} /></div></section>}
    </>
  );
}
