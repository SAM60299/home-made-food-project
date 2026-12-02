import type { NextConfig } from "next";

const rawApiOrigin = (
  process.env.BACKEND_API_URL?.trim() || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const apiOrigin = /^https?:\/\//i.test(rawApiOrigin)
  ? rawApiOrigin
  : `https://${rawApiOrigin}`;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*/",
        destination: `${apiOrigin}/api/:path*/`,
      },
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
