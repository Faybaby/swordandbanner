import fs from "node:fs";
import path from "node:path";

const HEX = /^#(?:[0-9a-fA-F]{6})$/;

/** Canonical route tags from prompt 05 (2026-12-09). Old Mode B aliases map to the same tool behavior. */
export const ROUTE_TAGS = [
  "[纯撰写攻略站]",
  "[工具+撰写混用站]",
  "[母站子目录承接]",
  "[TRIGGER_05 | 轻量工具单页]",
];

export const ROUTE_TAG_ALIASES = {
  "[pure writing / 纯撰写攻略站]": "[纯撰写攻略站]",
  "[TRIGGER_05 | 纯工具单页]": "[TRIGGER_05 | 轻量工具单页]",
  "[TRIGGER_05 | 联机建服单页]": "[TRIGGER_05 | 轻量工具单页]",
};

export const MONETIZATION = ["AdSense", "Affiliate", "mixed"];

const TOKEN_KEYS = [
  "geometryLanguage",
  "geometryRationale",
  "canvas",
  "surface",
  "text",
  "muted",
  "primaryAccent",
  "secondaryAccent",
  "borderSubtle",
  "borderAccent",
  "borderWidth",
  "radiusLg",
  "radiusMd",
  "radiusSm",
  "fontDisplay",
  "fontBody",
  "fontMono",
  "header",
  "shadow",
  "onAccent",
];

/**
 * @param {string} root
 */
export function loadSiteConfig(root) {
  const file = path.join(root, "site.config.json");
  const raw = fs.readFileSync(file, "utf8");
  /** @type {Record<string, any>} */
  const config = JSON.parse(raw);

  const required = [
    "siteName",
    "domain",
    "primaryKeyword",
    "gameName",
    "steamAppId",
    "steamUrl",
    "developer",
    "publisher",
    "accentColor",
    "themeMode",
    "categories",
  ];
  for (const key of required) {
    if (config[key] === undefined || config[key] === null || config[key] === "") {
      throw new Error(`site.config.json is missing "${key}"`);
    }
  }

  if (typeof config.showTodoPlaceholders !== "boolean") {
    config.showTodoPlaceholders = true;
  }
  if (config.gscVerification == null) config.gscVerification = "";
  if (config.ga4Id == null) config.ga4Id = "";
  if (!["content", "mixed", "tool"].includes(config.siteMode)) {
    throw new Error('site.config.json siteMode must be "content", "mixed", or "tool"');
  }

  if (typeof config.routeTag === "string" && ROUTE_TAG_ALIASES[config.routeTag]) {
    config.routeTag = ROUTE_TAG_ALIASES[config.routeTag];
  }
  if (!ROUTE_TAGS.includes(config.routeTag)) {
    throw new Error(`site.config.json routeTag must be one of: ${ROUTE_TAGS.join(" | ")}`);
  }

  if (config.pathPrefix == null) config.pathPrefix = "";
  config.pathPrefix = String(config.pathPrefix).trim();
  if (config.pathPrefix) {
    if (!config.pathPrefix.startsWith("/")) {
      throw new Error('pathPrefix must start with "/" when set');
    }
    config.pathPrefix = config.pathPrefix.replace(/\/$/, "");
  }
  if (config.routeTag === "[母站子目录承接]" && !config.pathPrefix) {
    throw new Error("Subdirectory routeTag requires pathPrefix like /games/<slug>");
  }
  if (config.routeTag !== "[母站子目录承接]" && config.pathPrefix) {
    throw new Error("pathPrefix is only allowed with [母站子目录承接]");
  }

  if (!config.monetization) {
    config.monetization = config.siteMode === "tool" ? "AdSense" : "AdSense";
  }
  if (!MONETIZATION.includes(config.monetization)) {
    throw new Error(`monetization must be one of: ${MONETIZATION.join(" | ")}`);
  }

  if (!Array.isArray(config.friendLinks)) config.friendLinks = [];
  for (const link of config.friendLinks) {
    if (!link || typeof link.name !== "string" || typeof link.url !== "string") {
      throw new Error("Each friendLinks entry needs name and url");
    }
    if (!/^https?:\/\//.test(link.url)) {
      throw new Error(`Friend link "${link.name}" needs an http(s) URL`);
    }
  }
  if (config.domainPurchase == null) config.domainPurchase = "example";
  if (config.domainNote == null) config.domainNote = "";
  if (config.contentMixTarget == null) config.contentMixTarget = "";
  config.patchLabel = config.currentDemoVersion ?? config.patchLabel ?? "";

  if (config.themeMode !== "light" && config.themeMode !== "dark") {
    throw new Error('site.config.json themeMode must be "light" or "dark"');
  }
  if (typeof config.accentColor !== "string" || !HEX.test(config.accentColor)) {
    throw new Error("site.config.json accentColor must be a #RRGGBB hex color");
  }
  if (!config.themeTokens || typeof config.themeTokens !== "object") {
    throw new Error("site.config.json themeTokens is required");
  }
  for (const key of TOKEN_KEYS) {
    if (config.themeTokens[key] == null || String(config.themeTokens[key]).trim() === "") {
      throw new Error(`themeTokens.${key} is required`);
    }
  }
  for (const colorKey of [
    "canvas",
    "surface",
    "text",
    "muted",
    "primaryAccent",
    "secondaryAccent",
    "borderSubtle",
    "borderAccent",
    "onAccent",
  ]) {
    if (!HEX.test(config.themeTokens[colorKey])) {
      throw new Error(`themeTokens.${colorKey} must be #RRGGBB`);
    }
  }
  // Keep accentColor aligned with primaryAccent for favicon / legacy readers.
  config.accentColor = config.themeTokens.primaryAccent;

  if (!Array.isArray(config.categories)) {
    throw new Error("site.config.json categories must be a list");
  }
  if ((config.siteMode === "content" || config.siteMode === "mixed") && config.categories.length === 0) {
    throw new Error("Content/mixed mode needs at least one category");
  }
  for (const category of config.categories) {
    if (!category || typeof category !== "object") {
      throw new Error("Each category needs id, name, and slug");
    }
    for (const key of ["id", "name", "slug"]) {
      if (typeof category[key] !== "string" || !category[key].trim()) {
        throw new Error(`Each category needs a non-empty ${key}`);
      }
    }
  }

  config.domain = String(config.domain).replace(/^https?:\/\//, "").replace(/\/$/, "");
  config.isSubdirectory = config.routeTag === "[母站子目录承接]";
  config.emitLegalPages = !config.isSubdirectory;
  config.emitRobots = !config.isSubdirectory;
  config.emit404 = !config.isSubdirectory;
  config.isMixed = config.siteMode === "mixed" || config.routeTag === "[工具+撰写混用站]";
  config.isTool = config.siteMode === "tool" || config.routeTag === "[TRIGGER_05 | 轻量工具单页]";
  config.isPureWriting = config.routeTag === "[纯撰写攻略站]";
  return config;
}

/**
 * @param {{ gameName?: string, siteName?: string }} config
 */
export function siteInitials(config) {
  const source = String(config.gameName || config.siteName || "Guide").replace(/[^A-Za-z0-9 ]+/g, " ");
  const stopWords = new Set(["and", "of", "the", "a", "an", "in", "on", "for"]);
  const words = source
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean)
    .filter((word, index) => index === 0 || !stopWords.has(word.toLowerCase()));
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (words[0] || "G").slice(0, 2).toUpperCase();
}

/**
 * @param {string} hex
 */
export function textOnAccent(hex) {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return y > 0.62 ? "#082f49" : "#f8fafc";
}

/**
 * Emit dark (default night tokens) and light paper tokens.
 * Light accents are darkened slightly so body links meet WCAG AA on white paper.
 * @param {Record<string, any>} config
 */
export function themeTokensCss(config) {
  const t = config.themeTokens;
  const light = {
    canvas: "#E7DEC8",
    surface: "#F6F0E2",
    text: "#231C16",
    muted: "#635544",
    primaryAccent: "#6B4714", // darkened bronze for AA text/links on parchment
    secondaryAccent: "#8C2318", // wax-seal crimson
    borderSubtle: "#C9B796",
    borderAccent: "#9A6B26", // tarnished bronze for borders/rules only
    header: "rgb(246 240 226 / 0.92)",
    shadow: "0 12px 32px rgba(48, 34, 18, 0.14)",
    onAccent: "#F6F0E2",
    quickAnswerBg: "#F0E4C8",
    quickAnswerBorder: "#8C2318",
    heading: "#231C16",
    surfaceAlt: "#EFE6D3",
    categoryEconomy: "#6B4714",
    categoryWarband: "#5C4E3A",
    categorySiege: "#8C2318",
    categoryReference: "#6B4714",
    statusSafe: "#2F6B3A",
    statusCaution: "#6B4714",
    statusWarning: "#8C2318",
  };
  const block = (prefix, tokens, extras = {}) => `${prefix}{
--bg-canvas:${tokens.canvas};
--bg-surface:${tokens.surface};
--text-main:${tokens.text};
--text-muted:${tokens.muted};
--accent-primary:${tokens.primaryAccent};
--accent-secondary:${tokens.secondaryAccent};
--border-subtle:${tokens.borderSubtle};
--border-accent:${tokens.borderAccent};
--border-width:${t.borderWidth};
--radius-lg:${t.radiusLg};
--radius-md:${t.radiusMd};
--radius-sm:${t.radiusSm};
--font-display:${t.fontDisplay};
--font-body:${t.fontBody};
--font-mono:${t.fontMono};
--header-bg:${tokens.header};
--shadow:${tokens.shadow};
--on-accent:${tokens.onAccent};
--text-heading:${tokens.heading || tokens.text};
--bg-surface-alt:${tokens.surfaceAlt || tokens.surface};
--bg-inset:${tokens.surfaceAlt || tokens.surface};
--cat-economy:${tokens.categoryEconomy || tokens.primaryAccent};
--cat-warband:${tokens.categoryWarband || tokens.secondaryAccent};
--cat-siege:${tokens.categorySiege || tokens.secondaryAccent};
--cat-reference:${tokens.categoryReference || tokens.primaryAccent};
--status-safe:${tokens.statusSafe || "#4ade80"};
--status-caution:${tokens.statusCaution || tokens.primaryAccent};
--status-warning:${tokens.statusWarning || "#f87171"};
--bg:${tokens.canvas};
--bg-elevated:${tokens.surface};
--text:${tokens.text};
--muted:${tokens.muted};
--border:${tokens.borderSubtle};
--accent:${tokens.primaryAccent};
--header:${tokens.header};
--qa-bg:${extras.quickAnswerBg || "color-mix(in srgb, var(--accent-primary) 5%, var(--bg-surface))"};
--qa-border:${extras.quickAnswerBorder || tokens.primaryAccent};
}`;
  return [
    block(":root, html[data-theme=\"dark\"]", t, { quickAnswerBg: "color-mix(in srgb, var(--bg-surface) 95%, var(--accent-primary))", quickAnswerBorder: t.primaryAccent }),
    block("html[data-theme=\"light\"]", light, light),
  ].join("");
}
