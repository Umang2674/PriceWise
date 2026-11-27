import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produce a self-contained Node.js server in .next/standalone (used by Dockerfile.frontend)
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Allow the local network IP to access Next.js dev HMR (suppresses the cross-origin warning)
  allowedDevOrigins: ["172.16.0.2", "localhost"],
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
