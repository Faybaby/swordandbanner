import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSiteConfig, siteInitials, textOnAccent } from "../src/lib/site-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = loadSiteConfig(root);
const initials = siteInitials(site);
const ink = textOnAccent(site.accentColor);

// Minimal shield crest (no letters) — matches the header brand mark.
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${initials}">
  <rect width="32" height="32" rx="6" fill="${site.accentColor}"/>
  <g fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 3.8 26 7.2v7.6c0 6.4-4.2 10.9-10 13.4C10.2 25.7 6 21.2 6 14.8V7.2Z"/>
    <path d="M16 9v10.6"/>
    <path d="M12.9 12.6h6.2"/>
    <path d="M14.6 21.3h2.8"/>
  </g>
</svg>
`;

const target = path.join(root, "public", "favicon.svg");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, svg);
console.log(`favicon.svg → ${initials} shield crest on ${site.accentColor}`);
