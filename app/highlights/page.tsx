import type { Metadata } from "next";
import CommunityTabs from "@/components/CommunityTabs";
import Highlights from "@/components/Highlights";
import { getSettings, listVideos } from "@/lib/queries";

export const metadata: Metadata = { title: "Highlights", description: "Matches from YouTube and the best goals from TikTok." };

export default async function Page() {
  const [videos, s] = await Promise.all([listVideos(), getSettings()]);
  return (
    <section className="band page"><div className="in">
      <h1>Community</h1>
      <CommunityTabs on="highlights" />
      <p>Matches from YouTube and the best goals from TikTok.</p>
      <div className="acts">{s.youtubeUrl && <a className="btn" href={s.youtubeUrl} target="_blank" rel="noopener">YouTube channel</a>}{s.tiktokUrl && <a className="btn line" href={s.tiktokUrl} target="_blank" rel="noopener">TikTok profile</a>}</div>
      {videos.length ? <Highlights videos={videos} /> : <p className="empty">No highlights yet. They go up after the first matches.</p>}
    </div></section>
  );
}
