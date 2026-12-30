import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${dev ? " ws: http://localhost:*" : ""}`,
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://www.tiktok.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } }, // up to four pictures, made small on the phone first
  // Loaded from node_modules as they are. PGlite is the local development database only.
  serverExternalPackages: ["@electric-sql/pglite", "web-push"],
  outputFileTracingIncludes: { "/cups/\\[slug\\]/picture": ["./assets/*.ttf"] },
  outputFileTracingExcludes: { "/*": ["./node_modules/@electric-sql/**", "./.data/**"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
