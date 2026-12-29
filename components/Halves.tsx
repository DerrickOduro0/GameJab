import Link from "next/link";

// Two views of the same thing, like cups and the rankings they add up to.
export default function Halves({ links, on }: { links: [string, string][]; on: string }) {
  return <nav className="halves" aria-label="Views">{links.map(([href, label]) => <Link key={href} href={href} aria-current={href === on ? "page" : undefined}>{label}</Link>)}</nav>;
}
export const CUPS: [string, string][] = [["/cups", "Cups"], ["/flag", "The flag"], ["/leaderboard", "Rankings"]];
