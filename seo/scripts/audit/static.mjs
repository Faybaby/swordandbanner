// Local regression checks for the Sword and Banner SSG output. Never request a public URL.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import sax from 'sax';
import { load } from 'js-yaml';

const { values: { dist, out } } = parseArgs({ options: {
  dist: { type: 'string', default: 'dist' }, out: { type: 'string', default: 'seo' },
} });
const site = JSON.parse(readFileSync('site.config.json', 'utf8'));
const origin = 'https://' + site.domain;
const ledgerPage = '/guides/troop-pay-payroll-reserve/';
const excluded = new Set(['/read/', '/search/', '/404.html']);
const read = file => readFileSync(join(dist, file), 'utf8');
const save = (group, name, data) => {
  mkdirSync(join(out, group), { recursive: true });
  writeFileSync(join(out, group, name + '.json'), JSON.stringify(data, null, 2) + '\n');
};
function walk(dir = '') {
  return readdirSync(join(dist, dir), { withFileTypes: true }).flatMap(item => {
    const key = dir + item.name;
    return item.isDirectory() ? walk(key + '/') : item.isFile() ? [key] : [];
  });
}
const files = new Set(walk().sort());
const reports = Object.fromEntries(['crawl','indexing','rendering','metadata','schema','accessibility','international']
  .map(key => [key, { scope: 'static-build', origin, issues: [], pages: [] }]));
function issue(group, page, code, detail, severity = 'error') {
  reports[group].issues.push({ severity, page, code, detail });
}
const warn = (...args) => issue(...args, 'warning');
const fileText = name => {
  if (files.has(name)) return read(name);
  issue('crawl', '/' + name, 'missing-file', name);
  return '';
};
const group = (map, key, value) => {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
};
const unique = xs => [...new Set(xs)];
const text = node => {
  if (!node || ['script','style','template','noscript','svg'].includes(node.tagName)) return '';
  if (node.nodeName === '#text') return node.value;
  return (node.childNodes || []).map(text).join(' ').replace(/\s+/gu, ' ').trim();
};
const norm = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const attr = (node, key) => node?.attrs?.find(a => a.name === key)?.value;
function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes || []) yield* elements(child);
}
const validDate = day => {
  const stamp = Date.parse(day);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === day;
};
const pages = new Map();
for (const file of files) {
  if (!file.endsWith('.html')) continue;
  const page = '/' + file.replace(/(^|\/)index\.html$/, '$1');
  const nodes = [...elements(parse(read(file)))];
  const tags = tag => nodes.filter(n => n.tagName === tag);
  const ids = nodes.map(n => attr(n, 'id')).filter(Boolean);
  const idSet = new Set(ids);
  if (idSet.size !== ids.length) issue('accessibility', page, 'duplicate-id', unique(ids.filter((id,i) => ids.indexOf(id) !== i)));
  pages.set(page, { file, nodes, tags, idSet });
}
for (const page of ['/', '/guides/', '/wiki/', '/faq/', ledgerPage, ...excluded]) {
  if (!pages.has(page)) issue('indexing', page, 'missing-core-page', page);
}

// Validate the specific one-file sitemap contract emitted by src/pages/sitemap.xml.ts.
const sitemap = new Map();
const parser = sax.parser(true, { xmlns: true });
const stack = [];
let entry, xmlText = '';
parser.ondoctype = () => { throw Error('Unexpected DOCTYPE'); };
parser.onopentag = tag => {
  if (!stack.length && (tag.local !== 'urlset' || tag.uri !== 'http://www.sitemaps.org/schemas/sitemap/0.9'))
    throw Error('Expected sitemap urlset. Review the audit before switching to a sitemap index.');
  stack.push(tag.name);
  if (tag.name === 'url') entry = {};
  xmlText = '';
};
parser.ontext = s => { xmlText += s; };
parser.onclosetag = name => {
  if (stack.length === 3 && ['loc','lastmod'].includes(name) && entry) {
    if (name in entry) throw Error('Repeated sitemap field ' + name);
    entry[name] = xmlText.trim();
  }
  if (name === 'url') {
    const loc = entry.loc || '';
    if (sitemap.has(loc)) issue('crawl', '/sitemap.xml', 'duplicate-loc', loc);
    if (entry.lastmod && !validDate(entry.lastmod)) issue('crawl', '/sitemap.xml', 'invalid-lastmod', loc);
    const page = loc.slice(origin.length);
    if (!loc.startsWith(origin + '/') || !pages.has(page) || excluded.has(page)) issue('crawl', '/sitemap.xml', 'unexpected-loc', loc);
    sitemap.set(loc, entry.lastmod ?? null);
    entry = null;
  }
  stack.pop();
};
try { parser.write(fileText('sitemap.xml')).close(); }
catch (e) { issue('crawl', '/sitemap.xml', 'invalid-xml', e.message); }
const robots = fileText('robots.txt').split(/\r?\n/).map(s => s.split('#')[0].trim()).filter(Boolean);
if (!robots.includes('Sitemap: ' + origin + '/sitemap.xml')) issue('crawl', '/robots.txt', 'missing-sitemap', robots);
// Pin the reviewed allow-all configuration. Changed groups require review, not a guessed bot verdict.
const rules = robots.filter(s => !/^sitemap:/i.test(s)).map(s => s.toLowerCase().replace(/\s/g, ''));
if (rules.join('|') !== 'user-agent:*|allow:/') issue('crawl', '/robots.txt', 'review-robots-change', robots);
const redirects = fileText('_redirects').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'))
  .map(s => { const [from,to,status] = s.split(/\s+/); return { from,to,status }; });
for (const r of redirects) {
  if (!pages.has(r.to) || !['301','302'].includes(r.status) || r.from.includes('*') || pages.has(r.from) || files.has(r.from.slice(1)))
    issue('crawl', '/_redirects', 'unexpected-redirect', r);
}
for (const [from,to] of [['/library/','/wiki/'],['/library','/wiki/'],['/library/guides/demo-vs-full-game/index.html','/guides/demo-vs-full-game/']]) {
  if (!redirects.some(r => r.from === from && r.to === to && r.status === '301'))
    issue('crawl', '/_redirects', 'missing-legacy-301', from);
}
const headerRules = fileText('_headers').split(/\r?\n/).filter(s => /x-robots-tag:/i.test(s));
if (headerRules.length) issue('indexing', '/_headers', 'review-x-robots-tag-change', headerRules);
Object.assign(reports.crawl, { robots, redirects, sitemapFormat: 'urlset', sitemapEntries: sitemap.size,
  liveChecks: { httpStatus: null, redirectResponses: null, https: null, botAccess: null } });
Object.assign(reports.indexing, { xRobotsTagConfig: headerRules, liveXRobotsTag: null,
  indexedPages: null, note: 'Candidates reflect the site policy and build only. Search engine index status requires external evidence.' });
reports.rendering.note = 'Raw SSG HTML only. Browser rendering, interaction and performance require separate tests.';
reports.accessibility.note = 'Static checks only. Keyboard, screen reader and contrast testing remain separate.';
reports.international.note = 'English only. Additional locales need reciprocal hreflang review.';
reports.schema.note = 'Local JSON-LD structure, references and page alignment. Does not establish rich result eligibility.';

const duplicates = { title: new Map(), description: new Map(), main: new Map() };
const posts = new Map(readdirSync('content').filter(f=>f.endsWith('.md')).map(f=>{
  const meta=load(readFileSync(join('content',f),'utf8').split(/^---\s*$/m)[1]);
  return [meta.slug,meta];
}));
const entities = new Map(), refs = [], schemaMap = [], edges = [], mapping = [], outgoing = new Map(), incoming = new Map();
const resolveUrl = (value, page) => {
  try { return new URL(value, origin + page); } catch { return null; }
};
const internal = (value, page) => {
  if (!value) return null;
  const url = resolveUrl(value, page);
  return url?.origin === origin ? url : null;
};
function checkSchema(page, nodes, main, lang, title, modified, ids) {
  const graph = [];
  for (const script of nodes.filter(n => attr(n, 'type') === 'application/ld+json')) {
    try {
      const obj = JSON.parse(script.childNodes.map(n => n.value).join(''));
      if (obj['@context'] !== 'https://schema.org') throw Error('Expected schema.org context');
      for (const node of obj['@graph'] ?? [obj]) {
        if (!node?.['@type'] || !node['@id']) throw Error('Expected typed node with ID');
        graph.push(node);
      }
    } catch (e) { issue('schema', page, 'json-ld', e.message); }
  }
  const types = graph.map(n => n['@type']);
  const required = page === '/' ? ['WebSite','Organization','ItemList','VideoGame','WebApplication'] :
    /^\/guides\/[^/]+\/$/.test(page) ? ['Article','WebPage','BreadcrumbList'] :
    page === '/wiki/' || page === '/guides/' || page.startsWith('/category/') ? ['CollectionPage','ItemList','BreadcrumbList'] :
    page === '/faq/' ? ['FAQPage','BreadcrumbList'] :
    excluded.has(page) ? [] : ['WebPage'];
  for (const t of required) if (!types.includes(t)) issue('schema', page, 'missing-node', t);
  const visit = (obj, key, links) => {
    if (!obj || typeof obj !== 'object') return;
    if (obj['@id'] && !obj['@type']) {
      refs.push({ page, id: obj['@id'] });
      links[key] = obj['@id'];
    }
    for (const [k,v] of Object.entries(obj)) visit(v, k, links);
  };
  const body = norm(main);
  const present = s => norm(s).length > 0 && body.includes(norm(s));
  // Match the passage itself. Swapping two visible answers must not pass the audit.
  const sections = nodes.filter(n => n.tagName === 'h3' && attr(n, 'id')).map(n => {
    if (n.parentNode.tagName === 'summary' && n.parentNode.parentNode.tagName === 'details') {
      const answer = n.parentNode.parentNode.childNodes.find(child => child.tagName === 'p');
      return { id: attr(n,'id'), heading:norm(text(n)), content:answer ? norm(text(answer)) : '' };
    }
    const siblings = n.parentNode.childNodes;
    const parts = [];
    for (const sibling of siblings.slice(siblings.indexOf(n) + 1)) {
      if (/^h[1-3]$/.test(sibling.tagName)) break;
      parts.push(text(sibling));
    }
    return { id: attr(n, 'id'), heading: norm(text(n)), content: norm(parts.join(' ')) };
  });
  const inSection = (heading, answer, id) => present(heading) && present(answer) && sections.some(s =>
    s.heading === norm(heading) && (!id || s.id === id) && s.content.includes(norm(answer)));
  let faqCount = 0, stepCount = 0;
  const mapped = [];
  const seen = new Set();
  for (const node of graph) {
    const id = node['@id'], type = node['@type'], links = {};
    if (seen.has(id) || (entities.has(id) && entities.get(id) !== JSON.stringify(node)))
      issue('schema', page, 'redefined-entity', id);
    seen.add(id);
    entities.set(id, JSON.stringify(node));
    visit(node, null, links);
    mapped.push({ id, type, links });
    if (node.inLanguage && node.inLanguage !== lang) issue('schema', page, 'language-mismatch', id);
    if (['WebPage','CollectionPage'].includes(type) && node.url !== origin + page)
      issue('schema', page, 'page-url', node.url);
    if (type === 'VideoGame' && (node.name !== site.gameName || node.sameAs !== site.steamUrl))
      issue('schema', page, 'game-identity', id);
    if (type === 'WebApplication' && (node.url !== origin + '/#wage-planner' || !ids.has('wage-planner') || !ids.has('tool') ||
        !present(node.name) || !Array.isArray(node.featureList) || !node.featureList.length || !node.featureList.every(present)))
      issue('schema', page, 'calculator-mismatch', id);
    if (type === 'Article') {
      if (node.headline !== title && !present(node.headline)) issue('schema', page, 'headline-mismatch', node.headline);
      if (node.mainEntityOfPage?.['@id'] !== origin + page + '#webpage') issue('schema', page, 'main-entity', id);
      if (node.dateModified !== modified || modified !== sitemap.get(origin + page) || !validDate(modified))
        issue('schema', page, 'modified-date-mismatch', id);
      const sourceDate = posts.get(page)?.published_at;
      const published = sourceDate instanceof Date ? sourceDate.toISOString().slice(0,10) : sourceDate?.slice(0,10);
      if (node.datePublished !== published)
        issue('schema',page,'publication-source-mismatch','Check published_at in frontmatter');
      if (node.datePublished && (!validDate(node.datePublished) || node.datePublished > node.dateModified))
        issue('schema', page, 'invalid-published-date', id);
    }
    if (type === 'FAQPage') {
      if (!Array.isArray(node.mainEntity) || !node.mainEntity.length) issue('schema', page, 'empty-faq', id);
      else for (const q of node.mainEntity) {
        faqCount++;
        if (q?.['@type'] !== 'Question' || q.acceptedAnswer?.['@type'] !== 'Answer' ||
            !inSection(q.name, q.acceptedAnswer.text))
          issue('schema', page, 'faq-not-in-html', q?.name ?? id);
      }
    }
    if (type === 'HowTo') {
      if (!Array.isArray(node.step) || !node.step.length) issue('schema', page, 'empty-howto', id);
      else for (const [idx,s] of node.step.entries()) {
        stepCount++;
        const target = internal(s?.url, page);
        if (s?.position !== idx+1 || target?.pathname !== page || !ids.has(target.hash.slice(1)) ||
            !inSection(s.name, s.text, target.hash.slice(1))) issue('schema', page, 'step-mismatch', s?.name ?? id);
      }
    }
    if(type==='ItemList' && Array.isArray(node.itemListElement)) {
      const cards=page === '/wiki/' ? nodes.filter(n=>attr(n,'class')==='wiki-entry').map(n=>({
        path:page+'#'+attr(n,'id'), label:text([...elements(n)].find(el=>el.tagName==='h3'))
      })) : nodes.filter(n=>attr(n,'class')?.split(' ').includes('guide-card-title')).map(n=>{
        const anchor=[...elements(n)].find(a=>a.tagName==='a');
        return {path:attr(anchor,'href'),label:text(anchor)};
      });
      const items=node.itemListElement.map(i=>({path:internal(i.url,page)?.pathname + (internal(i.url,page)?.hash || ''),label:i.name}));
      if(items.length!==cards.length) issue('schema',page,'list-size',{cards:cards.length,items:items.length});
      if(items.map(i=>i.path).join('|')!==cards.map(c=>c.path).join('|') && cards.length===items.length)
        issue('schema',page,'list-order','ItemList order differs from cards');
      if(cards.some(c=>items.find(i=>i.path===c.path)?.label!==c.label)) issue('schema',page,'list-label','Review full names versus shortened cards');
    }
    if (['ItemList','BreadcrumbList'].includes(type)) {
      if (!Array.isArray(node.itemListElement)) issue('schema', page, 'invalid-list', id);
      else for (const [idx,item] of node.itemListElement.entries()) {
        const target = internal(item?.url || item?.item, page);
        if (!pages.has(target?.pathname) || item?.position !== idx+1) issue('schema', page, 'list-target', item);
      }
    }
  }
  schemaMap.push({ page, nodes: mapped });
  reports.schema.pages.push({ page, types, faqCount, stepCount });
}

const expectedRates = JSON.parse(readFileSync('data.json', 'utf8')).ledger;
const rateLinks = new Map();
for (const [page, { nodes, tags, idSet, file }] of pages) {
  const candidate = !excluded.has(page);
  const head = [...elements(tags('head')[0])];
  const meta = key => head.filter(n => n.tagName === 'meta' && (attr(n,'name') || attr(n,'property')) === key);
  const value = key => attr(meta(key)[0], 'content');
  const title = text(tags('title').find(n => head.includes(n)));
  const description = value('description');
  const canonicalLinks = head.filter(n => n.tagName === 'link' && attr(n,'rel') === 'canonical');
  const canonical = attr(canonicalLinks[0], 'href');
  const robotsMeta = value('robots') ?? '';
  const directive = /(?:^|[\s,])(noindex|none)(?:[\s,]|$)/i;
  const noindex = [robotsMeta, value('googlebot'), value('bingbot')].some(s => directive.test(s));
  const listed = sitemap.has(origin + page);
  if (listed !== candidate) issue('indexing', page, 'sitemap-policy', { listed, candidate });
  if (meta('robots').length !== 1 || noindex === candidate || /\bnofollow\b/i.test(robotsMeta))
    issue('indexing', page, 'robots-policy', robotsMeta);
  const expectedCanonical = origin + (page === '/404.html' ? '/404/' : page);
  if (canonicalLinks.length !== 1 || (page === '/read/' ?
      !canonical?.startsWith(origin + '/guides/') || !sitemap.has(canonical) : canonical !== expectedCanonical))
    issue('indexing', page, 'canonical-policy', canonical ?? null);
  reports.indexing.pages.push({ page, candidate, canonical, robots: robotsMeta, listed });
  if (!title || head.filter(n => n.tagName === 'title').length !== 1) issue('metadata', page, 'title', title);
  if (!description?.trim() || meta('description').length !== 1) issue('metadata', page, 'description', description ?? null);
  const ogKeys = ['og:title','og:image','og:description','og:type','og:url','twitter:card'];
  for (const k of ogKeys) if (!value(k)) warn('metadata', page, 'missing-social-field', k);
  if (value('og:url') !== canonical) issue('metadata', page, 'og-canonical', value('og:url'));
  const h1 = tags('h1').map(text);
  const modified = value('article:modified_time') ?? null;
  reports.metadata.pages.push({ page, title, description, h1, modified, socialImage: value('og:image') });
  const main = text(tags('main')[0]);
  const digest = createHash('sha256').update(main).digest('hex');
  if (candidate) {
    group(duplicates.title, title, page);
    group(duplicates.description, description, page);
    group(duplicates.main, digest, page);
  }
  const lang = attr(tags('html')[0], 'lang');
  const alternatives = head.filter(n => attr(n,'hreflang')).map(n => ({ lang: attr(n,'hreflang'), href: attr(n,'href') }));
  if (lang !== 'en') issue('international', page, 'language', lang ?? null);
  if (alternatives.length) warn('international', page, 'review-alternate-locales', alternatives);
  reports.international.pages.push({ page, lang, alternatives });
  if (tags('main').length !== 1 || !main || (candidate && main === h1[0])) issue('rendering', page, 'raw-main-content', main.length);
  if (!value('viewport')?.includes('width=device-width')) issue('rendering', page, 'mobile-viewport', value('viewport'));
  const ledgerRows = nodes.filter(n => attr(n, 'data-ledger-row') !== undefined).length;
  if (page === '/' || page === ledgerPage) {
    const section = nodes.find(n => attr(n, 'id') === 'ledger');
    const ledger = section ? [...elements(section)] : [];
    const isTable = n => n.tagName === 'table' && attr(n, 'class')?.split(/\s+/).includes('ledger-table');
    const isFilter = n => attr(n, 'data-ledger-filter') !== undefined;
    if (page === '/') {
      if (!idSet.has('tool') || !ledger.some(n => attr(n, 'data-screen') === 'army'))
        issue('rendering', page, 'missing-static-tool-data', 'Expected planner and Army reference');
      const videos = nodes.find(n => attr(n, 'id') === 'videos');
      const links = videos ? [...elements(videos)].filter(n => n.tagName === 'a').map(n => attr(n, 'href')) : [];
      for (const target of ['@BitrotGames', 'watch?v=xSYbPoh6yCA', 'watch?v=fKeTlLoJf5w', 'watch?v=OxG6sH0TXgE']) {
        if (!links.includes('https://www.youtube.com/' + target)) issue('crawl', page, 'missing-video-link', target);
      }
      if (!ledger.some(n => n.tagName === 'a' && internal(attr(n, 'href'), page)?.href === origin + ledgerPage + '#ledger'))
        issue('crawl', page, 'missing-ledger-link', ledgerPage + '#ledger');
    }
    const table = ledger.find(isTable);
    const rows = table ? [...elements(table)].filter(n => n.tagName === 'tr' && attr(n, 'data-ledger-row') !== undefined) : [];
    const filters = ledger.filter(isFilter).length;
    if (rows.length !== expectedRates.length || ledgerRows !== rows.length || filters !== 1)
      issue('rendering', page, 'missing-static-ledger-data', { rows: rows.length, ledgerRows, filters });
    for (const [i, row] of rows.entries()) {
      const children = [...elements(row)];
      const cells = children.filter(n => n.tagName === 'td').map(text);
      const rate = expectedRates[i];
      if (cells[0] !== rate?.name || cells[2] !== rate?.value)
        issue('rendering', page, 'ledger-data-mismatch', cells);
      const link = children.find(n => n.tagName === 'a');
      const source = internal(attr(link, 'href'), page);
      if (!source?.pathname.startsWith('/guides/') || !source.hash ||
          (rateLinks.has(i) && rateLinks.get(i) !== source.href))
        issue('crawl', page, 'ledger-source-mismatch', { row: i + 1, link: attr(link, 'href') });
      rateLinks.set(i, source?.href);
    }
  }
  reports.rendering.pages.push({ page, mainTextLength: main.length, mainTextSHA256: digest, ledgerRows, scripts: tags('script').length });
  const headings = nodes.filter(n => /^h[1-6]$/.test(n.tagName));
  if (!h1.length || !h1.every(Boolean) || (page !== '/read/' && h1.length !== 1))
    issue('accessibility', page, 'h1-count', h1.length);
  let level = 0;
  for (const h of headings) {
    const next = Number(h.tagName[1]);
    if (next > level+1) issue('accessibility', page, 'heading-skip', { from: level, to: next, heading: text(h) });
    if (!text(h)) warn('accessibility', page, 'empty-heading', h.tagName);
    level = next;
  }
  for (const img of tags('img')) {
    if (attr(img,'alt') == null) issue('accessibility', page, 'missing-alt', attr(img,'src'));
    if (!attr(img,'width') || !attr(img,'height')) warn('rendering', page, 'image-dimensions', attr(img,'src'));
  }
  const aria = ['aria-labelledby','aria-describedby','aria-controls'];
  for (const node of nodes) for (const key of aria) {
    const ref = attr(node,key);
    if (ref) for (const id of ref.trim().split(/\s+/)) if (!idSet.has(id)) issue('accessibility', page, 'aria-idref', { key, id });
  }
  reports.accessibility.pages.push({ page, headings: headings.map(n => n.tagName[1]).join(''), images: tags('img').length,
    ariaReferences: nodes.filter(n => aria.some(k => attr(n, k))).length });
  checkSchema(page, nodes, main, lang, title, modified, idSet);

  const links = new Map(), external = new Set();
  for (const node of nodes) {
    const element = node.tagName;
    const link = element === 'a';
    const raw = attr(node, link || element === 'link' ? 'href' : 'src');
    if (raw === undefined || attr(node,'rel') === 'canonical') continue;
    const url = resolveUrl(raw, page);
    if (!raw || !url || url.protocol === 'javascript:') {
      issue('crawl', page, 'invalid-link', raw);
      continue;
    }
    if (url.origin !== origin) {
      if (url.protocol === 'http:') warn('crawl', page, 'http-url', raw);
      if (link && /^https?:$/.test(url.protocol)) external.add(url.href);
      continue;
    }
    // Same-page fragments are safe even when served on a deep 404. Page paths must start at the root.
    if (link && !/^(?:\/(?!\/)|#)/.test(raw)) issue('crawl', page, 'non-root-internal-link', raw);
    let path, hash;
    try { path = decodeURIComponent(url.pathname); hash = decodeURIComponent(url.hash.slice(1)); }
    catch { issue('crawl', page, 'invalid-url-encoding', raw); continue; }
    const redirect = redirects.find(r => r.from === path);
    if (redirect) warn('crawl', page, 'redirected-link', raw);
    let target = redirect?.to || path;
    // index.html exists on disk but is not the directory URL used by our canonical and sitemap.
    // Preserve the original finding, then check its anchor and count the edge on the real page.
    if (link && target.endsWith('/index.html')) {
      const directory = target.slice(0, -'index.html'.length);
      if (pages.has(directory)) {
        issue('crawl', page, 'noncanonical-index-link', raw);
        target = directory;
      }
    }
    if (!pages.has(target)) {
      if (!files.has(target.slice(1))) issue('crawl', page, 'missing-local-target', raw);
      continue;
    }
    if (hash && !pages.get(target).idSet.has(hash)) issue('crawl', page, 'missing-fragment', raw);
    if (!link) continue;
    if (target !== page) {
      group(outgoing, page, target);
      group(incoming, target, page);
    }
    if (!links.has(target)) links.set(target, { page, target, count: 0, fragments: [], parameters: [], anchors: [] });
    const edge = links.get(target);
    edge.count++;
    if (hash) edge.fragments.push(hash);
    if (url.search) edge.parameters.push(url.search);
    const label = attr(node, 'aria-label') || text(node) || attr([...elements(node)].find(n => n.tagName === 'img'), 'alt');
    if (label) edge.anchors.push(label);
    else warn('accessibility', page, 'unlabelled-anchor', raw);
  }
  for (const e of links.values()) {
    for (const key of ['fragments','parameters','anchors']) {
      if (e[key].length) e[key] = unique(e[key]);
      else delete e[key];
    }
    edges.push(e);
  }
  reports.crawl.pages.push({ page, externalReferences: [...external] });
  mapping.push({ page, file, title, canonical, candidate, lang, modified });
}
for (const { page, id } of refs) if (id.startsWith(origin + '/') && !entities.has(id)) issue('schema', page, 'unresolved-local-id', id);
for (const [field, map] of Object.entries(duplicates)) {
  for (const paths of map.values()) if (paths.size > 1)
    issue('metadata', [...paths][0], 'duplicate-' + field, [...paths], field === 'main' ? 'error' : 'warning');
}
const depth = new Map([['/', 0]]), queue = ['/'];
for (const page of queue) for (const next of outgoing.get(page) ?? []) {
  if (depth.has(next)) continue;
  depth.set(next, depth.get(page) + 1);
  queue.push(next);
}
for (const record of mapping) {
  const { page, candidate } = record;
  record.depth = depth.get(page) ?? null;
  record.incomingPages = incoming.get(page)?.size ?? 0;
  record.outgoingPages = outgoing.get(page)?.size ?? 0;
  if (candidate && !depth.has(page)) issue('crawl', page, 'unreachable-from-home', record.incomingPages);
}
reports.indexing.candidates = mapping.filter(p => p.candidate).length;
reports.crawl.maxCandidateDepth = Math.max(0, ...mapping.filter(p => p.candidate).map(p => p.depth ?? 0));
reports.crawl.internalAnchors = edges.reduce((sum, e) => sum + e.count, 0);
save('mapping', 'page-mapping', mapping);
save('mapping', 'schema-mapping', schemaMap);
save('mapping', 'internal-links', edges);
const all = [];
for (const [key, report] of Object.entries(reports)) {
  const errors = report.issues.filter(i => i.severity === 'error').length;
  report.status = errors ? 'fail' : report.issues.length ? 'review' : 'pass';
  report.summary = { pages: report.pages.length, errors, warnings: report.issues.length - errors };
  save('technical', key + '-audit', report);
  all.push(...report.issues);
}
console.log('Static SEO:', pages.size, 'HTML,', sitemap.size, 'sitemap entries,', all.length, 'findings');
for (const finding of all) console.log(JSON.stringify(finding));
if (all.some(i => i.severity === 'error')) process.exitCode = 1;
