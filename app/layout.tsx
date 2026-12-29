import type { Metadata } from "next";
import Link from "next/link";
import { CupProvider } from "@/components/CupProvider";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "GameJab",
  description: "A community eFootball Mobile knockout tournament: bracket, live matches and highlights.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <div className="in">
            <b><Link href="/">GameJab</Link></b>
            <Link className="opt" href="/#watch">Watch</Link>
            <Link href="/#bracket">Bracket</Link>
            <Link className="opt" href="/#highlights">Highlights</Link>
            <Link className="join" href="/#register">Join</Link>
          </div>
        </header>
        <CupProvider>{children}</CupProvider>
        <footer className="band">
          <div className="in">
            <h3>GameJab</h3>
            <p>A community eFootball Mobile tournament. Not affiliated with or endorsed by Konami.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
