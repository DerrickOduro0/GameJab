import Link from "next/link";

// Two views of the same thing, like cups and the rankings they add up to.
export default function Halves({ links, on, dot }: { links: [string, string][]; on: string; dot?: string }) {
  return <nav className="halves" aria-label="Views">{links.map(([href, label]) => <Link key={href} href={href} aria-current={href === on ? "page" : undefined}>{label}{href === dot && <i className="dot"><span className="sr">, new</span></i>}</Link>)}</nav>;
}
// The bar under the logo for everything you can play, like Chat and Posts in the community.
export const PlayTabs = ({ on }: { on: string }) => <div className="cuptabs"><Halves links={CUPS} on={on} /></div>;
const CUPS: [string, string][] = [["/cups", "Cups"], ["/flag", "The flag"], ["/friendlies", "Friendlies"], ["/leaderboard", "Rankings"]];
