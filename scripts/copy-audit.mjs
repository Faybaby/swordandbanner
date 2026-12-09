import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2];
if (!name || name.includes("/") || name.includes("\\")) {
  console.error("Usage: node scripts/copy-audit.mjs BUILD_AUDIT.mode-a.md");
  process.exit(1);
}
fs.copyFileSync(path.join(root, "BUILD_AUDIT.md"), path.join(root, name));
console.log(`copied BUILD_AUDIT.md → ${name}`);
