import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync('seo/'+p+'.json','utf8'));
const emit=(name,value)=>{
  const file='seo/geo/'+name+'.json',body=JSON.stringify(value,null,2)+'\n';
  if(process.argv.includes('--check')) assert(fs.readFileSync(file,'utf8')===body,'Refresh '+file);
  else fs.writeFileSync(file,body);
};
const rows=read('knowledge/queries'), answers=new Map(read('knowledge/answers').map(a=>[a.id,a]));
const platforms=read('config/platforms');
const prompts=rows.map(q=>{
  const a=answers.get(q.answerId);
  assert.equal(!!a,q.status!=='gap');
  return {queryId:q.id,prompt:'In the Steam game Sword & Banner by Bitrot Games, '+q.query[0].toLowerCase()+q.query.slice(1),
    topic:q.topicId, origin:q.origin, reference:a?.sourceUrl??null, answerId:q.answerId, evaluation:q.status==='gap'?'Check for uncertainty. Verify any new claim independently.':
    q.status==='freshness_review'?'Check latest primary sources before grading.':'Review against the stated Demo build and primary evidence.'};
});
emit('query-benchmark',{language:'en',platforms,observedRuns:null,policy:'Fresh session per question with web enabled. No target URL in prompt. Candidate prompts are not traffic. Keep platform, locale and observation windows separate.',prompts});
const robots=fs.readFileSync('dist/robots.txt','utf8').split('\n').map(s=>s.split('#')[0].trim()).filter(s=>s&&!/^sitemap:/i.test(s)).join('|');
assert.equal(robots,'User-agent: *|Allow: /','Review changed rule groups');
emit('crawler-audit',{scope:'Built policy only. Actual visits, CDN responses and search inclusion require separate evidence.',
  agents:read('config/crawlers').map(a=>({...a,policy:'allowed by wildcard',verifiedVisits:null,discovery:null,indexed:null}))});
