import Link from "next/link";
import { askFriendly, setFree } from "@/app/actions/friendlies";
import { getMe } from "@/lib/auth";
import { formatTime } from "@/lib/format";
import { freeNow } from "@/lib/friendly";
import { getRules } from "@/lib/queries";
import { RULES } from "@/lib/rules";
import { Avatar } from "./Avatar";
import { ActionButton } from "./ui";

// Who wants a game right now. One tap puts you on the list for an hour, and one tap challenges someone on it.
export default async function FreeNow() {
  const me = await getMe(), rules = await getRules(), { list, until } = await freeNow(me);
  return (
    <div className="card free">
      <div className="ends"><h2>Free to play now</h2>{until && <small>You&apos;re on the list until {formatTime(until)}</small>}</div>
      {list.length > 0 ? <ul className="duels">{list.map((p) => <li key={p.id}><Avatar name={p.username} look={p.look} size={36} /><span><b><Link href={`/players/${p.username}`}>{p.username}</Link></b>{p.gameName && p.gameName.toLowerCase() !== p.username && <small>Plays as {p.gameName}</small>}</span>
        {!me ? <Link className="btn small" href="/login?next=/friendlies">Challenge</Link> : p.state === "sent" ? <small>Challenge sent</small> : p.state === "asked" ? <Link className="btn small" href="/friendlies">Answer</Link> : p.match ? <Link className="btn small line" href={`/matches/${p.match}`}>Open the match</Link> : <ActionButton className="btn small" action={askFriendly.bind(null, p.id)}>Challenge</ActionButton>}</li>)}</ul>
        : <p>{until ? "Nobody else is free yet. We'll tell you if someone challenges you." : "Nobody is on the list yet. Tap the button and others can challenge you."}</p>}
      {!me ? <Link className="btn small line" href="/signup?next=/friendlies">Join to play</Link> : until ? <ActionButton className="btn small line" action={setFree.bind(null, false)}>Take me off</ActionButton> : <><ActionButton className="btn" action={setFree.bind(null, true)}>I&apos;m free to play</ActionButton><p className="hint">You show here for {RULES.freeMinutes.say(rules.freeMinutes)}, or until a match starts.</p></>}
    </div>
  );
}
