import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSiteConfig, themeTokensCss } from "./site-config.mjs";

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface FriendLink {
  name: string;
  url: string;
}

export type SiteMode = "content" | "mixed" | "tool";
export type Monetization = "AdSense" | "Affiliate" | "mixed";

export interface ThemeTokens {
  geometryLanguage: string;
  geometryRationale: string;
  canvas: string;
  surface: string;
  text: string;
  muted: string;
  primaryAccent: string;
  secondaryAccent: string;
  borderSubtle: string;
  borderAccent: string;
  borderWidth: string;
  radiusLg: string;
  radiusMd: string;
  radiusSm: string;
  fontDisplay: string;
  fontBody: string;
  fontMono: string;
  header: string;
  shadow: string;
  onAccent: string;
}

export interface SiteConfig {
  siteName: string;
  domain: string;
  domainPurchase: string;
  domainNote: string;
  primaryKeyword: string;
  gameName: string;
  steamAppId: string;
  steamUrl: string;
  developer: string;
  publisher: string;
  accentColor: string;
  themeMode: "light" | "dark";
  gscVerification: string;
  ga4Id: string;
  showTodoPlaceholders: boolean;
  siteMode: SiteMode;
  routeTag: string;
  pathPrefix: string;
  monetization: Monetization;
  contentMixTarget: string;
  patchLabel: string;
  currentDemoVersion: string;
  lastSiteAuditDate: string;
  friendLinks: FriendLink[];
  categories: Category[];
  themeTokens: ThemeTokens;
  isSubdirectory: boolean;
  emitLegalPages: boolean;
  emitRobots: boolean;
  emit404: boolean;
  isMixed: boolean;
  isTool: boolean;
  isPureWriting: boolean;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const siteConfig = loadSiteConfig(root) as SiteConfig;
export const siteUrl = `https://${siteConfig.domain}`;
export const pathPrefix = siteConfig.pathPrefix || "";

/** Ensure a site-relative path has a trailing slash (except bare files with extensions). */
export function withTrailingSlash(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  const [pathOnly, hash = ""] = pathname.split("#");
  const [clean, query = ""] = pathOnly.split("?");
  if (/\.[a-zA-Z0-9]+$/.test(clean)) {
    return pathname;
  }
  const slashed = clean.endsWith("/") ? clean : `${clean}/`;
  return `${slashed}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

/** Prefix + trailing slash for internal links. */
export function sitePath(pathname: string): string {
  let pathPart = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (pathPrefix) {
    if (pathPart === "/") pathPart = `${pathPrefix}/`;
    else if (!pathPart.startsWith(`${pathPrefix}/`) && pathPart !== pathPrefix) {
      pathPart = `${pathPrefix}${pathPart}`;
    }
  }
  return withTrailingSlash(pathPart);
}

export function absoluteUrl(pathname: string): string {
  if (/^https?:\/\//i.test(pathname)) return pathname;
  const local = sitePath(pathname);
  return new URL(local, `${siteUrl}/`).toString();
}

export function categoryByKey(key: string): Category | undefined {
  return siteConfig.categories.find((category) => category.id === key || category.slug === key);
}

/** Studio name(s) with developer/publisher deduped. */
export function studioAttribution(separator = " or "): string {
  const { developer, publisher } = siteConfig;
  return developer === publisher ? developer : `${developer}${separator}${publisher}`;
}

export function affiliationLine(): string {
  return `Not affiliated with ${studioAttribution()}. All game trademarks belong to their respective owners.`;
}

export function contactEmail(): string {
  return "charminghermione@gmail.com";
}

export function themeCss(): string {
  return themeTokensCss(siteConfig);
}

export function shouldEmitHelperPages(): boolean {
  if (!siteConfig.isTool) return false;
  return siteConfig.monetization === "AdSense" || siteConfig.monetization === "mixed";
}
