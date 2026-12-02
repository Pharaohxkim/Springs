#!/usr/bin/env node
/**
 * Checks each JS chunk in frontend/dist/assets against its gzipped budget.
 * Fails CI if any chunk exceeds its matched budget.
 *
 * Pattern matching is first-match-wins against the filename. `optional: true`
 * chunks skip the check if they aren't present (e.g. lazy-loaded SQLite-WASM
 * in builds that don't include it).
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = join(REPO_ROOT, "frontend", "dist", "assets");
const BUDGET_FILE = join(REPO_ROOT, "frontend", "performance-budgets.json");

function globToRegex(pattern) {
  return new RegExp(
    "^" + pattern.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$",
  );
}

function matchBudget(budgets, filename) {
  for (const b of budgets) {
    if (globToRegex(b.match).test(filename)) return b;
  }
  return null;
}

let budgets;
try {
  budgets = JSON.parse(readFileSync(BUDGET_FILE, "utf-8"));
} catch {
  console.error(`Could not read ${BUDGET_FILE}`);
  process.exit(1);
}

let files;
try {
  files = readdirSync(DIST_DIR).filter((f) => f.endsWith(".js"));
} catch {
  console.error(`No dist at ${DIST_DIR} — run "npm run build:web" first.`);
  process.exit(1);
}

const results = [];
let failed = 0;

for (const file of files) {
  const path = join(DIST_DIR, file);
  const raw = readFileSync(path);
  const gz = gzipSync(raw, { level: 9 });
  const sizeKB = gz.length / 1024;

  const budget = matchBudget(budgets.budgets, file);
  const fallback = budgets.defaults?.maxKB ?? 250;
  const maxKB = budget?.maxKB ?? fallback;
  const isOptional = budget?.optional === true;

  const ok = sizeKB <= maxKB;
  if (!ok && !isOptional) failed++;

  results.push({ file, sizeKB, maxKB, ok, isOptional });
}

results.sort((a, b) => b.sizeKB - a.sizeKB);

console.log("\nBundle budgets (gzipped):\n");
for (const r of results) {
  const status = r.ok ? "OK" : r.isOptional ? "MISS (optional)" : "FAIL";
  const sizeStr = `${r.sizeKB.toFixed(1)} KB`.padStart(9);
  const maxStr = `${r.maxKB.toFixed(0)} KB`.padStart(7);
  console.log(`  ${status.padEnd(15)} ${sizeStr} / ${maxStr}  ${r.file}`);
}

const totalKB = results.reduce((s, r) => s + r.sizeKB, 0);
console.log(
  `\n  Total gzipped: ${totalKB.toFixed(1)} KB across ${results.length} chunks`,
);

if (failed > 0) {
  console.error(`\n✗ ${failed} chunk(s) exceeded budget.\n`);
  process.exit(1);
}

console.log("\n✓ All bundles within budget.\n");
