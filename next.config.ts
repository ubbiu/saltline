import type { NextConfig } from "next";

const mediaCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return ["/flight/:path*", "/stills/:path*", "/cars/:path*", "/radio/:path*"].map((source) => ({ source, headers: mediaCache }));
  },
};

export default config;
