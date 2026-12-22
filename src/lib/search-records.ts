import fs from "node:fs";
import path from "node:path";
import { siteConfig, sitePath, categoryByKey } from "./config";
import type { Guide } from "./guides";

export interface SearchRecord {
  title: string;
  url: string;
  description: string;
  category: string;
  keywords: string[];
}

export function searchRecords(guides: Guide[]): SearchRecord[] {
  return guides.map((guide) => {
    const category = categoryByKey(guide.data.category)!;
    const keywords = [
      guide.data.target_keyword,
      guide.data.title,
      category.name,
      siteConfig.gameName,
      ...(guide.data.keywords ?? []),
    ];
    return {
      title: guide.data.title,
      url: sitePath(guide.data.slug),
      description: guide.data.description || guide.data.meta_description,
      category: category.name,
      keywords: [...new Set(keywords.map((keyword) => keyword.trim()).filter(Boolean))],
    };
  });
}

export function toolRecords() {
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
    return records;
}
