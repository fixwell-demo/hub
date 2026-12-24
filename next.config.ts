import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  output: "standalone",
  // Lets the failing-build check run without overwriting a good build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Read with fs, from a path tracing cannot follow.
  outputFileTracingIncludes: { "/*": ["./fixtures/showcase/*.yml"] },
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,
  // Stop `next dev` from writing generated instruction files into the repository.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Every unknown slug is rendered and cached on request. Kept in memory only
    // (which has a size limit), so probing cannot fill the disk; prerendered
    // pages are still read from the build output.
    isrFlushToDisk: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders({ isDev }) }];
  },
};

export default nextConfig;
