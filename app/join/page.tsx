import type { Metadata } from "next";
import Register from "@/components/Register";
import { getSettings, listCups, viewCup } from "@/lib/queries";

export const metadata: Metadata = { title: "Join a cup", description: "Enter the next GameJab eFootball Mobile cup." };

export default async function Join() {
  const [cups, settings] = await Promise.all([listCups(), getSettings()]);
  const open = await Promise.all(cups.filter((c) => c.cup.status === "open").map((c) => viewCup(c.cup)));
  return (
    <section className="band page"><div className="in">
      <h1>Join a cup</h1>
      {open.length ? <div className="forms">{open.map((v) => <Register key={v.cup.id} view={v} />)}</div> : (
        <div className="card"><h3>No cup is taking entries right now</h3><p>The form will be here as soon as the next one opens.</p>
          {settings.whatsappUrl && <a className="btn" href={settings.whatsappUrl} target="_blank" rel="noopener">Join the WhatsApp group</a>}</div>
      )}
    </div></section>
  );
}
