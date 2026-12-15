import fs from "node:fs";
import { getCollection, type CollectionEntry } from "astro:content";
import { categoryByKey, siteConfig, sitePath } from "./config";

export type Guide = CollectionEntry<"guides">;

const SIMPLE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH_SLUG = /^\/(?:guides|tools|settings)\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

function dateStamp(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

/** Accept either a bare slug or a full public path with trailing slash. */
export function normalizeGuideSlug(slug: string): string {
  const value = String(slug || "").trim();
  if (PATH_SLUG.test(value)) return value;
  if (SIMPLE_SLUG.test(value)) return `/guides/${value}/`;
  throw new Error(`Guide has an invalid slug "${slug}"`);
}

export function guideSectionSlug(guide: Guide): { section: string; leaf: string; path: string } {
  const path = normalizeGuideSlug(guide.data.slug);
  const parts = path.split("/").filter(Boolean);
  return { section: parts[0], leaf: parts[1], path };
}

/** Raw markdown body, without frontmatter, for TOC and schema extraction. */
export function guideMarkdown(guide: Guide): string {
  if (guide.filePath && fs.existsSync(guide.filePath)) {
    const text = fs.readFileSync(guide.filePath, "utf8");
    return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
  }
  return guide.body ?? "";
}

export function guideDate(guide: Guide): string {
  return dateStamp(guide.data.updated_at);
}

/** Updates do not establish first publication. Omit the field when it is unknown. */
export function guidePublishedDate(guide: Guide): string | undefined {
  const value = guide.data.published_at;
  if (!value) return undefined;
  const day = dateStamp(value);
  const timestamp = Date.parse(day);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== day ||
      day > guideDate(guide)) {
    throw new Error(`Invalid published_at for ${guide.data.slug}: ${day}`);
  }
  return day;
}

export function formatGuideDate(guide: Guide): string {
  const [year, month, day] = guideDate(guide).split("-").map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export async function publishedGuides(): Promise<Guide[]> {
  if (siteConfig.isTool) return [];
  const guides = (await getCollection("guides")).filter((guide) => !guide.data.draft);
  const slugs = new Set<string>();
  for (const guide of guides) {
    const path = normalizeGuideSlug(guide.data.slug);
    const { category, seo_title, meta_description } = guide.data;
    if (slugs.has(path)) {
      throw new Error(`Duplicate guide slug "${path}"`);
    }
    slugs.add(path);
    if (!categoryByKey(category)) {
      throw new Error(
        `Guide "${path}" uses unknown category "${category}". Add it to site.config.json.`,
      );
    }
    if (seo_title.length > 60) {
      throw new Error(`seo_title for "${path}" is ${seo_title.length} characters (max 60)`);
    }
    if (meta_description.length > 160) {
      throw new Error(
        `meta_description for "${path}" is ${meta_description.length} characters (hard max 160)`,
      );
    }
  }
  return guides.sort((a, b) => guideDate(b).localeCompare(guideDate(a)) || a.data.title.localeCompare(b.data.title));
}

export function categoryOf(guide: Guide) {
  const category = categoryByKey(guide.data.category);
  if (!category) {
    throw new Error(`Missing category for ${guide.data.slug}`);
  }
  return category;
}

export function guidePath(guide: Guide): string {
  return sitePath(normalizeGuideSlug(guide.data.slug));
}

export function relatedGuides(guide: Guide, all: Guide[], limit = 4): Guide[] {
  const tags = new Set((guide.data.keywords ?? []).map((tag) => tag.toLowerCase()));
  const scored = all
    .filter((item) => normalizeGuideSlug(item.data.slug) !== normalizeGuideSlug(guide.data.slug))
    .map((item) => {
      const sameCategory = item.data.category === guide.data.category ? 2 : 0;
      const shared = (item.data.keywords ?? []).filter((tag) => tags.has(tag.toLowerCase())).length;
      return { item, score: sameCategory + shared };
    })
    .sort((a, b) => b.score - a.score || a.item.data.title.localeCompare(b.item.data.title));
  const preferred = scored.filter((entry) => entry.score > 0).map((entry) => entry.item);
  const fallback = scored.filter((entry) => entry.score === 0).map((entry) => entry.item);
  return [...preferred, ...fallback].slice(0, limit);
}

export interface SearchRecord {
  title: string;
  url: string;
  description: string;
  category: string;
  keywords: string[];
}

export function searchRecords(guides: Guide[]): SearchRecord[] {
  return guides.map((guide) => {
    const category = categoryOf(guide);
    const keywords = [
      guide.data.target_keyword,
      guide.data.title,
      category.name,
      siteConfig.gameName,
      ...(guide.data.keywords ?? []),
    ];
    return {
      title: guide.data.title,
      url: guidePath(guide),
      description: guide.data.description || guide.data.meta_description,
      category: category.name,
      keywords: [...new Set(keywords.map((keyword) => keyword.trim()).filter(Boolean))],
    };
  });
}

export function categoriesWithGuides(guides: Guide[]) {
  return siteConfig.categories
    .map((category) => ({
      category,
      guides: guides.filter((guide) => guide.data.category === category.id || guide.data.category === category.slug),
    }))
    .filter((entry) => entry.guides.length > 0);
}

function contentOrderKey(guide: Guide): string {
  const fromPath = String(guide.filePath ?? "").split(/[\\/]/).pop() ?? "";
  const fromId = String(guide.id ?? "");
  return fromPath || fromId;
}

/** Publish order from content filename prefixes (01…15), for continuous reading mode. */
export async function guidesInContentOrder(): Promise<Guide[]> {
  const guides = await publishedGuides();
  return [...guides].sort((a, b) => {
    const an = contentOrderKey(a);
    const bn = contentOrderKey(b);
    return an.localeCompare(bn, undefined, { numeric: true }) || a.data.title.localeCompare(b.data.title);
  });
}

/** Zero-padded article number for /read/#article-NN anchors. */
export function guideArticleNumber(guide: Guide, ordered: Guide[]): string {
  const index = ordered.findIndex((item) => item.id === guide.id);
  const n = index >= 0 ? index + 1 : 1;
  return String(n).padStart(2, "0");
}

/** Site-internal card / anchor title: drops the repeated "Sword and Banner" prefix. <title>/seo_title are untouched. */
export function cardTitle(title: string): string {
  const stripped = String(title || "")
    .replace(/^\s*Sword\s*(?:and|&)\s*Banner\s*(?:Guide)?\s*[:：\-–—]?\s*/i, "")
    .trim();
  return stripped || String(title || "");
}

/** Category colour token suffix used by category chips. */
export function categoryTone(category: { slug: string }): string {
  const slug = category.slug.toLowerCase();
  return ["economy", "warband", "siege", "reference"].includes(slug) ? slug : "economy";
}
