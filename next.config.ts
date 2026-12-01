import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // End-to-end tests build the mock app into its own folder (see
  // playwright.config.ts), so it never replaces the real build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default config;
