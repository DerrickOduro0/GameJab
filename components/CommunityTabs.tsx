import Link from "next/link";

// Posts and highlights are two halves of the community.
export default function CommunityTabs({ on }: { on: "posts" | "highlights" }) {
  return <nav className="halves" aria-label="Community"><Link href="/community" aria-current={on === "posts" ? "page" : undefined}>Posts</Link><Link href="/highlights" aria-current={on === "highlights" ? "page" : undefined}>Highlights</Link></nav>;
}
