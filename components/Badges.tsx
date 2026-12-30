import { BADGES, type BadgeKey } from "@/lib/record";

// Our own medals: a ribboned disc with a simple mark on it.
const MARK: Record<BadgeKey, [string, string]> = {
  first: ["#5bc0f8", "M12 6l1.800 3.900 4.200.5-3.100 2.900.8 4.200-3.700-2.100-3.700 2.100.8-4.200L6 10.400l4.200-.5z"],
  fire: ["#ff7a45", "M12.500 5c.5 3 4 4.200 4 8a4.500 4.500 0 0 1-9 0c0-1.800 1-3 2-4 .2 1.200.8 1.800 1.500 2 .2-2.200.2-4 1.500-6z"],
  wall: ["#9aa7bd", "M6 7h5v3H6zM12 7h6v3h-6zM6 11h3v3H6zM10 11h5v3h-5zM16 11h2v3h-2zM6 15h5v3H6zM12 15h6v3h-6z"],
  ten: ["#7bd88f", "M7 8l2-1.500V17H7zM14.500 6.500c2 0 3 2 3 5.200s-1 5.300-3 5.300-3-2-3-5.300 1-5.200 3-5.200zm0 2c-.7 0-1 1.200-1 3.200s.3 3.300 1 3.300 1-1.300 1-3.300-.3-3.200-1-3.200z"],
  flag: ["#ffd60a", "M8 6h1.500v1H17l-2.200 2.700L17 12.500H9.500V18H8z"],
  day: ["#b48cff", "M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm-.8 2.500v4l3 1.800.8-1.300-2.300-1.400V8.500z"],
  champion: ["#f2c14e", "M8 6h8v1h2c0 2.500-1 4-2.600 4.300A4 4 0 0 1 13 13.400V16h2v2H9v-2h2v-2.600a4 4 0 0 1-2.400-2.100C7 11 6 9.500 6 7h2z"],
  friends: ["#ff8fc7", "M9 7a2.300 2.300 0 1 1 0 4.600A2.300 2.300 0 0 1 9 7zM15.500 7.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM5 17c0-3 1.800-4.500 4-4.500s4 1.500 4 4.500zM14 17c0-1.800-.4-3-1-4 3.500-1 6 .8 6 4z"],
};
const Medal = ({ k }: { k: BadgeKey }) => <svg viewBox="0 0 24 30" aria-hidden><path d="M6 18l-2 11 4.500-2.500L11 30V18zM18 18l2 11-4.500-2.500L13 30V18z" fill={MARK[k][0]} opacity=".55" /><circle cx="12" cy="12" r="11" fill={MARK[k][0]} /><circle cx="12" cy="12" r="9" fill="#0b0d13" /><path d={MARK[k][1]} fill={MARK[k][0]} fillRule="evenodd" /></svg>;

export default function Badges({ got, mine }: { got: { key: BadgeKey; times: number }[]; mine: boolean }) {
  const left = (Object.keys(BADGES) as BadgeKey[]).filter((k) => !got.some((g) => g.key === k));
  if (!got.length && !mine) return null;
  return (
    <div className="card"><h2>Badges</h2>
      {got.length > 0 ? <ul className="badges">{got.map(({ key, times }) => <li key={key} title={BADGES[key].how}><Medal k={key} /><b>{BADGES[key].name}{times > 1 && ` ×${times}`}</b></li>)}</ul> : <p>None yet. Your first win gets you the first one.</p>}
      {mine && left.length > 0 && <details className="more-badges"><summary>{left.length} still to get</summary><ul className="badges to-get">{left.map((k) => <li key={k}><Medal k={k} /><span><b>{BADGES[k].name}</b><small>{BADGES[k].how}</small></span></li>)}</ul></details>}
    </div>
  );
}
