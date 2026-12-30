import type { MetadataRoute } from "next";
import { listCups } from "@/lib/queries";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cups = (await listCups()).filter((c) => !c.cup.sample).map((c) => `/cups/${c.cup.slug}`);
  return ["", "/cups", "/watch", "/leaderboard", "/join", "/community", "/community/posts", "/app", "/rules", "/privacy", ...cups].map((path) => ({ url: SITE_URL + path }));
}
