// Checks docs/standards/07-performance-checklist.md: JavaScript sent on first
// load must be under 200 KB compressed per route. It fetches each route from
// a running production server, collects the <script src> files in the HTML,
// and sums their gzip sizes. Chunks loaded later (the wallet kit when someone
// connects, the mock in test builds) are not counted, by design.
//
// Usage: node scripts/check-js-budget.mjs [baseUrl]   (default http://localhost:3000)

import { gzipSync } from "node:zlib";

const BASE = process.argv[2] ?? "http://localhost:3000";
const BUDGET_KB = 200;
const ROUTES = ["/", "/try", "/proposals", "/proposal?id=0", "/proposals/new", "/members", "/onboarding"];

const cache = new Map();
async function gzSize(src) {
  if (!cache.has(src)) {
    const res = await fetch(new URL(src, BASE));
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    cache.set(src, gzipSync(Buffer.from(await res.arrayBuffer()), { level: 9 }).length);
  }
  return cache.get(src);
}

let failed = false;
for (const route of ROUTES) {
  const res = await fetch(new URL(route, BASE));
  const html = await res.text();
  const srcs = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => m[1]))];
  let total = 0;
  for (const src of srcs) total += await gzSize(src);
  const kb = total / 1024;
  const ok = kb < BUDGET_KB;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "OVER"} ${route.padEnd(16)} ${kb.toFixed(1).padStart(6)} KB gzip in ${srcs.length} scripts`);
}
if (failed) {
  console.error(`\nA route sends more than ${BUDGET_KB} KB of JavaScript on first load.`);
  process.exit(1);
}
