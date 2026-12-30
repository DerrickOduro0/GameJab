import type { Metadata } from "next";
import Link from "next/link";
import { answerFriendly, cancelFriendly } from "@/app/actions/friendlies";
import { Avatar } from "@/components/Avatar";
import { Ago } from "@/components/Bits";
import FreeNow from "@/components/FreeNow";
import { PlayTabs } from "@/components/Halves";
import { LiveRefresh } from "@/components/Live";
import { ActionButton } from "@/components/ui";
import { lastDay } from "@/lib/days";
import { getRules } from "@/lib/queries";
import { RULES } from "@/lib/rules";
import { formatDay } from "@/lib/format";
import { myFriendlies, type Face } from "@/lib/friendly";

export const metadata: Metadata = { title: "Friendlies", description: "Challenge another eFootball Mobile player to a friendly." };
const Who = ({ p, children }: { p: Face; children: React.ReactNode }) => <><Avatar name={p.username} look={p.look} size={40} /><span><b><Link href={`/players/${p.username}`}>{p.username}</Link></b><small>{children}</small></span></>;

export default async function Page() {
  const [mine, rules] = await Promise.all([myFriendlies(), getRules()]);
  const none = mine && !mine.asked.length && !mine.sent.length && !mine.games.length && !mine.past.length;
  return (
    <><LiveRefresh seconds={30} />
    <PlayTabs on="/friendlies" />
      <section className="band page"><div className="in slim">
        <h1 className="sr">Friendlies</h1>
      <FreeNow />
      {!mine && <div className="card"><h3>Challenge anyone</h3><p>Open a player&apos;s profile and tap Challenge. You need an account first.</p><Link className="btn" href="/login?next=/friendlies">Sign in</Link></div>}
      {none && <div className="card"><h3>No friendlies yet</h3><p>Challenge someone from the list above, or from their profile. If they accept, you get a match page with its own chat.</p><div className="acts"><Link className="btn" href="/community">Find someone in the chat</Link><Link className="btn line" href="/leaderboard">See the rankings</Link></div></div>}
      {mine && <div className="lane">
        {mine.asked.length > 0 && <div><h2>Waiting for your answer</h2><ul className="duels">{mine.asked.map((c) => <li key={c.challenge}><Who p={c}>wants to play you. <Ago date={c.at} /></Who><div className="acts"><ActionButton className="btn small" action={answerFriendly.bind(null, c.challenge, true)}>Accept</ActionButton><ActionButton className="btn small line" action={answerFriendly.bind(null, c.challenge, false)}>Not now</ActionButton></div></li>)}</ul></div>}
        {mine.games.length > 0 && <div><h2>To play</h2><ul className="duels">{mine.games.map((g) => <li key={g.id}><Who p={g.rival}>{g.dueAt && `By the end of ${formatDay(lastDay(g.dueAt))}`}</Who><Link className="btn small" href={`/matches/${g.id}`}>Open the match</Link></li>)}</ul></div>}
        {mine.sent.length > 0 && <div><h2>You asked</h2><ul className="duels">{mine.sent.map((c) => <li key={c.challenge}><Who p={c}>No answer yet. <Ago date={c.at} /></Who><ActionButton className="btn small line" action={cancelFriendly.bind(null, c.challenge)} confirm="Tap to take it back">Take back</ActionButton></li>)}</ul></div>}
        {mine.past.length > 0 && <div><h2>Played</h2><ul className="duels">{mine.past.map((g) => <li key={g.id}><Who p={g.rival}>{g.how ? { W: "You won", D: "A draw", L: "You lost" }[g.how] : "Not played"}</Who><Link className="res" href={`/matches/${g.id}`} aria-label="See the match">{g.score ?? "–"}</Link></li>)}</ul></div>}
      </div>}
      <details className="card fold"><summary>How friendlies work</summary><ol className="how plain"><li>Challenge someone from their profile. They have {RULES.answerDays.say(rules.answerDays)} to accept.</li><li>Once they do, you have {RULES.playDays.say(rules.playDays)} to play. Agree a time in the match chat.</li><li>One of you reports the score and the other confirms it. No screenshot needed.</li><li>A win gives you 1 point in the rankings, for up to 3 wins against the same player.</li></ol></details>
    </div></section></>
  );
}
