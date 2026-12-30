import type { Metadata } from "next";
import { PlayTabs } from "@/components/Halves";
import CupCard from "@/components/CupCard";
import { getMe } from "@/lib/auth";
import { cupsOf, listCups } from "@/lib/queries";

export const metadata: Metadata = { title: "Cups", description: "Every GameJab eFootball Mobile cup and league." };
const GROUPS = [["Open for sign-ups", ["open"]], ["In play", ["live", "closed"]], ["Finished", ["finished"]]] as const;

export default async function Cups() {
  const [cups, me] = await Promise.all([listCups(), getMe()]);
  const mine = me ? await cupsOf(me.id) : null;
  return (
    <><PlayTabs on="/cups" />
    <section className="band page"><div className="in">
      <h1 className="sr">Cups</h1>
      {!cups.length && <p className="empty">No cups or leagues yet. The first one will show up here.</p>}
      {GROUPS.map(([title, states]) => {
        const list = cups.filter((c) => (states as readonly string[]).includes(c.cup.status));
        return list.length > 0 && <div key={title}><h2>{title}</h2><ul className="cups">{list.map((c) => <CupCard key={c.cup.id} {...c} mine={mine?.get(c.cup.id)} href={`/cups/${c.cup.slug}`} />)}</ul></div>;
      })}
    </div></section></>
  );
}
