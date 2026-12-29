import type { Look } from "./look";
import type { Pic } from "./pictures";
import type { Reacted } from "./stickers";

// A chat's name: the community's own, one for each cup and one for each match.
export type Room = "lobby" | `cup-${number}` | `match-${number}`;
export function parseRoom(v: unknown): { room: Room; kind: "lobby" | "cup" | "match"; id: number } | null {
  if (v === "lobby") return { room: "lobby", kind: "lobby", id: 0 };
  const [, kind, id] = /^(cup|match)-([1-9]\d{0,8})$/.exec(String(v)) ?? [];
  return kind ? { room: v as Room, kind: kind as "cup" | "match", id: Number(id) } : null;
}

export type Person = { name: string; role: string; look: Look | null; flag: boolean };
export type Msg = { id: number; by: number | null; at: string; text: string; sticker: string | null; pic: Pic | null; quote: { id: number; by: string | null; text: string } | null; reactions: Reacted };
export type RoomData = { v: number; msgs: Msg[]; people: Record<number, Person>; more: boolean };
