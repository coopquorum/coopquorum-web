import type { NextConfig } from "next";

// NEXT_STATIC_EXPORT=1 builds plain files into out/ for GitHub Pages (see
// .github/workflows/pages.yml); NEXT_BASE_PATH is the path the site is served
// under there, such as /coopquorum-web. Both are unset for `next start`.
const staticExport = process.env.NEXT_STATIC_EXPORT === "1";
const basePath = process.env.NEXT_BASE_PATH || undefined;

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // End-to-end tests build the mock app into its own folder (see
  // playwright.config.ts), so it never replaces the real build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  ...(staticExport ? { output: "export", trailingSlash: true } : {}),
  basePath,
};

export default config;
