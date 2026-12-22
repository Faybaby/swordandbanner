import fs from "node:fs";
import path from "node:path";
import { loadSiteConfig } from "../src/lib/site-config.mjs";

const TODO_RE = /\[IMAGE_TODO:\s*([^\]]+)\]/g;
const TIME_RE = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/;

/**
 * @param {string} root
 * @param {{ extraErrors?: string[] }} [options]
 */
export function writeBuildAudit(root, options = {}) {
  const extraErrors = options.extraErrors ?? [];
  const dist = path.join(root, "dist");
  const site = loadSiteConfig(root);
  /** @type {string[]} */
  const errors = [];

  const toolMode = site.isTool;
  const mixedMode = site.isMixed;
  const articles = readArticles(root);
  const published = articles.filter((article) => !article.draft);
  const todos = readImageTodos(root);
  const links = scanInternalLinks(dist, site.pathPrefix || "");
  const orphans = findOrphans(dist, site);
  const slash = checkTrailingSlash(dist, site);
  const categories = toolMode ? [] : scanCategories(site, published, dist);
  const schemas = toolMode ? [] : published.map((article) => readInjectedSchema(dist, article, site.pathPrefix || ""));
  const pageSchemas = collectPageSchemas(dist);
  const titles = collectTitles(dist, toolMode);
  const metaLens = collectMetaLengths(dist);
  const ledgerRows = countLedgerRows(dist);
  const homeWords = countHomeWords(dist);
  const guideWords = toolMode ? countGuideWords(dist) : null;
  const dataInventory = toolMode || mixedMode ? readDataInventory(root, mixedMode) : null;
  const headersOk = fs.existsSync(path.join(dist, "_headers"));
  const feedOk = toolMode ? !fs.existsSync(path.join(dist, "feed.xml")) : fs.existsSync(path.join(dist, "feed.xml"));
  const imgCheck = checkImages(dist);
  const tokenCheck = checkThemeTokenUsage(dist);
  const noindexCheck = checkNoindex(dist, site);
  const sitemapCheck = checkSitemap(dist, site);

  for (const link of links.broken) errors.push(`${link.file} → broken internal link ${link.href}`);
  for (const orphan of orphans) errors.push(`orphan page with no inbound link: ${orphan}`);
  for (const issue of slash.issues) errors.push(issue);
  for (const category of categories) if (!category.ok) errors.push(category.detail);
  for (const schema of schemas) if (!schema.ok) errors.push(schema.detail);
  for (const page of pageSchemas) if (!page.ok) errors.push(page.detail);
  for (const title of titles) if (!title.ok) errors.push(`${title.file} title failed CTR check: ${title.reason} (${title.text})`);
  if (ledgerRows > 10) errors.push(`largest ledger shows ${ledgerRows} rows (maximum 10 per page)`);
  if (!headersOk) errors.push("dist/_headers missing");
  if (!feedOk) errors.push(toolMode ? "tool mode should not keep feed.xml" : "Mode A missing feed.xml");
  for (const issue of imgCheck.issues) errors.push(issue);
  for (const issue of tokenCheck.issues) errors.push(issue);
  for (const issue of noindexCheck.issues) errors.push(issue);
  for (const issue of sitemapCheck.issues) errors.push(issue);

  if (toolMode) {
    const home = pageSchemas.find((page) => page.file === "index.html");
    if (!home?.types.includes("WebApplication")) errors.push("tool homepage JSON-LD is missing WebApplication");
    if (!home?.types.includes("FAQPage")) errors.push("tool homepage JSON-LD is missing FAQPage");
    if (!home?.types.includes("Organization")) errors.push("tool homepage JSON-LD is missing Organization");
    if (home && !home.hasFreeOffer) errors.push("WebApplication missing free offers price 0");
    if (home && !home.hasOsAny) errors.push('WebApplication operatingSystem should be "Any"');
    if (fs.existsSync(path.join(dist, "guides")) || fs.existsSync(path.join(dist, "category"))) {
      errors.push("tool mode built guide or category pages");
    }
  } else {
    const home = pageSchemas.find((page) => page.file === "index.html");
    for (const need of ["WebSite", "Organization", "ItemList"]) {
      if (!home?.types.includes(need)) errors.push(`content homepage JSON-LD missing ${need}`);
    }
  }

  if (site.isSubdirectory) {
    for (const rel of ["about", "privacy", "terms", "contact", "404.html", "robots.txt"]) {
      if (fs.existsSync(path.join(dist, rel))) errors.push(`subdirectory mode should not emit ${rel}`);
    }
  }

  const checks = [
    {
      id: 1,
      name: "Dead links (anchors + assets)",
      pass: links.broken.length === 0,
      detail: `${links.checked} checked, ${links.broken.length} broken`,
    },
    {
      id: 2,
      name: "Orphan pages",
      pass: orphans.length === 0,
      detail: orphans.length ? orphans.join(", ") : "every published HTML page has >=1 inbound link",
    },
    {
      id: 3,
      name: "Trailing slash consistency",
      pass: slash.issues.length === 0,
      detail: slash.issues.length ? slash.issues.join("; ") : "canonical, sitemap, and internal links use trailing slash",
    },
    {
      id: 4,
      name: "Blank categories / empty tool modules",
      pass: categories.every((c) => c.ok) && !(mixedMode && ledgerRows === 0),
      detail: toolMode
        ? "tool mode has no categories"
        : mixedMode
          ? `categories ok; ledger rows=${ledgerRows}`
          : categories.map((c) => `${c.name}:${c.ok ? "ok" : "fail"}`).join(", ") || "none",
    },
    {
      id: 5,
      name: "Schema parse + WebApplication free offers",
      pass:
        pageSchemas.every((p) => p.ok) &&
        schemas.every((s) => s.ok) &&
        (!toolMode || (pageSchemas.find((p) => p.file === "index.html")?.hasFreeOffer && pageSchemas.find((p) => p.file === "index.html")?.hasOsAny)),
      detail: `pages=${pageSchemas.length}, article schemas=${schemas.length}`,
    },
    {
      id: 6,
      name: "404/search noindex and sitemap exclusion",
      pass: noindexCheck.issues.length === 0 && sitemapCheck.issues.length === 0,
      detail: [...noindexCheck.issues, ...sitemapCheck.issues].join("; ") || "ok",
    },
    {
      id: 7,
      name: "Largest ledger and homepage word count",
      pass: ledgerRows <= 10 && homeWords >= 40,
      detail: `ledgerRows=${ledgerRows}, homepageWords≈${homeWords}${guideWords ? `, toolGuideWords=${guideWords.total}` : ""}`,
    },
    {
      id: 8,
      name: "Mobile/perf (img attrs, _headers)",
      pass: headersOk && imgCheck.issues.length === 0,
      detail: `_headers=${headersOk}; ${imgCheck.detail}`,
    },
    {
      id: 9,
      name: "Visual themeTokens consistency",
      pass: tokenCheck.issues.length === 0,
      detail: tokenCheck.detail,
    },
  ];

  for (const check of checks) {
    if (!check.pass) errors.push(`CHECK ${check.id} FAIL: ${check.name} — ${check.detail}`);
  }

  const allErrors = [...extraErrors, ...errors];
  // Deduplicate
  const uniq = [...new Set(allErrors)];
  const ok = uniq.length === 0 && checks.every((c) => c.pass);
  const builtAt = new Date().toISOString();
  const markdown = renderAudit({
    ok,
    builtAt,
    site,
    articles,
    schemas,
    pageSchemas,
    titles,
    metaLens,
    ledgerRows,
    homeWords,
    guideWords,
    dataInventory,
    toolMode,
    mixedMode,
    todos,
    links,
    categories,
    checks,
    feedOk,
    headersOk,
    errors: uniq,
  });

  const target = path.join(root, "BUILD_AUDIT.md");
  fs.writeFileSync(target, markdown);
  return { ok, errors: uniq, target, articleCount: published.length, todoCount: todos.length, checks };
}

function readArticles(root) {
  const dir = path.join(root, "content");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const raw = fs.readFileSync(path.join(dir, name), "utf8");
      const fm = parseFrontmatter(raw);
      return {
        file: name,
        draft: Boolean(fm.draft),
        slug: String(fm.slug || ""),
        title: String(fm.title || ""),
        category: String(fm.category || ""),
        seo_title: String(fm.seo_title || ""),
        meta_description: String(fm.meta_description || ""),
        updated_at: String(fm.updated_at || ""),
        published_at: String(fm.published_at || ""),
      };
    });
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value === "true") out[key] = true;
    else if (value === "false") out[key] = false;
    else out[key] = value.replace(/^"|"$/g, "");
  }
  return out;
}

function readImageTodos(root) {
  const dir = path.join(root, "content");
  /** @type {Array<{file:string,timestamp:string,snippet:string}>} */
  const todos = [];
  if (!fs.existsSync(dir)) return todos;
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith(".md"))) {
    const raw = fs.readFileSync(path.join(dir, name), "utf8");
    for (const match of raw.matchAll(TODO_RE)) {
      const snippet = match[1].trim();
      const time = snippet.match(TIME_RE)?.[1] || "";
      todos.push({ file: name, timestamp: time, snippet });
    }
  }
  return todos;
}

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function htmlFiles(dist) {
  return walk(dist).filter((file) => file.endsWith(".html"));
}

function resolveInternal(dist, urlPath, pathPrefix) {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (!clean.startsWith("/")) return true;
  let relPath = clean;
  if (pathPrefix && (relPath === pathPrefix || relPath.startsWith(`${pathPrefix}/`))) {
    relPath = relPath.slice(pathPrefix.length) || "/";
  }
  if (relPath === "/404" || relPath === "/404/" || relPath === "/404.html") {
    return fs.existsSync(path.join(dist, "404.html"));
  }
  const rel = decodeURIComponent(relPath.replace(/^\/+/, ""));
  const candidates = [
    path.join(dist, rel),
    path.join(dist, rel, "index.html"),
    path.join(dist, `${rel}.html`),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

function scanInternalLinks(dist, pathPrefix) {
  const files = htmlFiles(dist);
  const broken = [];
  let checked = 0;
  const hrefRe = /\b(?:href|src)="([^"]+)"/g;
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(dist, file);
    for (const match of html.matchAll(hrefRe)) {
      const value = match[1];
      if (!value.startsWith("/") || value.startsWith("//")) continue;
      if (value.startsWith("/#") || value === "#") continue;
      checked += 1;
      // Anchors on same-site pages: check path portion exists; hash presence OK
      if (!resolveInternal(dist, value, pathPrefix)) {
        broken.push({ file: rel, href: value });
      }
    }
  }
  return { files: files.length, checked, broken };
}

function pageKeyFromFile(rel) {
  if (rel === "index.html") return "/";
  if (rel === "404.html") return "/404/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"/index.html".length)}/`;
  if (rel.endsWith(".html")) return `/${rel.slice(0, -5)}/`;
  return `/${rel}`;
}

function findOrphans(dist, site) {
  const files = htmlFiles(dist);
  /** @type {Set<string>} */
  const inbound = new Set();
  const hrefRe = /\bhref="([^"]+)"/g;
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    for (const match of html.matchAll(hrefRe)) {
      const value = match[1].split("#")[0].split("?")[0];
      if (!value.startsWith("/") || value.startsWith("//")) continue;
      let key = value;
      if (site.pathPrefix && (key === site.pathPrefix || key.startsWith(`${site.pathPrefix}/`))) {
        key = key.slice(site.pathPrefix.length) || "/";
      }
      if (!key.endsWith("/") && !/\.[a-z0-9]+$/i.test(key)) key += "/";
      inbound.add(key);
    }
  }
  // Seed known hubs
  inbound.add("/");
  const orphans = [];
  for (const file of files) {
    const rel = path.relative(dist, file);
    if (rel === "404.html") continue; // linked rarely; noindex utility
    const key = pageKeyFromFile(rel);
    if (!inbound.has(key) && key !== "/") orphans.push(rel);
  }
  return orphans;
}

function checkTrailingSlash(dist, site) {
  const issues = [];
  const files = htmlFiles(dist);
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(dist, file);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    if (canonical && !canonical.endsWith("/") && !/\.[a-z0-9]+$/i.test(canonical)) {
      issues.push(`${rel} canonical lacks trailing slash: ${canonical}`);
    }
    const og = html.match(/property="og:url" content="([^"]+)"/)?.[1];
    if (og && canonical && og !== canonical) {
      issues.push(`${rel} og:url != canonical`);
    }
    for (const match of html.matchAll(/\bhref="(\/[^"#?]+)"/g)) {
      const href = match[1];
      if (/\.[a-z0-9]+$/i.test(href)) continue;
      if (href.includes("/#")) continue;
      if (!href.endsWith("/")) issues.push(`${rel} internal link missing trailing slash: ${href}`);
    }
  }
  const sitemap = path.join(dist, "sitemap.xml");
  if (fs.existsSync(sitemap)) {
    const xml = fs.readFileSync(sitemap, "utf8");
    for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const loc = match[1];
      if (!loc.endsWith("/") && !loc.endsWith(".xml")) {
        issues.push(`sitemap loc missing trailing slash: ${loc}`);
      }
    }
  }
  return { issues };
}

function scanCategories(site, published, dist) {
  return (site.categories || []).map((category) => {
    const count = published.filter((a) => a.category === category.id || a.category === category.slug).length;
    const page = path.join(dist, "category", category.slug, "index.html");
    const exists = fs.existsSync(page);
    let ok = true;
    let detail = "";
    if (count === 0 && exists) {
      ok = false;
      detail = `blank category page emitted for ${category.slug}`;
    } else if (count > 0 && !exists) {
      ok = false;
      detail = `missing category page for ${category.slug}`;
    } else if (count > 0 && exists) {
      const html = fs.readFileSync(page, "utf8");
      if (!(html.includes("/guides/") || html.includes("/tools/") || html.includes("/settings/"))) {
        ok = false;
        detail = `category ${category.slug} has no article links`;
      }
    }
    return { name: category.name, slug: category.slug, count, exists, ok, detail: detail || "ok" };
  });
}

function extractJsonLd(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  return blocks;
}

function collectPageSchemas(dist) {
  return htmlFiles(dist).map((file) => {
    const rel = path.relative(dist, file);
    const html = fs.readFileSync(file, "utf8");
    const blocks = extractJsonLd(html);
    /** @type {string[]} */
    const types = [];
    let ok = true;
    let detail = "ok";
    let hasFreeOffer = false;
    let hasOsAny = false;
    try {
      for (const block of blocks) {
        const data = JSON.parse(block);
        const graph = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
        for (const node of graph) {
          const t = node["@type"];
          if (Array.isArray(t)) types.push(...t);
          else if (t) types.push(t);
          if (t === "WebApplication" || (Array.isArray(t) && t.includes("WebApplication"))) {
            if (node.offers?.price === "0" || node.offers?.price === 0) hasFreeOffer = true;
            if (node.operatingSystem === "Any") hasOsAny = true;
          }
        }
      }
    } catch (error) {
      ok = false;
      detail = `JSON-LD parse error: ${error.message}`;
    }
    return { file: rel, ok, detail, types, hasFreeOffer, hasOsAny };
  });
}

function readInjectedSchema(dist, article, pathPrefix) {
  const slugPath = String(article.slug || "").startsWith("/")
    ? String(article.slug).replace(/^\/+|\/+$/g, "")
    : path.join("guides", article.slug);
  const file = path.join(dist, slugPath, "index.html");
  if (!fs.existsSync(file)) return { ok: false, detail: `missing built guide ${article.slug}`, types: [] };
  const html = fs.readFileSync(file, "utf8");
  try {
    const blocks = extractJsonLd(html);
    const types = [];
    for (const block of blocks) {
      const data = JSON.parse(block);
      const graph = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
      for (const node of graph) {
        const t = node["@type"];
        if (Array.isArray(t)) types.push(...t);
        else if (t) types.push(t);
      }
    }
    const need = ["Article", "BreadcrumbList", "WebPage"];
    const missing = need.filter((t) => !types.includes(t));
    if (missing.length) return { ok: false, detail: `${article.slug} missing ${missing.join(",")}`, types };
    if (!html.includes("dateModified") && !types.includes("Article")) {
      return { ok: false, detail: `${article.slug} missing dateModified signal`, types };
    }
    return { ok: true, detail: "ok", types };
  } catch (error) {
    return { ok: false, detail: `${article.slug} schema parse fail: ${error.message}`, types: [] };
  }
}

function collectTitles(dist, toolMode) {
  return htmlFiles(dist).map((file) => {
    const rel = path.relative(dist, file);
    const html = fs.readFileSync(file, "utf8");
    const text = html.match(/<title>([^<]*)<\/title>/)?.[1] || "";
    let ok = true;
    let reason = "ok";
    if (rel === "404.html" || rel.startsWith("search/")) {
      return { file: rel, text, ok: true, reason };
    }
    if (!/\b(20\d{2}|Guide|Guides|Wiki|Calculator|Compare|Checklist|Presets|FAQ|Patch|Troubleshoot|About|Privacy|Terms|Contact|Settings|Money|Beginner)\b/i.test(text)) {
      ok = false;
      reason = "missing year or action/tool bait";
    }
    if (/\bWiki\b|\bDatabase\b/i.test(text) && !/\b(20\d{2}|Guide|Compare|Calculator|Troops|Mechanics)/i.test(text)) {
      ok = false;
      reason = "dry Wiki/Database title";
    }
    return { file: rel, text, ok, reason };
  });
}

function collectMetaLengths(dist) {
  return htmlFiles(dist).map((file) => {
    const rel = path.relative(dist, file);
    const html = fs.readFileSync(file, "utf8");
    const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] || "";
    const len = desc.length;
    const inRange = len >= 145 && len <= 158;
    return { file: rel, len, inRange, desc };
  });
}

function countLedgerRows(dist) {
  // The homepage and payroll guide share one set of rates. Check the per-page limit.
  const candidates = [
    path.join(dist, "index.html"),
    path.join(dist, "guides", "troop-pay-payroll-reserve", "index.html"),
    path.join(dist, "tools", "upgrade-machine-unlock-checklist", "index.html"),
  ];
  let largest = 0;
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, "utf8");
    const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/g, " ");
    largest = Math.max(largest, (withoutScripts.match(/\sdata-ledger-row\b/g) || []).length);
  }
  return largest;
}

function countHomeWords(dist) {
  const home = path.join(dist, "index.html");
  if (!fs.existsSync(home)) return 0;
  const html = fs.readFileSync(home, "utf8");
  const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] || html;
  const text = main.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

function countGuideWords(dist) {
  const files = ["index.html", "help/presets/index.html", "help/troubleshooting/index.html", "help/patch-notes/index.html", "help/faq/index.html"];
  let total = 0;
  const per = [];
  for (const rel of files) {
    const file = path.join(dist, rel);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, "utf8");
    const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] || "";
    const cleaned = main
      .replace(/<form[\s\S]*?<\/form>/g, " ")
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<[^>]+>/g, " ");
    const words = cleaned.split(/\s+/).filter(Boolean).length;
    total += words;
    per.push({ file: rel, words });
  }
  return { total, per };
}

function readDataInventory(root, mixedMode) {
  const candidates = mixedMode
    ? [
        path.join(root, "profiles", "carrot-planet-mixed", "data.json"),
        path.join(root, "data.json"),
        path.join(root, "profiles", "mode-a-mixed", "data.json"),
      ]
    : [
        path.join(root, "profiles", "mode-b-tool", "data.json"),
        path.join(root, "data.json"),
      ];
  const file = candidates.find((candidate) => fs.existsSync(candidate));
  if (!file) return null;
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return {
    file: path.relative(root, file),
    keys: Object.keys(data),
    demo: Boolean(data.demo),
    checklist: Array.isArray(data.checklist) ? data.checklist.length : undefined,
    ledger: Array.isArray(data.ledger) ? data.ledger.length : undefined,
  };
}

function checkImages(dist) {
  const issues = [];
  let checked = 0;
  for (const file of htmlFiles(dist)) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(dist, file);
    for (const tag of html.matchAll(/<img\b[^>]*>/g)) {
      checked += 1;
      const img = tag[0];
      if (!/\bwidth=/.test(img) || !/\bheight=/.test(img)) issues.push(`${rel} img missing width/height: ${img.slice(0, 80)}`);
      if (!/\balt=/.test(img)) issues.push(`${rel} img missing alt`);
      const isHero = /fetchpriority="high"/.test(img);
      if (!isHero && !/loading="lazy"/.test(img)) issues.push(`${rel} non-hero img missing lazy`);
      if (!/decoding=/.test(img)) issues.push(`${rel} img missing decoding`);
    }
  }
  return { issues, detail: `${checked} images checked, ${issues.length} issues` };
}

function checkThemeTokenUsage(dist) {
  const issues = [];
  let hits = 0;
  const banned = [];
  for (const file of htmlFiles(dist)) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(dist, file);
    if (html.includes("--radius-lg") || html.includes("var(--radius") || html.includes("border-radius:var(--radius") || html.includes("border-radius: var(--radius")) {
      hits += 1;
    }
    // Detect hardcoded rounded utility classes that bypass tokens
    for (const bad of ["rounded-2xl", "rounded-xl", "rounded-full", "rounded-lg", "rounded-md"]) {
      if (html.includes(bad)) banned.push(`${rel} contains ${bad}`);
    }
    if (/border-radius:\s*\d+(?:px|rem)/.test(html) && !/border-radius:\s*var\(--radius/.test(html)) {
      // inline style with numeric radius outside tokens
      const m = html.match(/border-radius:\s*\d+(?:px|rem)/g) || [];
      for (const item of m) banned.push(`${rel} hardcoded ${item}`);
    }
  }
  // CSS bundle check
  const cssFiles = walk(dist).filter((f) => f.endsWith(".css"));
  let cssHasTokens = false;
  for (const css of cssFiles) {
    const text = fs.readFileSync(css, "utf8");
    if (text.includes("--radius-lg") || text.includes("var(--radius-lg)")) cssHasTokens = true;
    if (/border-radius:\s*999px/.test(text) || /border-radius:\s*1rem/.test(text) || /border-radius:\s*\.9rem/.test(text)) {
      issues.push(`css still has mixed hardcoded radii in ${path.relative(dist, css)}`);
    }
  }
  if (!cssHasTokens) {
    // tokens may only be inline in :root from BaseLayout
    const home = path.join(dist, "index.html");
    if (fs.existsSync(home) && fs.readFileSync(home, "utf8").includes("--radius-lg")) cssHasTokens = true;
  }
  if (!cssHasTokens) issues.push("theme token CSS variables not found in dist");
  for (const b of banned) issues.push(b);
  return {
    issues,
    detail: cssHasTokens
      ? `token vars present; ${banned.length} hardcoded radius class hits`
      : "token vars missing",
  };
}

function checkNoindex(dist, site) {
  const issues = [];
  const search = path.join(dist, "search", "index.html");
  if (fs.existsSync(search)) {
    const html = fs.readFileSync(search, "utf8");
    if (!/content="noindex,\s*follow"/.test(html)) issues.push("search page missing noindex,follow");
  }
  const notFound = path.join(dist, "404.html");
  if (fs.existsSync(notFound)) {
    const html = fs.readFileSync(notFound, "utf8");
    if (!/content="noindex,\s*follow"/.test(html)) issues.push("404 missing noindex,follow");
  } else if (!site.isSubdirectory) {
    issues.push("404.html missing");
  }
  return { issues };
}

function checkSitemap(dist, site) {
  const issues = [];
  const file = path.join(dist, "sitemap.xml");
  if (!fs.existsSync(file)) {
    issues.push("sitemap.xml missing");
    return { issues };
  }
  const xml = fs.readFileSync(file, "utf8");
  if (!xml.includes("xmlns:image=")) issues.push("sitemap missing image namespace");
  if (xml.includes("/search")) issues.push("sitemap should exclude search");
  if (xml.includes("/404")) issues.push("sitemap should exclude 404");
  return { issues };
}

function renderAudit(report) {
  const checkRows = report.checks
    .map((c) => `| ${c.id} | ${c.name} | ${c.pass ? "PASS" : "FAIL"} | ${c.detail.replace(/\|/g, "/")} |`)
    .join("\n");
  const articleRows =
    report.articles
      .map((a) => `| ${a.file} | ${a.slug || ""} | ${a.draft ? "draft" : "published"} | ${a.updated_at} |`)
      .join("\n") || "| (none) | | | |";
  const todoRows =
    report.todos.map((t) => `| ${t.file} | ${t.timestamp || "-"} | ${t.snippet.replace(/\|/g, "/")} |`).join("\n") ||
    "| (none) | | |";
  const schemaTypes = [...new Set(report.pageSchemas.flatMap((p) => p.types))].join(", ") || "(none)";
  const metaOutside = report.metaLens.filter((m) => !m.inRange && !m.file.includes("404") && !m.file.startsWith("search/"));
  const metaLines =
    metaOutside
      .map((m) => `- \`${m.file}\`: ${m.len} chars (target 145–158)`)
      .join("\n") || "- All audited descriptions are inside 145–158, or only utility pages fall outside.";
  const tokens = report.site.themeTokens || {};
  const tokenList = Object.entries(tokens)
    .map(([k, v]) => `- **${k}**: \`${String(v).replace(/\|/g, "/")}\``)
    .join("\n");
  const problems = report.errors.length ? report.errors.map((e) => `- ${e}`).join("\n") : "- none";
  const dataBlock = report.dataInventory
    ? `## Data inventory\n\n- File: \`${report.dataInventory.file}\`\n- Keys: ${report.dataInventory.keys.join(", ")}\n- Demo flag: ${report.dataInventory.demo}\n`
    : "";

  return `# BUILD_AUDIT

- **Result**: ${report.ok ? "PASS" : "FAIL"}
- **Built at (UTC)**: ${report.builtAt}
- **Route tag**: ${report.site.routeTag}
- **siteMode**: ${report.site.siteMode}
- **Domain**: ${report.site.domain}
- **pathPrefix**: \`${report.site.pathPrefix || "(none)"}\`
- **Monetization**: ${report.site.monetization}
- **Content mix target**: ${report.site.contentMixTarget || "(n/a)"}
- **showTodoPlaceholders**: ${report.site.showTodoPlaceholders}
- **feed.xml**: ${report.feedOk ? "ok" : "missing/unexpected"}
- **_headers**: ${report.headersOk ? "present" : "missing"}

## themeTokens

${tokenList}

## 9 hard checks

| # | Check | Result | Detail |
| --- | --- | --- | --- |
${checkRows}

## Parsed Markdown / JSON inventory

| File | Slug | Status | updated_at |
| --- | --- | --- | --- |
${articleRows}

${dataBlock}
## JSON-LD @graph types seen

${schemaTypes}

## CTR titles

| File | Title | Result | Why |
| --- | --- | --- | --- |
${report.titles.map((t) => `| ${t.file} | ${t.text.replace(/\|/g, "/")} | ${t.ok ? "PASS" : "FAIL"} | ${t.reason} |`).join("\n")}

## Meta description lengths (honest)

Target band is **145–158** characters. Outside the band is reported, not silently padded.

${metaLines}

## Homepage dilution

- Largest ledger (\`data-ledger-row\`): **${report.ledgerRows}** (max 10 per page)
- Homepage word estimate: **${report.homeWords}**
${report.guideWords ? `- Tool guide words (homepage + helpers, form removed): **${report.guideWords.total}**\n` : ""}

## IMAGE_TODO

${report.todos.length} marker(s) in \`content/\`.

| File | Timestamp | Snippet |
| --- | --- | --- |
${todoRows}

## Internal links

- HTML files: ${report.links.files}
- Root-relative links checked: ${report.links.checked}
- Broken: ${report.links.broken.length}

## Problems

${problems}
`;
}
