import { getMe, isStaff } from "@/lib/auth";
import { TIME_ZONE } from "@/lib/format";
import { lastRead, readRoom } from "@/lib/room-data";
import { parseRoom, type Room as Name } from "@/lib/rooms";
import Chat from "./Chat";

// A chat, ready to read before any script has loaded. From there it keeps itself up to date.
export default async function Room({ room, path, empty, inline = false, title }: { title: string; inline?: boolean; room: Name; path: string; empty: string }) {
  const me = await getMe(), at = parseRoom(room)!;
  const [first, readTo] = await Promise.all([readRoom(at.kind, at.id, room, me), lastRead(me, room)]);
  return <Chat key={room} inline={inline} title={title} room={room} first={first} readTo={readTo} me={me && { id: me.id, name: me.username, look: me.look }} staff={isStaff(me)} path={path} empty={empty} zone={TIME_ZONE} />;
}
