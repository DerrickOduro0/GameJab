import Link from "next/link";
import { and, eq, ne } from "drizzle-orm";
import ChatPeek from "@/components/ChatPeek";
import CupCard from "@/components/CupCard";
import NextCup from "@/components/NextCup";
import { Avatar } from "@/components/Avatar";
import { FlagArt } from "@/components/Flag";
import { Countdown, LiveRefresh } from "@/components/Live";
import { MatchRow } from "@/components/Match";
import PostCard from "@/components/PostCard";
import OwnSlide, { Backdrop } from "@/components/OwnSlide";
import { InstallStrip } from "@/components/Install";
import Slider from "@/components/Slider";
import Stadium from "@/components/Stadium";
import { TopPlayers } from "@/components/Table";
import Todo from "@/components/Todo";
import { FlagBoard, Scoreboard, spotlight } from "@/components/Watch";
import { getMe } from "@/lib/auth";
import { listBanners } from "@/lib/banners";
import { getDb } from "@/lib/db";
import { entries } from "@/lib/db/schema";
import { formatTime, formatWhen } from "@/lib/format";
import { freeNow } from "@/lib/friendly";
import { isOverdue } from "@/lib/status";
import { listPosts } from "@/lib/community";
import { defended, getBout, getHolder, heldFor } from "@/lib/flag";
import { explain } from "@/lib/league";
import { nextSteps } from "@/lib/next";
import { getFeaturedCup, getSideResults, getScores, listCups, type ScoreCard } from "@/lib/queries";
import { getRanking } from "@/lib/ranking";
import { listLive } from "@/lib/streams";

const HOW = [
  ["Join", "Make a free account and add your in-game username.", "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7z"],
  ["Enter", "Take a place in a cup or league while sign-ups are open. The draw picks your opponents.", "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z"],
  ["Play", "Find each other in eFootball by username and play your match.", "M4 5h16v14H4zM10 9v6l5-3z"],
  ["Report", "You both enter the score. When it matches, it counts.", "M9 16.200l-4-4L3.600 13.600 9 19 20.400 7.600 19 6.200z"],
];

const Head = ({ title, href, all }: { title: string; href: string; all: string }) => <div className="ends"><h2>{title}</h2><Link href={href}>{all}</Link></div>;
const ORDER = { live: 0, open: 1, closed: 2, finished: 3, draft: 4 };

// When a match was played, as near as we know: its time, or its deadline if that has passed.
const playedAt = ({ match: m }: ScoreCard) => Math.min(Date.now(), (m.playAt ?? m.dueAt)?.getTime() ?? 0);

// Each thing appears once: the main cup and the flag slide by in the banner at the top, then short lines for what is on right now, competitions, matches and talk. Videos are only on Watch.
export default async function Home() {
  const [me, holder, bout, view, scores, cups, board, talk, live, pics, side] = await Promise.all([
    getMe(), getHolder(), getBout(), getFeaturedCup(), getScores(), listCups(), getRanking(), listPosts({ limit: 2 }), listLive(), listBanners(), getSideResults(),
  ]);
  const free = await freeNow(me);
  const steps = (me ? await nextSteps(me) : []).filter((s) => s.urgent || s.href !== `/matches/${bout?.match.id}`); // the panel already has the flag match
  const mine = holder !== null && me?.username === holder.username;
  const playing = me && bout && [bout.holder, bout.challenger].some((p) => p.username === me.username);
  // The banner: a cup to join or the one being played, then the flag, with the organiser's own pictures around them.
  const open = cups.filter((c) => c.cup.status === "open" && c.players < c.cup.capacity).sort((a, b) => Number(a.cup.sample) - Number(b.cup.sample));
  const joined = me && open.length ? new Set((await (await getDb()).select({ id: entries.cupId }).from(entries).where(and(eq(entries.userId, me.id), ne(entries.status, "declined")))).map((e) => e.id)) : new Set<number>();
  const joining = open.find((c) => !joined.has(c.cup.id)), left = joining ? joining.cup.capacity - joining.players : 0;
  const running = view && view.cup.status !== "finished" ? view : null;
  const cup = joining?.cup ?? running?.cup, game = !joining && running ? spotlight(running) : null;
  const main = cup?.id ?? (holder ? null : view?.cup.id);
  const own = (place: "first" | "last") => pics.filter((b) => b.shown && b.place === place).map((b) => <OwnSlide key={`own-${b.id}`} banner={b} />);
  const behind = (place: "cup" | "flag") => { const b = pics.findLast((x) => x.shown && x.place === place); return b && <Backdrop banner={b} />; };
  const busy = cups.some((c) => ["open", "closed", "live"].includes(c.cup.status));
  const top = game?.id; // the match already in the panel at the top
  const list = cups.filter((c) => c.cup.id !== main).sort((a, b) => ORDER[a.cup.status] - ORDER[b.cup.status]);
  const shown = (list.some((c) => c.cup.status !== "finished") ? list.filter((c) => c.cup.status !== "finished") : list).slice(0, 3);
  const games = scores.filter((s) => s.match.id !== top);
  const next = games.filter((s) => s.match.state !== "done").slice(0, 3), past = [...games.filter((s) => s.match.state === "done"), ...side].sort((a, b) => playedAt(b) - playedAt(a)).slice(0, 5);
  const talking = <section className="band"><div className="in lane">
        <Head title="From the community" href="/community/posts" all="All posts" />
        <ChatPeek />
        {talk.posts.length ? talk.posts.map((p) => <PostCard key={p.id} post={p} />) : <div className="card"><h3>Start the conversation</h3><p>Share a tactic, ask for squad help or find someone to play.</p><Link className="btn" href="/community/new">Write the first post</Link></div>}
      </div></section>;
  return (
    <>
      <LiveRefresh seconds={view?.cup.status === "live" || bout ? 15 : 60} />
      <Todo steps={steps} />
      <Slider>
        {own("first")}
        {cup && <div key="cup" className="bill">{cup.pictureId ? <Backdrop banner={{ pictureId: cup.pictureId, focus: cup.pictureFocus }} /> : behind("cup") ?? <Stadium />}<div className="in">
          {joining ? <div>
            <h1>{cup.name}</h1>
            <p>{cup.about || explain(cup.format, cup.capacity)}{cup.prize && ` Prize: ${cup.prize}.`}</p>
            <div className="places"><div className="fill"><i style={{ width: `${(joining.players / cup.capacity) * 100}%` }} /></div><b>{left} {left === 1 ? "place" : "places"} left</b><b className="fact">{!cup.startsAt ? "Starts when enough players are in" : isOverdue(cup) ? "New date coming soon" : formatWhen(cup.startsAt)}</b></div>
            <div className="acts"><Link className="btn" href={`/cups/${cup.slug}#enter`}>Join the cup</Link>{!me && <Link className="btn ghost" href="/login?next=/">Sign in</Link>}{cup.sample && <span className="tag">Sample data</span>}</div>
          </div> : <div>
            <h1>{cup.name}</h1>
            <p>{cup.about || explain(cup.format, Math.max(2, running!.players.length))}</p>
            <b className="fact">{game?.home && game.away ? `${game.state === "live" ? "Live now" : "Next"}: ${game.home.name} v ${game.away.name}` : isOverdue(cup) ? "New date coming soon" : `${running!.players.length} of ${cup.capacity} players in`}</b>
            <div className="acts"><Link className="btn" href={`/cups/${cup.slug}`}>Follow it</Link>{!me && <Link className="btn ghost" href="/signup">Join the community</Link>}{cup.sample && <span className="tag">Sample data</span>}</div>
          </div>}
          {joining ? <div className="board"><strong>{joining.players} <small>of {cup.capacity} in</small></strong>{cup.startsAt && !isOverdue(cup) ? <><Countdown to={cup.startsAt.toISOString()} /><p>{formatWhen(cup.startsAt)}</p></> : <p className="count-late">{cup.startsAt ? "New date coming soon" : "When enough players are in"}</p>}</div> : <Scoreboard view={running!} />}
        </div></div>}
        {holder && <div key="flag" className="bill flagshot">{behind("flag") ?? <span className="bigflag"><FlagArt size={300} /></span>}<div className="in">
          <div>
            <h1>{mine ? "You hold the flag" : `${holder.name} holds the flag`}</h1>
            <p>Held for {heldFor(holder.since)}, with {defended(holder.defences)}. {mine ? "Keep winning to keep it." : "Beat them and it's yours."}</p>
            {bout && <b className="fact">{bout.match.state === "live" ? "Live now" : "Flag match"}: {bout.holder.name} v {bout.challenger.name}</b>}
            <div className="acts">{playing ? <Link className="btn" href={`/matches/${bout!.match.id}`}>Open your flag match</Link> : <Link className="btn" href="/flag">{mine ? "See who's in line" : "Challenge for the flag"}</Link>}{!me && <Link className="btn ghost" href="/signup">Join the community</Link>}</div>
          </div>
          <FlagBoard holder={holder} bout={bout} mine={!!playing} />
        </div></div>}
        {!cup && !holder && <div key="none" className="bill keep">{behind("cup") ?? <Stadium />}<div className="in">
          <div>
            <h1>The next cup is coming</h1>
            <p>Cups and leagues for eFootball Mobile, played by the community. Be there when the next one opens.</p>
            <div className="acts"><NextCup />{!me && <Link className="btn ghost" href="/community">See the chat</Link>}</div>
          </div>
          {view && <Scoreboard view={view} />}
        </div></div>}
        {own("last")}
      </Slider>

      <section className="band"><div className="in strips">
        <InstallStrip />
        {live[0] && <Link className="card strip" href="/watch"><em className="onnow" /><span><b>{live.length > 1 ? `${live.length} live now` : "Live now"}</b><small>{live.length > 1 ? live.map((l) => l.username ?? l.title).slice(0, 3).join(", ") : `${live[0].title}, by ${live[0].by}`}</small></span><i>Watch</i></Link>}
        <Link className="card strip" href="/friendlies">{free.list.length ? <Avatar name={free.list[0].username} look={free.list[0].look} size={34} /> : <svg viewBox="0 0 24 24" aria-hidden><path d="M7 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM17 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 20v-4a4 4 0 0 1 4-4h2a4 4 0 0 1 3 1.400V20zM13 20v-6.600A4 4 0 0 1 16 12h2a4 4 0 0 1 4 4v4z" /></svg>}
          <span><b>{free.list.length > 1 ? `${free.list.length} players are free to play` : free.list.length ? `${free.list[0].username} is free to play` : "Want a game now?"}</b><small>{free.until ? `You're on the list until ${formatTime(free.until)}` : free.list.length ? "Challenge them to a friendly" : "Tell everyone you're free"}</small></span><i>{free.list.length ? "Challenge" : "Friendlies"}</i></Link>
      </div></section>
      {!me && <section className="band"><div className="in"><h2>How it works</h2><ol className="steps">{HOW.map(([t, d, icon]) => <li key={t}><svg viewBox="0 0 24 24" aria-hidden><path d={icon} fillRule="evenodd" /></svg><div><h3>{t}</h3><p>{d}</p></div></li>)}</ol></div></section>}
      {!busy && holder && <section className="band"><div className="in"><div className="card nextcup"><h3>No cup is open right now</h3><div className="acts"><NextCup className="btn small" /></div></div></div></section>}
      {!busy && talking}
      {shown.length > 0 && <section className="band"><div className="in"><Head title={main ? "More cups and leagues" : "Cups and leagues"} href="/cups" all="See all" />
        <ul className="cups">{shown.map((c) => <CupCard key={c.cup.id} {...c} href={`/cups/${c.cup.slug}`} />)}</ul></div></section>}
      {(next.length + past.length > 0 || board.table.length > 0) && <section className="band"><div className={board.table.length && next.length + past.length ? "in hub" : "in"}>
        {next.length + past.length > 0 && <div>
          {next.length > 0 && <><h2>Next matches</h2><ul className="rows">{next.map((s) => <MatchRow key={s.match.id} m={s.match} cup={s.cup} />)}</ul></>}
          {past.length > 0 && <><h2 className={next.length ? "gap" : undefined}>Latest results</h2><ul className="rows">{past.map((s) => <MatchRow key={s.match.id} m={s.match} cup={s.cup} />)}</ul></>}
        </div>}
        {board.table.length > 0 && <aside><div><Head title="Top players" href="/leaderboard" all="Rankings" /><TopPlayers rows={board.table} /></div></aside>}
      </div></section>}
      {busy && talking}
    </>
  );
}
