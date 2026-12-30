import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "GameJab", short_name: "GameJab",
    description: "The eFootball Mobile community: cups, live brackets and talk.",
    start_url: "/", scope: "/", display: "standalone", background_color: "#000000", theme_color: "#000000", categories: ["games", "sports"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Cups", url: "/cups" }, { name: "Watch", url: "/watch" }, { name: "Community", url: "/community" }],
  };
}
