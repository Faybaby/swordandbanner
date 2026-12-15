import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {score} from '../../scripts/reporting/geo.mjs';
const bench=JSON.parse(fs.readFileSync('seo/geo/query-benchmark.json'));
const sample={platform:bench.platforms[0],locale:'en-US',runId:'synthetic',evidence:'test fixture',webEnabled:true,queryId:bench.prompts[0].queryId,recordedAt:'2026-01-01T00:00:00Z'};
test('unknown metrics stay null, similar names are not citations',()=>{
  const {groups}=score([{...sample,citations:['https://swordandbannerguide.com.example.org/'],mentioned:true},
   {...sample,runId:'two',citations:['https://swordandbannerguide.com/#tool']},{...sample,runId:'three'}]);
  const m=groups[0].metrics;
  assert.equal(m.mentioned.rate,1);assert.equal(m.cited.rate,0.5);assert.equal(m.cited.observed,2);
  assert.equal(m.accurate.rate,null);assert.equal(m.retrieved.rate,null);assert.equal(m.recommended.rate,null);
  assert.throws(()=>score([sample,sample]));assert.throws(()=>score([{...sample,accurate:true}]));
});
