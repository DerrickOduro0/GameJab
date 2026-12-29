import type { Metadata } from "next";

export const metadata: Metadata = { title: "Community rules" };
const RULES = [
  ["Respect everyone", "No bullying, threats, or hate about race, religion, gender, disability or anything else. Banter about football is fine. Going after a person isn't."],
  ["Keep private things private", "Never post phone numbers, addresses, passwords, your User ID or your KONAMI ID. Don't ask others for them. Nobody from GameJab will ever ask for your password."],
  ["No scams or trading", "No selling accounts, coins or boosting, and no “free coins” links. They're used to steal accounts, and account trading breaks Konami's rules."],
  ["Keep it suitable for young players", "Some members are teenagers. No sexual or graphic content, and don't try to move a younger player into private chats."],
  ["Play fair", "One account each. Report true scores, turn up on time, and don't fix matches."],
  ["Stay on topic", "Post in the right place, and don't spam or advertise."],
];

export default function Page() {
  return (
    <section className="band page"><div className="in slim">
      <h1>Community rules</h1>
      <ol className="how">{RULES.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
      <h2 className="gap">If someone breaks them</h2>
      <p>Use Report on any post, comment or profile. Moderators can remove posts, suspend accounts or ban them. You can also block a player so you never see them.</p>
      <p>If you&apos;re ever worried about how someone is treating you, tell an adult you trust as well as reporting it here.</p>
    </div></section>
  );
}
