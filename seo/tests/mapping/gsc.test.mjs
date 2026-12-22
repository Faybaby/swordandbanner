// Synthetic rows only. This test does not read an actual property.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,loadExport} from '../../scripts/reporting/gsc.mjs';
import {fileURLToPath} from 'node:url';
const siteUrl='https://swordandbannerguide.com/';
const fixture={siteUrl,startDate:'2026-01-01',endDate:'2026-01-31',dimensions:['query','page']};
const row=(query,slug='',impressions=10,position=2)=>({keys:[query,siteUrl+slug],impressions,clicks:1,position,ctr:1/impressions});
test('query tokens are independent of the landing path and aggregates use impressions',()=>{
  const report=analyze({...fixture,rows:[row('demo calculator','library/'),row('demo library','',30,6)]});
  assert.equal(report.visibleRows.averagePosition,5);
  assert.equal(report.visibleRows.ctr,0.05);
  assert.equal(report.queryGroups.demo.summary.rows,2);
  assert.equal(report.queryGroups.library.summary.impressions,30);
  assert.equal(report.libraryLanding.queries[0].query,'demo calculator');
  assert.equal(report.queryGroups.calculator.landingPages[0].page,siteUrl+'library/');
});
test('compare normalized candidate queries without treating missing evidence as zero',()=>{
  const q='HOW DO I ESTIMATE DAILY WAGES BEFORE RECRUITING';
  const reverse=r=>({...r,keys:r.keys.toReversed()});
  const run=rows=>analyze({...fixture,dimensions:['page','query'],rows:rows.map(reverse)});
  const matched=rows=>run(rows).candidateComparison.find(c=>c.status!=='not_observed_in_export');
  assert.equal(matched([row(q)]).status,'expected_landing');
  assert.equal(matched([row(q,'library/')]).status,'different_landing');
  assert.equal(matched([row(q),row(q,'library/')]).status,'multiple_landings');
  assert.equal(run([]).visibleRows,null);
  assert.equal(run([row(q,'library/')]).queryGroups.library.summary,null);
});
test('reject invalid exports and repository files',()=>{
  const r=row('demo');
  for (const invalid of [{siteUrl:'https://other.invalid/'},{startDate:'2026-02-29'}, {endDate:'2025-12-30'}, {dimensions:['page']},
    {rows:[r,r]}, {rows:[{...r,keys:['demo','https://swordandbannerguide.com.invalid/']}]},
    {rows:[{...r,ctr:0.9}]},{rows:[{...r,position:null}]},{rows:[{...r,clicks:-1}]}])
    assert.throws(()=>analyze({...fixture,rows:[r],...invalid}));
  assert.throws(()=>loadExport(fileURLToPath(import.meta.url)),/outside/);
});

test('page-only rows preserve historical landings even when no query is visible',()=>{
  const input={...fixture,dimensions:['page']};
  const entry=(path)=>({keys:[siteUrl+path],clicks:1,impressions:3,position:2});
  const rows=['','index.html','library/','missing-example/','read/','?example=1'].map(entry);
  const report=analyze({...input,rows});
  assert.equal(report.pages.length,6);
  assert.equal(report.reviewCount,5);
  assert.equal(report.pages[1].buildCanonical,siteUrl);
  assert.deepEqual(report.pages[1].reasons,['index-file-alias']);
  assert.equal(report.pages[2].configuredRedirect.to,'/wiki/');
  assert.deepEqual(report.pages[3].reasons,['unmapped-path']);
  assert.ok(report.pages[4].reasons.includes('excluded-from-sitemap'));
  assert.deepEqual(report.pages[5].reasons,['query-or-fragment']);
  assert.deepEqual(report.pages.map(p=>p.page),rows.map(r=>r.keys[0]));
  assert.equal(report.queryGroups,undefined);
  assert.throws(()=>analyze({...input,rows:[rows[0],rows[0]]}),/Duplicate/);
  assert.throws(()=>analyze({...input,rows:[row('synthetic')]}),/Invalid keys/);
});
