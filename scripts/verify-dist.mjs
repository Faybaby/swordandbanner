import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSiteConfig } from "../src/lib/site-config.mjs";
import { verifySearch } from "./verify-search.mjs";
import { writeBuildAudit } from "./write-build-audit.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const site = loadSiteConfig(root);
const errors = [];

function fail(message) {
  errors.push(message);
}

function read(rel) {
  const file = path.join(dist, rel);
  if (!fs.existsSync(file)) {
    fail(`missing ${rel}`);
    return "";
  }
  return fs.readFileSync(file, "utf8");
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

function readArticles() {
  const dir = path.join(root, "content");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const text = fs.readFileSync(path.join(dir, name), "utf8");
      const fm = text.match(/^---\n([\s\S]*?)\n---/);
      const block = fm ? fm[1] : "";
      const get = (key) => {
        const m = block.match(new RegExp(`^${key}:\\s*(.*)$`, "m"));
        return m ? m[1].trim().replace(/^"|"$/g, "") : "";
      };
      const slug = get("slug");
      const normalized = slug.startsWith("/") ? slug : `/guides/${slug}/`;
      return {
        file: name,
        slug: normalized,
        category: get("category"),
        draft: /draft:\s*true/.test(block),
        body: text.slice(fm ? fm[0].length : 0),
      };
    })
    .filter((article) => !article.draft);
}

const toolMode = site.isTool;
const mixedMode = site.isMixed;
const subdir = site.isSubdirectory;
const articles = toolMode ? [] : readArticles();

const required = toolMode
  ? [
      "index.html",
      "sitemap.xml",
      "search-index.json",
      "favicon.svg",
      "_headers",
      "search/index.html",
      ...(subdir ? [] : ["404.html", "robots.txt"]),
      ...(site.emitLegalPages ? ["about/index.html", "privacy/index.html", "terms/index.html", "contact/index.html"] : []),
      ...(site.monetization === "Affiliate"
        ? []
        : [
            "help/presets/index.html",
            "help/troubleshooting/index.html",
            "help/patch-notes/index.html",
            "help/faq/index.html",
          ]),
    ]
  : [
      "index.html",
      "sitemap.xml",
      "search-index.json",
      "favicon.svg",
      "images/hero.png",
      "_headers",
      "feed.xml",
      "search/index.html",
      ...(subdir ? [] : ["404.html", "robots.txt", "about/index.html", "privacy/index.html", "terms/index.html", "contact/index.html"]),
      ...articles.map((article) => `${article.slug.replace(/^\/+|\/$/g, "")}/index.html`),
      ...site.categories.map((category) => `category/${category.slug}/index.html`),
      "read/index.html",
    ];

for (const rel of required) read(rel);

for (const [rel, size] of [["favicon-96x96.png", 96], ["site-logo-192.png", 192]]) {
  const file = path.join(dist, rel);
  const bytes = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(0);
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      bytes.readUInt32BE(16) !== size || bytes.readUInt32BE(20) !== size) fail(`invalid ${size}×${size} PNG: ${rel}`);
}
const icoPath = path.join(dist, "favicon.ico");
const ico = fs.existsSync(icoPath) ? fs.readFileSync(icoPath) : Buffer.alloc(0);
if (ico.length < 54 || ico.readUInt16LE(2) !== 1 || ico.readUInt16LE(4) !== 3 ||
    ![16,32,48].every((size, i) => ico[6 + 16 * i] === size && ico[7 + 16 * i] === size)) {
  fail("favicon.ico must include square 16/32/48px ICO frames");
}
const homeSearchHead = read("index.html").split("</head>")[0];
if (!homeSearchHead.includes("favicon-96x96.png") || !homeSearchHead.includes("max-image-preview:large")) {
  fail("homepage must advertise the PNG favicon and large image preview");
}
if (mixedMode && !homeSearchHead.includes("/images/hero-keyart.jpg")) {
  fail("mixed homepage must use the correctly typed JPEG share image");
}

const indexJson = read("search-index.json");
if (indexJson) {
  const records = JSON.parse(indexJson);
  const minimumRecords = toolMode ? (site.monetization === "Affiliate" ? 1 : 4) : Math.min(3, articles.length || 3);
  if (!Array.isArray(records) || records.length < minimumRecords) {
    fail(`search-index.json needs at least ${minimumRecords} records`);
  } else {
    if (mixedMode) verifySearch({root,dist,records,prefix:site.pathPrefix || ""});
    for (const record of records) {
      if (!record.title || !record.url || !Array.isArray(record.keywords) || record.keywords.length === 0) {
        fail(`search record is incomplete: ${JSON.stringify(record)}`);
      }
    }
  }
}

if (!subdir) {
  const robots = read("robots.txt");
  if (robots && !robots.includes("Sitemap: https://")) {
    fail("robots.txt is missing the sitemap URL");
  }
}

const sitemap = read("sitemap.xml");
const prefix = site.pathPrefix || "";
const origin = `https://${site.domain}${prefix}`;
const sitemapLocs = toolMode
  ? [
      `${origin}/`,
      ...(site.emitLegalPages ? [`${origin}/about/`, `${origin}/privacy/`] : []),
      ...(site.monetization === "Affiliate" ? [] : [`${origin}/help/faq/`, `${origin}/help/patch-notes/`]),
    ]
  : [
      `${origin}/`,
      ...articles.slice(0, 3).map((article) => `${origin}${article.slug}`),
      ...site.categories.slice(0, 1).map((category) => `${origin}/category/${category.slug}/`),
      ...(site.emitLegalPages ? [`${origin}/about/`, `${origin}/privacy/`, `${origin}/terms/`, `${origin}/contact/`] : []),
    ];
for (const loc of sitemapLocs) {
  if (sitemap && !sitemap.includes(`<loc>${loc}</loc>`)) fail(`sitemap missing ${loc}`);
}

const htmlFiles = walk(dist).filter((file) => file.endsWith(".html"));
if (htmlFiles.length === 0) fail("dist has no HTML");

const forbidden = [
  "https://store.steampowered.com/app/5520870/Carrot_Planet/",
  "https://store.steampowered.com/app/5533940/Carrot_Planet_Demo/",
  "https://gameswithdemos.com/games/carrot-planet/",
  "https://nousername010.itch.io/carrot-planet",
];

function resolveInternal(urlPath) {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (!clean.startsWith("/")) return true;
  let normalized = clean;
  const pathPrefix = site.pathPrefix || "";
  if (pathPrefix && (normalized === pathPrefix || normalized.startsWith(pathPrefix + "/"))) {
    normalized = normalized.slice(pathPrefix.length) || "/";
  }
  if (normalized === "/404" || normalized === "/404/" || normalized === "/404.html") {
    return fs.existsSync(path.join(dist, "404.html"));
  }
  const rel = decodeURIComponent(normalized.replace(/^\/+/, ""));
  const candidates = [
    path.join(dist, rel),
    path.join(dist, rel, "index.html"),
    path.join(dist, `${rel}.html`),
  ];
  if (rel.endsWith("/")) {
    candidates.unshift(path.join(dist, rel, "index.html"));
  }
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

const hrefRe = /\b(?:href|src)="([^"]+)"/g;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(dist, file);
  const isReadingForDisclaimer = rel === "read/index.html" || rel.endsWith("/read/index.html");
  if (!isReadingForDisclaimer && !html.includes("All trademarks belong to their respective owners.")) {
    fail(`${rel} is missing the footer disclaimer`);
  }
  if (!html.includes("<h1")) fail(`${rel} is missing an h1`);
  const h1s = html.match(/<h1[\s>]/g) || [];
  const isReadingPage = rel === "read/index.html" || rel.endsWith("/read/index.html");
  if (isReadingPage) {
    if (h1s.length < 1) fail(`${rel} is missing an h1`);
  } else if (h1s.length !== 1) {
    fail(`${rel} has ${h1s.length} h1 elements`);
  }

  for (const match of html.matchAll(hrefRe)) {
    const value = match[1];
    if (value.startsWith("/") && !value.startsWith("//")) {
      if (!resolveInternal(value)) fail(`${rel} has a broken internal link ${value}`);
    }
  }
  if (site.forbidSteamStoreLinks) {
    for (const url of forbidden) {
      if (html.includes(`href="${url}"`) || html.includes(`href='${url}'`)) {
        fail(`${rel} contains forbidden outbound link ${url}`);
      }
    }
  }
}

if (!toolMode) {
  for (const category of site.categories) {
    const html = read(`category/${category.slug}/index.html`);
    if (html && !(html.includes("/guides/") || html.includes("/tools/") || html.includes("/settings/"))) {
      fail(`category/${category.slug} has no article links`);
    }
  }
}

const sampleArticle = articles[0];
const sampleHtml = sampleArticle
  ? read(`${sampleArticle.slug.replace(/^\/+|\/$/g, "")}/index.html`)
  : "";
if (sampleHtml) {
  for (const token of ["Quick Answer", "FAQPage", "BreadcrumbList", "Article", "max-image-preview:large"]) {
    if (!sampleHtml.includes(token)) fail(`sample guide missing ${token}`);
  }
  if (sampleArticle.body.includes("### Step") && !sampleHtml.includes("HowTo")) {
    fail("sample guide with steps missing HowTo");
  }
  for (const slot of ["article-after-hero-image", "article-after-faq", "article-sidebar-below-toc"]) {
    if (!sampleHtml.includes(`data-ad-slot="${slot}"`) && !sampleHtml.includes(`<!-- Ad Slot: ${slot} -->`)) {
      fail(`sample guide missing ad slot ${slot}`);
    }
  }
  const beforeStep = sampleHtml.indexOf('id="step-by-step-guide"');
  const qaEnd = sampleHtml.indexOf('aria-label="Quick answer"');
  if (beforeStep > 0 && qaEnd > 0 && /<!-- Ad Slot|data-ad-slot=/.test(sampleHtml.slice(qaEnd, beforeStep).replace(/article-after-hero-image/g, ""))) {
    const seg = sampleHtml.slice(qaEnd, beforeStep);
    const slots = (seg.match(/data-ad-slot="[^"]+"|<!-- Ad Slot: [^>]+ -->/g) || []).filter((x) => !x.includes("article-after-hero-image"));
    if (slots.length) fail(`unexpected ad slot before Step-by-Step Guide: ${slots.join(", ")}`);
  }
  const title = sampleHtml.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  if (title.length > 60) fail(`sample <title> is ${title.length} characters`);
  const desc = sampleHtml.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  if (desc.length === 0 || desc.length > 160) fail(`sample meta description length is ${desc.length}`);
  if (!sampleHtml.includes('rel="canonical"')) fail("sample missing canonical");
  if (!sampleHtml.includes('property="og:title"')) fail("sample missing Open Graph title");
  if (!sampleHtml.includes('name="twitter:card" content="summary_large_image"')) {
    fail("sample missing Twitter card");
  }
  try {
    const raw = sampleHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    if (!raw) fail("sample missing JSON-LD");
    else JSON.parse(raw);
  } catch (error) {
    fail(`sample JSON-LD did not parse: ${error.message}`);
  }
}

const home = read("index.html");
if (home && !toolMode) {
  if (!home.includes("SearchAction")) fail("home JSON-LD is missing SearchAction");
  if (!home.includes("WebSite")) fail("home JSON-LD is missing WebSite");
  if (!home.includes("ItemList")) fail("home JSON-LD is missing ItemList");
  if (!home.includes("Organization")) fail("home JSON-LD is missing Organization");
  if (!home.includes('rel="preload"') || !home.includes('as="image"')) fail("home missing hero image preload");
  if (!fs.existsSync(path.join(dist, "feed.xml"))) fail("content mode missing feed.xml");
  if (home.includes('<img') && home.includes('/images/hero.png')) {
    if (!home.includes('fetchpriority="high"') || !home.includes('loading="eager"')) {
      fail("home hero image must be eager and high priority");
    }
  }
  if (mixedMode) {
    if (!home.includes('id="tool"')) fail("mixed home missing #tool calculator");
    if (!home.includes("data-payroll-calculator") && !home.includes("data-mixed-checklist")) {
      fail("mixed home missing interactive tool root");
    }
    if (!home.includes("Transparent Data Notice")) fail("mixed home missing Transparent Data Notice");
    const homeNoScript = home.replace(/<script\b[\s\S]*?<\/script>/gi, "");
    const ledgerCount = (homeNoScript.match(/\sdata-ledger-row\b/g) || []).length;
    if (homeNoScript.includes("data-payroll-calculator")) {
      const guide = "guides/troop-pay-payroll-reserve/";
      if (ledgerCount !== 10 || !homeNoScript.includes(guide + "#ledger")) fail("homepage must contain the 10 rates and link to the payroll guide ledger");
      const page = read(guide + "index.html").replace(/<script\b[\s\S]*?<\/script>/gi, "");
      if (!page.includes('id="ledger"') || (page.match(/\sdata-ledger-row\b/g) || []).length !== 10) {
        fail("payroll guide must contain all 10 wage and cost records");
      }
    } else if (!ledgerCount || ledgerCount > 10) fail(`mixed home ledger shows ${ledgerCount} rows`);
  }
}
if (home && toolMode) {
  for (const token of ["WebApplication", "FAQPage", "Organization", "Transparent Data Notice", '"operatingSystem":"Any"', '"price":"0"']) {
    if (!home.includes(token)) fail(`tool home missing ${token}`);
  }
}

for (const html of [sampleHtml, home]) {
  if (!html) continue;
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = match[0];
    const isHero = (tag.includes("/images/hero.png") || tag.includes("/images/hero-keyart.jpg") || tag.includes("/images/hero-day.jpg") || tag.includes("/images/hero-battlefield.jpg") || tag.includes("/images/keyart-capsule.jpg")) && tag.includes('fetchpriority="high"');
    if (isHero) continue;
    if (!tag.includes('loading="lazy"') && tag.includes("src=")) fail(`image is not lazy: ${tag.slice(0, 120)}`);
  }
}

// Production builds must not publish screenshot placeholders.
{
  const htmlFiles = walk(dist).filter((file) => file.endsWith(".html"));
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(dist, file);
    if (html.includes("Screenshot placeholder")) {
      fail(`public HTML contains Screenshot placeholder: ${rel}`);
    }
    if (html.includes("image-todo")) {
      fail(`public HTML contains image-todo placeholder class: ${rel}`);
    }
    if (html.includes("[IMAGE_TODO")) {
      fail(`raw IMAGE_TODO marker leaked into HTML: ${rel}`);
    }
    if (html.includes("截图库")) {
      fail(`public HTML contains screenshot-library todo copy: ${rel}`);
    }
  }
}

if (!subdir && site.emitLegalPages) {
  const about = read("about/index.html");
  if (about && !toolMode && !about.includes("Unofficial Fan-Made Guide Site")) {
    fail("about page must state Unofficial Fan-Made Guide Site");
  }
  if (about && !about.includes("Data verification")) fail("about page must describe data verification");
  if (about && !toolMode) {
    if (!about.includes('/#wage-planner') || !about.includes("/guides/")) {
      fail("about page must link the wage planner and the guides directory");
    }
  }
  const privacy = read("privacy/index.html");
  if (privacy && (!/cookie/i.test(privacy) || !/ad/i.test(privacy))) {
    fail("privacy page must cover cookies and third-party ads");
  }
  if (privacy && /working template/i.test(privacy)) {
    fail("privacy page still contains working-template disclaimer");
  }
  if (privacy && !/Browser storage/i.test(privacy)) {
    fail("privacy page must include Browser storage section");
  }
  if (privacy && !privacy.includes("sword-banner-payroll-calc-v2")) {
    fail("privacy page must name the payroll calculator storage key");
  }
  if (privacy && !privacy.includes("sb-theme")) {
    fail("privacy page must name the theme storage key");
  }
  const terms = read("terms/index.html");
  if (terms && !/DMCA/i.test(terms)) fail("terms page must include the DMCA procedure");
  if (terms && /working template/i.test(terms)) {
    fail("terms page still contains working-template disclaimer");
  }
}

const redirects = read("_redirects");
if (!subdir && redirects) {
  const hasLibrarySlash = /(?:^|\n)\/library\/\s+\/wiki\/\s+301(?:\s|$)/.test(redirects);
  const hasLibraryBare = /(?:^|\n)\/library\s+\/wiki\/\s+301(?:\s|$)/.test(redirects);
  if (!hasLibrarySlash || !hasLibraryBare) {
    fail("_redirects must map /library/ and /library exactly to /wiki/ with 301");
  }
  if (/^\/library\/\*\s+/m.test(redirects)) {
    fail("_redirects must not catch-all /library/* to /");
  }
  if (!redirects.includes("/library/guides/demo-vs-full-game/index.html")) {
    fail("_redirects missing demo-vs-full-game compatibility redirect");
  }
}

if (!toolMode) {
  const readHtml = read("read/index.html");
  if (readHtml) {
    const ids = [...readHtml.matchAll(/\sid=["']([^"']+)["']/gi)].map((m) => m[1]);
    const seen = new Map();
    for (const id of ids) {
      seen.set(id, (seen.get(id) || 0) + 1);
    }
    const dupes = [...seen.entries()].filter(([, n]) => n > 1).map(([id, n]) => `${id}×${n}`);
    if (dupes.length) fail(`read/index.html has duplicate ids: ${dupes.slice(0, 8).join(", ")}`);
  }
}

if (!toolMode) {
  const guidesIndex = read("guides/index.html");
  if (guidesIndex) {
    for (const slug of [
      "/guides/troop-pay-payroll-reserve/",
      "/guides/recruitment-settlement-specialty/",
      "/guides/siege-prep-engines-costs/",
    ]) {
      if (!guidesIndex.includes(`href="${slug}"`)) fail(`guides index missing beginner route ${slug}`);
    }
  }
  const homeHtml = read("index.html");
  if (homeHtml && mixedMode) {
    if (!homeHtml.includes("/guides/siege-prep-engines-costs/")) {
      fail("home calculator missing siege prep guide link");
    }
    if (!homeHtml.includes("/guides/cohesion-food-desertion/")) {
      fail("home calculator missing cohesion guide link");
    }
  }
}

const audit = writeBuildAudit(root, { extraErrors: errors });
if (!audit.ok) {
  console.error(`\nBUILD_AUDIT.md written with FAIL (${audit.errors.length} problem(s)): ${audit.target}`);
  for (const error of audit.errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`verify-dist ok (${htmlFiles.length} HTML files, search index and sitemap checked)`);
console.log(`BUILD_AUDIT.md written (${audit.articleCount} articles, ${audit.todoCount} IMAGE_TODO markers)`);
