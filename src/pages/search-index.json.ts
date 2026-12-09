import fs from "node:fs";
import path from "node:path";
import type { APIRoute } from "astro";
import { siteConfig, sitePath } from "../lib/config";
import { publishedGuides, searchRecords } from "../lib/guides";

export const GET: APIRoute = async () => {
  if (siteConfig.isTool) {
    const file = path.join(process.cwd(), "profiles/mode-b-tool/data.json");
    const data = JSON.parse(fs.readFileSync(file, "utf8")) as { core_keywords?: string[] };
    const keywords = data.core_keywords ?? [siteConfig.primaryKeyword];
    const rows =
      siteConfig.monetization === "Affiliate"
        ? [["Compare AFK Throne Gear", "/", "Side-by-side gear text compare and rune board"]]
        : [
            ["Compare AFK Throne Gear", "/", "Side-by-side gear text compare and rune board"],
            ["AFK Throne Compare Presets", "/help/presets/", "Empty presets for Crude, Mythic, and rank 12"],
            ["AFK Throne Compare Troubleshooting", "/help/troubleshooting/", "Demo reset, login, and missing formulas"],
            ["AFK Throne Patch Notes Status", "/help/patch-notes/", "No published patch notes"],
            ["AFK Throne Gear FAQ", "/help/faq/", "Store-backed answers"],
          ];
    const records = rows.map(([title, url, description]) => ({
      title,
      url: sitePath(url),
      description,
      category: "Tool",
      keywords: [title, ...keywords],
    }));
    return new Response(JSON.stringify(records), {
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const records = searchRecords(await publishedGuides());
  return new Response(JSON.stringify(records), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};
