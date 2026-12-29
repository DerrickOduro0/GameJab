import Link from "next/link";
import CupBracket from "@/components/CupBracket";
import CupCard from "@/components/CupCard";
import Highlights from "@/components/Highlights";
import { LiveRefresh } from "@/components/Live";
import PostCard from "@/components/PostCard";
import Stadium from "@/components/Stadium";
import Strip from "@/components/Strip";
import { TopPlayers } from "@/components/Table";
import { ComingUp, hasStream, Scoreboard, Stream } from "@/components/Watch";
import { getMe } from "@/lib/auth";
import { listPosts } from "@/lib/community";
import { getFeaturedCup, getLeaderboard, getPulse, getScores, getSettings, listCups, listVideos } from "@/lib/queries";

const HOW = [
  ["Join", "Make a free account and add your in-game username.", "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7z"],
  ["Enter a cup", "Take a place while sign-ups are open. The draw picks your opponent.", "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z"],
  ["Play", "Find each other in eFootball by username and play your match.", "M4 5h16v14H4zM10 9v6l5-3z"],
  ["Report", "You both enter the score. When it matches, the winner moves on.", "M9 16.200l-4-4L3.600 13.600 9 19 20.400 7.600 19 6.200z"],
];

export default async function Home() {
  const [me, view, scores, cups, videos, board, settings, talk, pulse] = await Promise.all([
    getMe(), getFeaturedCup(), getScores(), listCups(), listVideos(3), getLeaderboard(), getSettings(), listPosts({ limit: 5 }), getPulse(),
  ]);
  const open = cups.filter((c) => c.cup.status === "open");
  const stats = [["players", pulse.players], ["matches played", pulse.matches], ["goals", pulse.goals], ["posts", pulse.posts]] as const;
  return (
    <>
      <LiveRefresh seconds={view?.cup.status === "live" ? 15 : 60} />
      <Strip cards={scores} />
      <section className="hero">
        <Stadium />
        <div className="in">
          <div>
            <h1>{view?.cup.name ?? "The next cup is coming"}</h1>
            <p>{view?.cup.about || "Knockout eFootball Mobile, played by the community. One match per round, and the winner goes through."}</p>
            <div className="acts">
              {view && <Link className="btn" href={`/cups/${view.cup.slug}`}>{view.cup.status === "open" ? "Enter this cup" : "Follow the cup"}</Link>}
              <Link className="btn ghost" href={me ? "/community/new" : "/signup"}>{me ? "Post something" : "Join the community"}</Link>
              {view?.cup.sample && <span className="tag">Sample data</span>}
            </div>
          </div>
          {view && <Scoreboard view={view} />}
        </div>
      </section>
      <section className="pulse"><dl className="in">{stats.map(([label, n]) => <div key={label}><dd>{n.toLocaleString("en-GB")}</dd><dt>{n === 1 ? label.replace(/^(player|goal|post)s$/, "$1").replace("matches", "match") : label}</dt></div>)}</dl></section>

      <section className="band"><div className="in hub">
        <div className="lane">
          {view && hasStream(view) && <Stream view={view} tiktok={settings.tiktokUrl} />}
          <div className="ends"><h2>What players are saying</h2><Link href="/community">See everything</Link></div>
          {talk.posts.length ? talk.posts.map((p) => <PostCard key={p.id} post={p} />) : <div className="card"><h3>Start the conversation</h3><p>Share a tactic, ask for squad help or find someone to play.</p><Link className="btn" href="/community/new">Write the first post</Link></div>}
        </div>
        <aside>
          {view && view.matches.length > 0 && <ComingUp view={view} />}
          {board.table.length > 0 && <div className="card"><div className="ends"><h3>Top players</h3><Link href="/leaderboard">Full table</Link></div><TopPlayers rows={board.table} /></div>}
          {settings.whatsappUrl && <div className="card call"><h3>Live chat</h3><p>Talk with other players in the WhatsApp group.</p><a className="btn small" href={settings.whatsappUrl} target="_blank" rel="noopener">Join on WhatsApp</a></div>}
        </aside>
      </div></section>

      {cups.length > 0 && <section className="band alt"><div className="in"><div className="ends"><h2>{open.length ? "Cups you can enter" : "Cups"}</h2><Link href="/cups">All cups</Link></div>
        <ul className="cups">{[...open, ...cups.filter((c) => c.cup.status !== "open")].slice(0, 3).map((c) => <CupCard key={c.cup.id} {...c} href={`/cups/${c.cup.slug}`} />)}</ul></div></section>}
      {view && view.matches.length > 1 && <section className="band"><div className="in"><div className="ends"><h2>{view.cup.name} bracket</h2><Link href={`/cups/${view.cup.slug}`}>Cup page</Link></div><CupBracket view={view} /></div></section>}
      {videos.length > 0 && <section className="band alt"><div className="in"><div className="ends"><h2>Highlights</h2><Link href="/highlights">All highlights</Link></div><Highlights videos={videos} /></div></section>}
      <section className="band"><div className="in"><h2>How it works</h2><ol className="steps">{HOW.map(([t, d, icon]) => <li key={t}><svg viewBox="0 0 24 24" aria-hidden><path d={icon} fillRule="evenodd" /></svg><h3>{t}</h3><p>{d}</p></li>)}</ol></div></section>
    </>
  );
}
