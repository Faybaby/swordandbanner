import fs from "node:fs";
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSiteConfig, siteInitials, textOnAccent } from "../src/lib/site-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = loadSiteConfig(root);
const initials = siteInitials(site);
const ink = textOnAccent(site.accentColor);

// Minimal shield crest (no letters) — matches the header brand mark.
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="${initials}">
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
const source = sharp(Buffer.from(svg), { density: 432 });
const render = (size) => source.clone().resize(size, size).png().toBuffer();
const [icon, logo, ...frames] = await Promise.all([96, 192, 16, 32, 48].map(render));
fs.writeFileSync(path.join(root, "public", "favicon-96x96.png"), icon);
fs.writeFileSync(path.join(root, "public", "site-logo-192.png"), logo);

// Write a standard ICONDIR with three PNG frames, all using the same shield art.
const directory = Buffer.alloc(6 + 16 * frames.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(frames.length, 4);
let offset = directory.length;
for (const [index, size] of [16, 32, 48].entries()) {
  const entry = 6 + index * 16;
  directory[entry] = directory[entry + 1] = size;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(frames[index].length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += frames[index].length;
}
fs.writeFileSync(path.join(root, "public", "favicon.ico"), Buffer.concat([directory, ...frames]));
console.log(`favicon and logo → ${initials} shield crest on ${site.accentColor}`);
