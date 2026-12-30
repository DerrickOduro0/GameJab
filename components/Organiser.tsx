import type { ReactNode } from "react";
import { requireStaff, runsCups } from "@/lib/auth";
import { openReports } from "@/lib/community";
import Back from "./Back";
import DeskTabs from "./DeskTabs";

// The frame around every staff page. Moderators only see reports and people, and only the organiser sees settings.
export default async function Organiser({ title, children, actions, back }: { back?: [string, string]; title: string; children: ReactNode; actions?: ReactNode }) {
  const me = await requireStaff();
  const reports = await openReports();
  const links: [string, string, number?][] = [
    ...(runsCups(me) ? [["/organiser", "Dashboard"], ["/organiser/flag", "The flag"], ["/organiser/banner", "Home banner"], ["/organiser/videos", "Highlights"]] as [string, string][] : []),
    ["/organiser/reports", "Reports", reports], ["/organiser/people", "People"],
    ...(me.role === "organiser" ? [["/organiser/settings", "Site settings"]] as [string, string][] : []),
  ];
  return (
    <section className="band page desk"><div className="in">
      <DeskTabs links={links} />
      <div className="work">{back ? <Back href={back[0]}>{back[1]}</Back> : title !== "Dashboard" && runsCups(me) && <Back href="/organiser">Dashboard</Back>}<div className="ends"><h1>{title}</h1>{actions}</div>
        {children}</div>
    </div></section>
  );
}
