import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Everything in this app is per-request (local JSON store + AI calls), so we
  // keep the classic request-time model instead of Cache Components.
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
