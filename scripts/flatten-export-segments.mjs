// After `next build` with output: "export", Next.js 16 writes each page's
// prefetch data as nested folders (members/__next.members/__PAGE__.txt), but
// the browser asks for one flat file (members/__next.members.__PAGE__.txt).
// A static host such as GitHub Pages then answers 404 and every link falls
// back to a full page load. This copies each nested file to its flat name.
//
// Usage: node scripts/flatten-export-segments.mjs [exportDir]   (default out)

import { copyFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.argv[2] ?? "out";
let copied = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    if (name === "_next") continue;
    if (name.startsWith("__next.")) flatten(dir, path);
    else walk(path);
  }
}

function flatten(pageDir, segmentDir) {
  for (const name of readdirSync(segmentDir, { recursive: true })) {
    const file = join(segmentDir, name);
    if (!name.endsWith(".txt") || statSync(file).isDirectory()) continue;
    const flat = relative(pageDir, file).split(sep).join(".");
    copyFileSync(file, join(pageDir, flat));
    copied += 1;
  }
}

walk(root);
console.log(`flattened ${copied} prefetch files in ${root}`);
