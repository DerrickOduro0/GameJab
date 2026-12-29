"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const icons: Record<string, string> = {
  "/": "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  "/cups": "M4 4h6v5H7v6h3v5H4v-5h1V9H4zM14 9h6v6h-6v-2h-3v-2h3z",
  "/community": "M3 4h18v12h-9l-5 5v-5H3z",
  "/leaderboard": "M4 13h4v7H4zM10 5h4v15h-4zM16 10h4v10h-4z",
  "/watch": "M3 5h18v12H3zM10 8v6l5-3zM8 19h8v2H8z",
  "/me": "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7z",
};

export default function Nav({ username, desk, live }: { username: string | null; desk: string | null; live: boolean }) {
  const path = usePathname();
  const you = username ? `/players/${username}` : "/login";
  const links = [["/", "Home"], ["/cups", "Cups"], ["/watch", "Watch"], ["/community", "Community"], ["/leaderboard", "Rankings"], ...(desk ? [[desk, "Dashboard"]] : []), [you, username ? "You" : "Sign in"]] as [string, string][];
  const here = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`)) ? "page" : undefined;
  return (
    <nav className="nav" aria-label="Main">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={here(href)} className={[href === desk || href === "/leaderboard" ? "wide" : "", href === "/watch" && live ? "onair-now" : "", href === you && username ? "narrow-only" : "", href === "/cups" && (path === "/leaderboard" || path === "/flag" || path === "/friendlies" || path.startsWith("/matches/")) || (href === you && (path.startsWith("/settings") || path === "/notifications")) ? "near" : ""].join(" ").trim() || undefined}>
          <svg viewBox="0 0 24 24" aria-hidden><path d={icons[href] ?? icons["/me"]} fillRule="evenodd" /></svg>{label}{href === "/watch" && live && <i><span className="sr">, live now</span></i>}
        </Link>
      ))}
    </nav>
  );
}
