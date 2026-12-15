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

export function analyze(input) {
  const {siteUrl,startDate,endDate,dimensions,rows,type='web',scope='overall'} = input ?? {};
  check([origin+'/', 'sc-domain:'+domain].includes(siteUrl),'Wrong Search Console property');
  check(date(startDate) && date(endDate) && startDate<=endDate, 'Invalid startDate or endDate');
  check(type==='web' && ['overall','generativeAi'].includes(scope),'Unsupported search type or scope');
  check(Array.isArray(dimensions) && dimensions.length===2 && dimensions.includes('query') && dimensions.includes('page'),
    'Expected query and page dimensions only');
  check(Array.isArray(rows),'Expected Search Analytics rows');
  const seen = new Set();
  const visible = rows.map((row,i)=>{
    const {keys,clicks,impressions,position,ctr} = row ?? {};
    check(Array.isArray(keys) && keys.length===2 && keys.every(s=>typeof s==='string'&&s.trim()), 'Invalid keys at row '+i);
    const query=keys[dimensions.indexOf('query')], page=keys[dimensions.indexOf('page')];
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
