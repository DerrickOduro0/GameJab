import { ogSize, shareImage } from "@/lib/og";
import { getCup } from "@/lib/queries";
import { STATUS } from "@/lib/status";

export const alt = "GameJab cup";
export const size = ogSize;
export const contentType = "image/png";
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const view = await getCup((await params).slug);
  if (!view) return shareImage("GameJab", "eFootball Mobile cups");
  return shareImage(view.cup.name, view.champion && view.cup.status === "finished" ? `Won by ${view.champion.name}` : `${STATUS[view.cup.status]}, ${view.players.length} of ${view.cup.capacity} players`);
}
