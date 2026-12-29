import Link from "next/link";
import type { ReactNode } from "react";
import { requireStaff, runsCups } from "@/lib/auth";
import { openReports } from "@/lib/community";

// The frame around every staff page. Moderators only see reports and people, and only the organiser sees settings.
export default async function Organiser({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const me = await requireStaff();
  const reports = await openReports();
  return (
    <section className="band page desk"><div className="in">
      <nav className="tabs" aria-label="Organiser">
        {runsCups(me) && <><Link href="/organiser">Cups</Link><Link href="/organiser/videos">Highlights</Link></>}
        <Link href="/organiser/reports">Reports{reports > 0 && <b className="badge">{reports}</b>}</Link><Link href="/organiser/people">People</Link>
        {me.role === "organiser" && <Link href="/organiser/settings">Settings</Link>}
      </nav>
      <div className="ends"><h1>{title}</h1>{actions}</div>
      {children}
    </div></section>
  );
}
