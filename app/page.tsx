import Link from "next/link";
import ForYou from "@/components/ForYou";
import CupCard from "@/components/CupCard";
import Highlights from "@/components/Highlights";
import { LiveRefresh } from "@/components/Live";
import PostCard from "@/components/PostCard";
import OnAir from "@/components/OnAir";
import Stadium from "@/components/Stadium";
import Strip from "@/components/Strip";
import { TopPlayers } from "@/components/Table";
import { ComingUp, Scoreboard } from "@/components/Watch";
import { getMe } from "@/lib/auth";
import { explain } from "@/lib/league";
import { nextSteps } from "@/lib/next";
import { listLive } from "@/lib/streams";
import { listPosts } from "@/lib/community";
import { getFeaturedCup, getLeaderboard, getPulse, getScores, getSettings, listCups, listVideos } from "@/lib/queries";

const HOW = [
  ["Join", "Make a free account and add your in-game username.", "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7z"],
  ["Enter", "Take a place in a cup or league while sign-ups are open. The draw picks your opponents.", "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z"],
  ["Play", "Find each other in eFootball by username and play your match.", "M4 5h16v14H4zM10 9v6l5-3z"],
  ["Report", "You both enter the score. When it matches, it counts.", "M9 16.200l-4-4L3.600 13.600 9 19 20.400 7.600 19 6.200z"],
];

const Head = ({ title, href, all }: { title: string; href: string; all: string }) => <div className="ends"><h2>{title}</h2><Link href={href}>{all}</Link></div>;

export default async function Home() {
  const [me, view, scores, cups, videos, board, settings, talk, pulse, live] = await Promise.all([
    getMe(), getFeaturedCup(), getScores(), listCups(), listVideos(3), getLeaderboard(), getSettings(), listPosts({ limit: 3 }), getPulse(), listLive(),
  ]);
  const steps = me ? await nextSteps(me) : [];
  const others = cups.filter((c) => c.cup.id !== view?.cup.id).sort((a, b) => Number(b.cup.status === "open") - Number(a.cup.status === "open")).slice(0, 3);
  const stats = [["players", pulse.players], ["matches", pulse.matches], ["goals", pulse.goals], ["posts", pulse.posts]] as const;
  const aside = [
    view && view.matches.length > 0 && <ComingUp key="next" view={view} />,
    board.table.length > 0 && <div key="top" className="card"><div className="ends"><h3>Top players</h3><Link href="/leaderboard">Rankings</Link></div><TopPlayers rows={board.table} /></div>,
    settings.whatsappUrl && <div key="chat" className="card call"><h3>Live chat</h3><p>Talk with other players in the WhatsApp group.</p><a className="btn small" href={settings.whatsappUrl} target="_blank" rel="noopener">Join on WhatsApp</a></div>,
  ].filter(Boolean);
  return (
    <>
      <LiveRefresh seconds={view?.cup.status === "live" ? 15 : 60} />
      <Strip cards={scores} />
      {me && <ForYou steps={steps} />}
      {live[0] && <section className="band"><div className="in"><OnAir live={live[0]} />{live.length > 1 && <p><Link href="/watch">{live.length - 1} more live now</Link></p>}</div></section>}
      {(view || !me) && <section className="hero">
        <Stadium />
        <div className="in">
          <div>
            <h1>{view?.cup.name ?? "eFootball Mobile cups"}</h1>
            <p>{view?.cup.about || (view ? explain(view.cup.format, view.cup.status === "open" ? view.cup.capacity : Math.max(2, view.players.length)) : "Cups and leagues for eFootball Mobile, played by the community.")}</p>
            <div className="acts">
              {view && <Link className="btn" href={`/cups/${view.cup.slug}`}>{view.cup.status === "open" ? "Enter this cup" : view.cup.status === "finished" ? "See the cup" : "Follow the cup"}</Link>}
              {!me && <Link className={view ? "btn ghost" : "btn"} href="/signup">Join the community</Link>}
              {view?.cup.sample && <span className="tag">Sample data</span>}
            </div>
          </div>
          {view && <Scoreboard view={view} />}
        </div>
      </section>}
      {/* The totals only appear once there's something to be proud of. */}
      {pulse.matches >= 10 && <section className="pulse"><dl className="in">{stats.map(([label, n]) => <div key={label}><dd>{n.toLocaleString("en-GB")}</dd><dt>{label}</dt></div>)}</dl></section>}
      {!me && <section className="band"><div className="in"><h2>How it works</h2><ol className="steps">{HOW.map(([t, d, icon]) => <li key={t}><svg viewBox="0 0 24 24" aria-hidden><path d={icon} fillRule="evenodd" /></svg><div><h3>{t}</h3><p>{d}</p></div></li>)}</ol></div></section>}

      <section className="band"><div className={aside.length ? "in hub" : "in"}>
        <div className="lane">
          <Head title="From the community" href="/community" all="All posts" />
          {talk.posts.length ? talk.posts.map((p) => <PostCard key={p.id} post={p} />) : <div className="card"><h3>Start the conversation</h3><p>Share a tactic, ask for squad help or find someone to play.</p><Link className="btn" href="/community/new">Write the first post</Link></div>}
        </div>
        {aside.length > 0 && <aside>{aside}</aside>}
      </div></section>
      {videos.length > 0 && <section className="band"><div className="in"><Head title="Highlights" href="/watch#highlights" all="All highlights" /><Highlights videos={videos} /></div></section>}
      {others.length > 0 && <section className="band"><div className="in"><Head title="More cups" href="/cups" all="All cups" />
        <ul className="cups">{others.map((c) => <CupCard key={c.cup.id} {...c} href={`/cups/${c.cup.slug}`} />)}</ul></div></section>}
    </>
  );
}
