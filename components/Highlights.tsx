import type { listVideos } from "@/lib/queries";
import Video from "./Video";

export default function Highlights({ videos }: { videos: Awaited<ReturnType<typeof listVideos>> }) {
  return <div className="clips">{videos.map((v) => <Video key={v.id} url={v.url} title={v.title} />)}</div>;
}
