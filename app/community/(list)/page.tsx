import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CommunityTabs from "@/components/CommunityTabs";
import Room from "@/components/Room";

export const metadata: Metadata = { title: "Community", description: "Talk with other eFootball Mobile players, share tactics and find someone to play." };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams, old = ["sort", "topic", "q", "page"].flatMap((k) => (typeof p[k] === "string" ? [[k, p[k]]] : [])) as [string, string][];
  if (old.length) redirect(`/community/posts?${new URLSearchParams(old)}`); // links from before posts had their own page
  return <><h1 className="sr">Community chat</h1><CommunityTabs on="chat" /><Room title="Community chat" room="lobby" path="/community" empty="Nobody has said anything yet. Say hello." /></>;
}
