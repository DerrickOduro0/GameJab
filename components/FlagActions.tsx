import Link from "next/link";
import { challenge, followFlag, leaveLine } from "@/app/actions/flag";
import { getMe } from "@/lib/auth";
import type { getFlag } from "@/lib/flag";
import { Countdown } from "./Live";
import { ActionButton } from "./ui";

type Flag = Awaited<ReturnType<typeof getFlag>>;

// The one thing this person can do about the flag right now.
export async function FlagActions({ flag }: { flag: Flag }) {
  const me = await getMe();
  if (!flag.holder) return null;
  const place = me ? flag.line.findIndex((p) => p.userId === me.id) : -1;
  const playing = me && flag.bout && [flag.bout.holder, flag.bout.challenger].some((p) => p.username === me.username);
  if (playing) return <Link className="btn" href={`/matches/${flag.bout!.match.id}`}>Open your flag match</Link>;
  if (me && flag.holder.username === me.username) return <p><b>You hold it.</b> We&apos;ll tell you when someone comes for it.</p>;
  if (!me) return <Link className="btn" href="/login?next=/flag">Sign in to challenge</Link>;
  if (place >= 0) return <><p><b>You&apos;re {place === 0 ? "next" : `number ${place + 1}`} in line.</b></p><ActionButton className="btn small line" action={leaveLine} confirm="Tap to leave">Leave the line</ActionButton></>;
  if (flag.paused) return <p>Challenges are paused for now.</p>;
  if (flag.wait) return <div className="flagwait"><p>{flag.holder.name} beat you. You can challenge again in</p><Countdown to={flag.wait.toISOString()} late="Any moment now" label="Time until you can challenge again" line /></div>;
  return <ActionButton className="btn" action={challenge}>Challenge for the flag</ActionButton>;
}
export async function FollowFlag({ on }: { on: boolean }) {
  return (await getMe()) && <ActionButton className="btn small line" action={followFlag.bind(null, !on)}>{on ? "Stop alerts" : "Alert me"}</ActionButton>;
}
