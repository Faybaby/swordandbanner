// Private manual evaluations. No bot, API, scraping, prompts sent or writes.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const repo=fs.realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const bench=JSON.parse(fs.readFileSync(path.join(repo,'seo/geo/query-benchmark.json')));
const host='swordandbannerguide.com';
export function score(rows) {
  assert(Array.isArray(rows),'Supply an array of independent observations');
  const groups=new Map(),ids=new Set();
  for (const r of rows) {
    assert(typeof r.runId==='string'&&r.runId.trim()&&!ids.has(r.runId),'Missing or repeated run ID');
    ids.add(r.runId);
    assert(bench.platforms.includes(r.platform)&&bench.prompts.some(p=>p.queryId===r.queryId),'Unknown platform or prompt');
    assert(r.webEnabled===true&&typeof r.locale==='string'&&r.locale.trim()&&typeof r.evidence==='string'&&r.evidence.trim(),'Log locale and a private evidence reference for a web-enabled run');
    assert(typeof r.recordedAt==='string'&&/^\d{4}-\d\d-\d\dT.*Z$/.test(r.recordedAt)&&Number.isFinite(Date.parse(r.recordedAt)));
    const key=JSON.stringify([r.platform,r.locale,r.recordedAt.slice(0,10)]);
    if(!groups.has(key)) groups.set(key,{platform:r.platform,locale:r.locale,day:r.recordedAt.slice(0,10),runs:0,metrics:{}});
    const group=groups.get(key); group.runs++;
    let cited=null;
    if(r.citations!=null) {
      assert(Array.isArray(r.citations));
      const urls=r.citations.map(s=>new URL(s));
      assert(urls.every(u=>['http:','https:'].includes(u.protocol)));
      cited=urls.some(u=>[host,'www.'+host].includes(u.hostname));
    }
    if(r.accurate!=null) assert(typeof r.factCheck==='string'&&r.factCheck.trim(),'Accuracy grading requires independent evidence');
    for(const [k,v] of Object.entries({cited,mentioned:r.mentioned,recommended:r.recommended,retrieved:r.retrieved,accurate:r.accurate})){
      const m=group.metrics[k]??={positive:0,observed:0,rate:null};
      if(v==null)continue;
      assert(typeof v==='boolean'); m.observed++; m.positive+=Number(v); m.rate=m.positive/m.observed;
    }
  }
  return {scope:'Observed samples only. Unknown fields excluded separately. No conclusions about crawl, indexing, referral traffic or conversions.',groups:[...groups.values()]};
}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===fileURLToPath(import.meta.url)) {
  const raw=fs.realpathSync(process.argv[2]);
  assert(path.relative(repo,raw).startsWith('..'+path.sep),'Keep observation files outside the repository');
  console.log(JSON.stringify(score(JSON.parse(fs.readFileSync(raw))),null,2));
}
