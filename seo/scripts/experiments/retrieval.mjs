// Internal topic-routing test. Does not query any AI service.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = path => JSON.parse(fs.readFileSync('seo/'+path+'.json','utf8'));
const answers = read('knowledge/answers');
const passages = new Map(read('mapping/passage-mapping').map(p=>[p.id,p]));
const words = s => new Set(s.toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>w.length>2&&!/^(the|and|for|how|can|what|are|does|from|with|which|there|into|every|that|when|see|this|why|did|where|about|all)$/.test(w)));
function rank(query, useHeading) {
  const tokens = words(query);
  const ranked = answers.map(a=>{
    const terms = words((useHeading ? passages.get(a.passageId).title+' ' : '') + a.directAnswer);
    const common = [...tokens].filter(t=>terms.has(t)).length;
    return {id:a.id, topic:a.topicId, score: common/Math.sqrt(tokens.size*terms.size || 1)};
  }).sort((a,b)=>b.score-a.score || (a.id<b.id?-1:1));
  return ranked[0].score ? ranked[0].topic : null;
}
const used = new Set();
const results = {};
for (const split of ['ai-queries','holdout-queries']) {
  const examples=read('benchmarks/'+split+'/probes');
  const trials=examples.map(([target,query])=>{
    assert(answers.some(a=>a.topicId===target),target);
    assert(!used.has(query)); used.add(query);
    return {query,target,plain:rank(query,false),context:rank(query,true)};
  });
  const count=fn=>trials.filter(fn).length;
  results[split]={n:trials.length,plain:count(r=>r.plain===r.target),context:count(r=>r.context===r.target),
    wins:count(r=>r.plain!==r.target&&r.context===r.target),losses:count(r=>r.plain===r.target&&r.context!==r.target),trials};
}
const report = {experiment:'LOCAL-01',scope:'Top-1 match against one editorial topic per probe. Other relevant topics may exist. Does not score answer accuracy or external citations.',results};
const file='seo/experiments/analysis/local-01.json';
const json=JSON.stringify(report,null,2)+'\n';
if(process.argv.includes('--check')) assert.equal(fs.readFileSync(file,'utf8'),json,'Review and regenerate LOCAL-01');
else fs.writeFileSync(file,json);
for(const [split,{trials,...stats}] of Object.entries(results)) console.log(split,stats);
