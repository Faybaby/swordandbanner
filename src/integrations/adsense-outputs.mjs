import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adsTxtLine } from "../lib/adsense.mjs";

/**
 * After build:
 * 1. Remove every ad slot (comment marker or rendered unit) from reading mode (/read/),
 *    which stays ad-free.
 * 2. Write dist/ads.txt only when a publisher id is configured; remove a stale one otherwise.
 */
export function adsenseOutputs(options = {}) {
  const pubId = options.pubId || "";
  return {
    name: "adsense-outputs",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const dist = fileURLToPath(dir);
        const readPage = path.join(dist, "read", "index.html");
        if (fs.existsSync(readPage)) {
          let html = fs.readFileSync(readPage, "utf8");
          const before = html;
          html = html.replace(/[ \t]*<!-- Ad Slot(?::[^>]*)? -->\n?/g, "");
          html = html.replace(/<div class="ad-slot[^"]*" data-ad-slot="[^"]*"[\s\S]*?<\/script><\/div>\n?/g, "");
          if (html !== before) fs.writeFileSync(readPage, html);
        }
        const adsTxt = path.join(dist, "ads.txt");
        if (pubId) {
          fs.writeFileSync(adsTxt, `${adsTxtLine(pubId)}\n`);
          console.log(`[adsense] enabled for ${pubId}; wrote ads.txt`);
        } else {
          if (fs.existsSync(adsTxt)) fs.rmSync(adsTxt);
          console.log("[adsense] ADSENSE_PUB_ID empty: ad slots are HTML comment markers only (no render, no height).");
        }
      },
    },
  };
}
