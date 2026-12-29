import { getMe } from "@/lib/auth";
import { hasNew } from "@/lib/room-data";
import Halves from "./Halves";

export default async function CommunityTabs({ on }: { on: "chat" | "posts" }) {
  const me = await getMe();
  const fresh = await hasNew(me, on === "chat" ? "posts" : "lobby");
  return <div className="cuptabs"><Halves links={[["/community", "Chat"], ["/community/posts", "Posts"]]} on={on === "chat" ? "/community" : "/community/posts"} dot={fresh ? (on === "chat" ? "/community/posts" : "/community") : undefined} /></div>;
}
