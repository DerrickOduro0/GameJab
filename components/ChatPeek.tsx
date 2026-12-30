import Link from "next/link";
import { getMe } from "@/lib/auth";
import { readRoom } from "@/lib/room-data";
import { isSticker, STICKERS } from "@/lib/stickers";
import { Avatar } from "./Avatar";

// The last few things said in the community chat.
export default async function ChatPeek() {
  const { msgs, people } = await readRoom("lobby", 0, "lobby", await getMe());
  if (!msgs.length) return null;
  return (
    <Link className="card peekchat" href="/community">
      <span className="ends"><b>Community chat</b><small>Open the chat</small></span>
      {msgs.slice(-3).map((m) => { const p = people[m.by ?? 0]; return <span key={m.id} className="peekline">{p && <Avatar name={p.name} look={p.look} size={24} />}<span><b>{p?.name ?? "Deleted player"}</b> {isSticker(m.sticker) ? `sent a sticker: ${STICKERS[m.sticker]}` : m.text || (m.spoken ? "sent a voice note" : "sent a picture")}</span></span>; })}
    </Link>
  );
}
