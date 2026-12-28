import type { NextConfig } from "next";

const mediaCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];

// Set by the GitHub Pages workflow, which serves plain files from a subfolder.
const pages = process.env.NEXT_PUBLIC_BASE_PATH;

const config: NextConfig = {
  poweredByHeader: false,
  ...(pages
    ? { output: "export", basePath: pages }
    : {
        async headers() {
          return ["/stills/:path*", "/cars/:path*", "/radio/:path*"].map((source) => ({ source, headers: mediaCache }));
        },
      }),
};

export default config;
