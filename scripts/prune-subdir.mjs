import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSiteConfig } from "../src/lib/site-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const site = loadSiteConfig(root);

function rm(rel) {
  const target = path.join(dist, rel);
  if (!fs.existsSync(target)) return;
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`pruned ${rel}`);
}

if (site.isSubdirectory) {
  for (const rel of ["about", "privacy", "terms", "contact", "404.html", "robots.txt"]) {
    rm(rel);
  }
}

if (site.isTool) {
  rm("feed.xml");
}

if (site.isTool && site.monetization === "Affiliate") {
  rm("help");
}

const headersSrc = path.join(root, "public", "_headers");
const headersDst = path.join(dist, "_headers");
if (fs.existsSync(headersSrc)) {
  fs.copyFileSync(headersSrc, headersDst);
}
