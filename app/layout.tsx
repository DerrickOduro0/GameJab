import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { logout } from "@/app/actions/account";
import { AlertSync } from "@/components/Alerts";
import Install from "@/components/Install";
import Nav from "@/components/Nav";
import { deskFor, getMe } from "@/lib/auth";
import { unreadCount } from "@/lib/community";
import { remindersOnVisit } from "@/lib/push";
import { after } from "next/server";
import { listLive } from "@/lib/streams";
import { getSettings } from "@/lib/queries";
import { SITE_URL } from "@/lib/site";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const dynamic = "force-dynamic"; // scores are always read fresh

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "GameJab: eFootball Mobile cups", template: "%s | GameJab" },
  description: "The eFootball Mobile community. Enter knockout cups, follow live brackets, and talk tactics with other players.",
  appleWebApp: { capable: true, title: "GameJab", statusBarStyle: "black" },
};
export const viewport: Viewport = { themeColor: "#120f1a", colorScheme: "dark", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  after(remindersOnVisit);
  const [s, me, unread, live] = await Promise.all([getSettings(), getMe(), unreadCount(), listLive()]);
  const social = [["YouTube", s.youtubeUrl], ["TikTok", s.tiktokUrl], ["WhatsApp", s.whatsappUrl]].filter(([, url]) => url);
  const desk = deskFor(me);
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top"><div className="in"><Link className="brand" href="/"><svg viewBox="0 0 24 24" aria-hidden><path d="M12 2v20" /><circle cx="12" cy="12" r="6" /><circle className="dot" cx="12" cy="12" r="2.2" /></svg>GameJab</Link><Nav username={me?.username ?? null} desk={desk} live={live.length > 0} />{desk && <Link className="btn small desklink" href={desk}>Dashboard</Link>}{me && <Link className="bell" href="/notifications" aria-label={`Notifications, ${unread} unread`}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3a6 6 0 0 0-6 6v5l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM9 19a3 3 0 0 0 6 0z" /></svg>{unread > 0 && <b className="badge">{unread > 99 ? "99+" : unread}</b>}</Link>}</div></header>
        {me && <AlertSync username={me.username} />}
        <main id="main">{children}</main>
        <footer className="foot"><div className="in">
          <Install />
          <div className="ends">
            <div><Link className="brand" href="/">GameJab</Link><p>A community eFootball Mobile tournament. Not affiliated with or endorsed by Konami.</p></div>
            <ul>{social.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noopener">{label}</a></li>)}<li><Link href="/watch">Watch</Link></li><li><Link href="/leaderboard">Rankings</Link></li><li><Link href="/rules">Rules</Link></li><li><Link href="/privacy">Privacy</Link></li>{desk && <li><Link href={desk}>Dashboard</Link></li>}{me && <li><form action={logout}><button className="link">Sign out</button></form></li>}</ul>
          </div>
        </div></footer>
      </body>
    </html>
  );
}
