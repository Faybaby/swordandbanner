import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2];
const profilesDir = path.join(root, "profiles");
const available = fs
  .readdirSync(profilesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
if (!name || !available.includes(name)) {
  console.error(`Usage: node scripts/use-profile.mjs <${available.join("|")}>`);
  process.exit(1);
}
const from = path.join(profilesDir, name, "site.config.json");
if (!fs.existsSync(from)) {
  console.error(`Missing profile config: ${from}`);
  process.exit(1);
}
fs.copyFileSync(from, path.join(root, "site.config.json"));
const dataFrom = path.join(profilesDir, name, "data.json");
const dataTo = path.join(root, "data.json");
if (fs.existsSync(dataFrom)) {
  fs.copyFileSync(dataFrom, dataTo);
  console.log(`data.json ← profiles/${name}/data.json`);
}
console.log(`site.config.json ← profiles/${name}/site.config.json`);
