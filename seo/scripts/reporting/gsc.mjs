// Local analysis only. Never send exports to a server or write them to the repository.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fs.realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
const domain = JSON.parse(fs.readFileSync(path.join(repo,'site.config.json'),'utf8')).domain;
const origin = 'https://' + domain;
const candidates = JSON.parse(fs.readFileSync(path.join(repo,'seo/knowledge/queries.json'),'utf8'));
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/&/g,' and ').replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim();
const check = (valid, msg) => { if (!valid) throw new Error(msg); };
function date(value) {
  const d = new Date(value);
  return typeof value === 'string' && Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
}

function summary(rows) {
  if (!rows.length) return null;
  let clicks = 0, impressions = 0, weighted = 0;
  for (const row of rows) {
    impressions += row.impressions;
    clicks += row.clicks;
    weighted += row.position * row.impressions;
  }
  return {rows:rows.length, clicks, impressions, ctr:clicks/impressions, averagePosition:weighted/impressions};
}
function grouped(rows, field) {
  const buckets = new Map();
  for (const row of rows) {
    const key = row[field];
    if (!buckets.has(key)) buckets.set(key,[]);
    buckets.get(key).push(row);
  }
  return [...buckets].map(([value,items]) => ({[field]: value,...summary(items)})).sort((a,b)=>b.impressions-a.impressions);
}

// Page-only data includes traffic for which the search terms may be unavailable.
// Compare each exact URL with the reviewed build without attributing or pooling clicks.
function reviewPages(rows) {
  const load = file => JSON.parse(fs.readFileSync(path.join(repo,'seo',file),'utf8'));
  const routes = new Map(load('mapping/page-mapping.json').map(route => [route.page,route]));
  const redirects = new Map(load('technical/crawl-audit.json').redirects.map(r => [r.from,r]));
  return rows.map(({page,pathname,clicks,impressions,position}) => {
    const url = new URL(page);
    const route = routes.get(pathname) ?? routes.get(pathname.replace(/\/index\.html$/, '/'));
    const redirect = redirects.get(pathname);
    const reasons = [];
    if (url.origin !== origin) reasons.push('other-origin');
    if (url.search || url.hash) reasons.push('query-or-fragment');
    if (redirect) reasons.push('configured-redirect');
    if (!route && !redirect) reasons.push('unmapped-path');
    if (route && pathname !== route.page) reasons.push('index-file-alias');
    if (route && !route.candidate) reasons.push('excluded-from-sitemap');
    if (route && route.canonical !== origin + route.page) reasons.push('different-canonical');
    return {page,clicks,impressions,position,reasons,
      buildCanonical:route?.canonical ?? null,configuredRedirect:redirect ?? null};
  });
}

export function analyze(input) {
  const {siteUrl,startDate,endDate,dimensions,rows,type='web',scope='overall'} = input ?? {};
  check([origin+'/', 'sc-domain:'+domain].includes(siteUrl),'Wrong Search Console property');
  check(date(startDate) && date(endDate) && startDate<=endDate, 'Invalid startDate or endDate');
  check(type==='web' && ['overall','generativeAi'].includes(scope),'Unsupported search type or scope');
  const pagesOnly = Array.isArray(dimensions) && dimensions.length===1 && dimensions[0]==='page';
  check(pagesOnly || (Array.isArray(dimensions) && dimensions.length===2 && dimensions.includes('query') && dimensions.includes('page')),
    'Expected page or query and page dimensions');
  check(Array.isArray(rows),'Expected Search Analytics rows');
  const seen = new Set();
  const visible = rows.map((row,i)=>{
    const {keys,clicks,impressions,position,ctr} = row ?? {};
    check(Array.isArray(keys) && keys.length===dimensions.length && keys.every(s=>typeof s==='string'&&s.trim()), 'Invalid keys at row '+i);
    const query=pagesOnly?'':keys[dimensions.indexOf('query')], page=keys[dimensions.indexOf('page')];
    let url;
    try { url=new URL(page); } catch { throw new Error('Malformed page at row '+i); }
    check(['https:','http:'].includes(url.protocol) && !url.username && !url.password && !url.port &&
      (siteUrl===origin+'/' ? url.origin===origin : [domain,'www.'+domain].includes(url.hostname)), 'Page outside property at row '+i);
    check(Number.isSafeInteger(clicks) && clicks>=0 && Number.isSafeInteger(impressions) && impressions>0 &&
      clicks<=impressions && Number.isFinite(position) && position>=1 &&
      (ctr===undefined || (Number.isFinite(ctr) && ctr>=0 && ctr<=1 && Math.abs(ctr-clicks/impressions)<1e-5)),
    'Invalid metrics at row '+i);
    const pair=JSON.stringify([query,page]);
    check(!seen.has(pair),'Duplicate query/page at row '+i);
    seen.add(pair);
    return {query,page,clicks,impressions,position,normalized:normalize(query),pathname:url.pathname};
  });
  if (pagesOnly) {
    const pages=reviewPages(visible);
    return {siteUrl,startDate,endDate,type,scope,dimensions,
      limitation:'Page observations only. No inferred search terms, live routing or Google-selected canonical. Review before deployment.',
      reviewCount:pages.filter(row=>row.reasons.length).length,pages};
  }
  const groups = {};
  for (const token of ['calculator','demo','library']) {
    const selected=visible.filter(r=>r.normalized.split(' ').includes(token));
    groups[token]={summary:summary(selected),landingPages:grouped(selected,'page'),queries:grouped(selected,'query')};
  }
  const legacy=visible.filter(r=>/^\/library\/?$/.test(r.pathname));
  const mapped = candidates.map(({id,query,page,normalized})=>{
    const selected=visible.filter(r=>r.normalized===normalized);
    const expected=page ? origin+page : null;
    const pages=grouped(selected,'page');
    const status=!pages.length?'not_observed_in_export':!expected?'unmapped_demand':
      !pages.some(p=>p.page===expected)?'different_landing':pages.length>1?'multiple_landings':'expected_landing';
    return {id,query,expected,status,summary:summary(selected),landingPages:pages};
  });
  const known=new Set(candidates.map(c=>c.normalized));
  return {siteUrl,startDate,endDate,type,scope,source:'user_supplied_search_analytics_rows',
    limitation:'Exported query/page rows only. Tokens overlap. Absence is not evidence of zero demand.',
    visibleRows:summary(visible),queryGroups:groups,
    libraryLanding:{summary:summary(legacy),queries:grouped(legacy,'query')},candidateComparison:mapped,
    unmatchedQueries:grouped(visible.filter(r=>!known.has(r.normalized)),'query'),
    queryPageRows:visible.map(({query,page,impressions,clicks,position})=>({query,page,impressions,clicks,position,ctr:clicks/impressions}))};
}

export function loadExport(file) {
  check(file,'Usage: node seo/scripts/reporting/gsc.mjs /private/path/export.json');
  const source=fs.realpathSync(file);
  const inputPath=path.relative(repo,source);
  check((inputPath.startsWith('..'+path.sep) || path.isAbsolute(inputPath)) && fs.statSync(source).isFile(),
    'Input must be a private file outside the repository');
  let input;
  try { input=JSON.parse(fs.readFileSync(source,'utf8')); } catch { throw new Error('Cannot parse private export'); }
  return analyze(input);
}
if (process.argv[1] && fs.realpathSync(process.argv[1])===fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(loadExport(process.argv[2]),null,2)); }
  catch(error) { console.error(error.message); process.exitCode=1; }
}
