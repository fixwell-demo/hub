import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const isDev = process.env.NODE_ENV === "development";
const showcaseDir = process.env.SHOWCASE_DIR || "fixtures/showcase";
// Inlined into the build: the server renders some pages later, and they must not
// show its own clock. Kept in the environment so build workers share one value.
process.env.CATALOG_BUILT_AT ||= new Date().toISOString();

const nextConfig: NextConfig = {
  env: { CATALOG_BUILT_AT: process.env.CATALOG_BUILT_AT },
  output: "standalone",
  // Lets the failing-build check run without overwriting a good build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Read with fs, from a path tracing cannot follow. The server reads the same
  // directory again when it renders a path that was not prerendered.
  outputFileTracingIncludes: { "/*": [`./${showcaseDir}/*.yml`] },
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
