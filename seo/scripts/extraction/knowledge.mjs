// Run after the Astro build. Nothing here is shipped to the browser.
// The phrases below are editorial hypotheses. They never stand in for GSC data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import { load } from 'js-yaml';

const read = path => fs.readFileSync(path, 'utf8');
const cfg = JSON.parse(read('site.config.json'));
const data = JSON.parse(read('data.json'));
const origin = 'https://' + cfg.domain;
const ledgerPage = '/guides/troop-pay-payroll-reserve/';
const hash = value => createHash('sha256').update(value).digest('hex');
const norm = value => value.normalize('NFKC').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
const unique = rows => [...new Set(rows)];
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const hasClass = name => node => attr(node,'class')?.split(/\s+/).includes(name);
const tag = name => node => node.tagName === name;
const byId = id => node => attr(node, 'id') === id;
const all = (node, test) => [...(test(node) ? [node] : []), ...(node.childNodes || []).flatMap(child => all(child, test))];
function one(node, test, title) {
  const matches = all(node, test);
  assert.equal(matches.length, 1, 'Expected a unique component: ' + title);
  return matches[0];
}
function text(node) {
  if (node.nodeName === '#text') return node.value;
  if (['style', 'script', 'svg'].includes(node.tagName)) return '';
  return (node.childNodes || []).map(text).join('').replace(/\s+/g, ' ');
}
const plain = node => text(node).trim();
const graph = {};
const list = key => graph[key] ??= [];
const add = (key, row) => { list(key).push(row); return row; };
const K = (key, row) => add('knowledge/' + key, row);
const M = (key, row) => add('mapping/' + key + '-mapping', row);
const rel = (subject, predicate, object, sourceId) =>
  K('entity-relationships',{id: [subject,predicate,object].join(':'), subject, predicate, object, sourceId});

const intentTypes = {
  informational: 'Look up a mechanic or rule', functional: 'Calculate or filter',
  temporal: 'Check a version or date', situational: 'Solve a specific in-game problem',
  comparative: 'Choose between options', navigational: 'Find an in-game menu or destination',
  exploratory: 'Explore available strategies', commercial: 'Evaluate a purchase',
  transactional: 'Complete a purchase or signup', local: 'Find a real-world local service'
};
for (const [id, need] of Object.entries(intentTypes)) K('intents',{id,need});
K('entities', {id:'game', name:cfg.gameName, type:'VideoGame', steamAppId:cfg.steamAppId});
K('entities', {id:'demo', name:cfg.gameName + ' Demo', type:'Demo', steamAppId:cfg.demoAppId});
K('sources',{id:'config',file:'site.config.json',url:cfg.steamUrl,scope:'Project metadata. Store status requires a live check.'});
rel('demo','demoOf','game','config');
K('sources',{id:'planner',file:'data.json',template:'src/components/MixedTool.astro',url:origin+'/#wage-planner',
  scope:'Published planner and historical Demo inputs. User-entered estimates are not measured game constants.'});
K('sources',{id:'ledger',file:'data.json',template:'src/components/TroopLedger.astro',url:origin+ledgerPage+'#ledger',
  scope:'Published wage and cost rows for the historical Demo.'});
K('datasets',{id:'wage-ledger',sourceId:'ledger',version:data.version.label,
  ledger:data.ledger.map(({name,value,source})=>({name,value,source})),parameters:data.formulas,formulas:data.calculator.formulas,
  verificationStatus:'site_snapshot_only', digest:hash(read('data.json'))});
K('synonyms',{id:'brand',terms:[cfg.gameName,'Sword & Banner'],scope:'brand spelling'});
K('synonyms',{id:'pay',terms:['troop pay','wages','daily payroll','Pay: X/d'],scope:'related in a payroll query, not interchangeable numerical inputs'});
K('synonyms',{id:'planner',terms:['calculator','planner'],scope:'tool discovery'});
K('synonyms',{id:'recruit',terms:['recruit','hire'],scope:'finding troops'});

// One primary intent per query. Repeated topics are allowed on supporting pages.
const plans = {
  'troop-pay-payroll-reserve':['situational','How much silver should I keep for wages after hiring troops?', 'payroll reserve','Wages','Silver'],
  'cohesion-food-desertion':['situational','How can I stop my warband deserting at night?', 'cohesion','Cohesion','Food'],
  'early-silver-jobs-ransoms':['exploratory','Which jobs and ransoms can fund my first warband?', 'early silver','Jobs','Prisoners'],
  'recruitment-settlement-specialty':['navigational','Where can I check the units available in a settlement?', 'recruitment','Settlement Recruits','Knight'],
  'siege-prep-engines-costs':['comparative','What are the two siege workshop prices in the demo?', 'siege costs','Catapult','Mantlet'],
  'garrison-limits':['informational','How many troops can I station in a village with barracks?', 'garrison capacity','Garrison','Barracks'],
  'human-troop-upgrade-routes':['comparative','Which Human upgrade branches are available to my warband?', 'troop upgrades','Peasant','Archer'],
  'mercenary-contracts':['comparative','How should I compare retainer income with payroll costs?', 'mercenary contracts','Daily retainer','Wages'],
  'demo-vs-full-game':['temporal','What release window does the demo guide report for the full game?', 'demo release window','Demo','Steam'],
  'wound-healing-field-surgeon':['comparative','How do the two Field Surgeon perks differ?', 'wound healing','Field Surgeon','Wounds'],
  'found-a-settlement':['navigational','Where can I send settlers to build a new settlement?', 'settlement founding','Settlers','Food'],
  'lieutenants-promotion':['navigational','Where do I look for a veteran promotion?', 'lieutenant promotion','Lieutenant','Skills'],
  'controls-hotkeys':['functional','Which controls change my formation during a battle?', 'battle controls','Formations','Hotkeys'],
  'demo-crash-fixes':['situational','What should I collect before reporting a demo crash?', 'demo troubleshooting','Crash','Logs'],
  tool:['functional','How do I estimate daily wages before recruiting?', 'wage calculator','Human tier','Wages'],
  ledger:['functional','Where can I look up the five Human wage tiers?', 'tier wages','Human tier','Silver']
};

const normalizedQueries = new Set();
const entityId = name => norm(name).replaceAll(' ','-');
function addEntity(name) {
  const id = entityId(name);
  if (!list('knowledge/entities').some(e=>e.id===id))
    K('entities', {id,name, type:'GuideTerm', context:'Sword and Banner Demo'});
  return id;
}
function makeTopic(id, category, keyword, page, sourceId, keywordOrigin='editorial_hypothesis') {
  assert(plans[id], 'Add an editorial query plan for ' + id);
  const [intentId,query,root,...terms] = plans[id];
  const entityIds = unique(['game', 'demo',...terms.map(addEntity)]);
  for (const entity of entityIds.slice(2)) {
    if (!list('knowledge/entity-relationships').some(r=>r.subject===entity))
      rel(entity,'discussedInContextOf','demo',sourceId);
  }
  K('keyword-roots',{id,root,language:'en',origin:'editorial_hypothesis'});
  K('keywords',{id,keyword,rootId:id,language:'en',origin:keywordOrigin});
  K('topics',{id,name:root,clusterId:category,page,entityIds});
  K('concepts',{id,name:root,entityIds,context:category});
  return {topicId:id,keywordId:id,entityIds,sourceId,page,intentId,query};
}
function bindQuery(ctx, componentId, answerId, status, source='editorial_hypothesis') {
  const {topicId,keywordId,entityIds,intentId,page,query}=ctx;
  const normalized=norm(query);
  assert(normalized && !normalizedQueries.has(normalized), 'Duplicate normalized query: '+query);
  normalizedQueries.add(normalized);
  const id='q-'+hash(normalized).slice(0,12);
  const links={id,topicId,keywordId,entityIds,intentId,page,componentId,answerId,status};
  K('queries',{...links,query,normalized,origin:source,language:'en',searchObserved:false,
    priority:status==='gap'?'review':ctx.featureId?'P0':'P1'});
  M('query',links);
  K('use-cases',{id,need:query,context:topicId,featureId:ctx.featureId??null});
  return id;
}
function mapAnswer(ctx,key,name,selector,directAnswer,kind='quick') {
  const {topicId,page,sourceId,entityIds,keywordId,intentId,updated,version,featureId=null}=ctx;
  assert(directAnswer && selector, 'Missing raw HTML answer for '+key);
  const id='a-'+key,componentId='c-'+key,passageId='p-'+key;
  const requiresReview = ['demo-vs-full-game','mercenary-contracts','found-a-settlement','lieutenants-promotion','controls-hotkeys','demo-crash-fixes'].includes(topicId) || /\b(food|grain|bread)\b/i.test(directAnswer);
  const status=requiresReview?'freshness_review':'present';
  const queryId=bindQuery(ctx,componentId,id,status,kind==='faq'?'published_faq':'editorial_hypothesis');
  const links={page,componentId,passageId,topicId,entityIds,keywordId,intentId,queryId,featureId,sourceId};
  const sourceUrl=origin+page+(selector.startsWith('#')?selector.split(' ')[0]:'');
  K('answers',{id,...links,directAnswer,kind,sourceUrl,lastUpdated:updated,scope:version,
    verificationStatus:requiresReview?'check_version_before_reuse':'published_text_only',
    evidence:selector});
  M('answer',{id,...links});
  M('component',{id:componentId,name,kind,page,selector,topicId,keywordId,entityIds,intentId,queryId,
    answerId:id,sourceId,featureId,purpose:ctx.query,coverage:status,lastUpdated:updated,
    indexability:'parent_in_build_sitemap',renderability:featureId?'static_help_dynamic_interaction':'static_html',
    citationPotential:'untested'});
  M('passage',{id:passageId,title:name,page,selector,componentId,intentId,entityIds,queryId,answerId:id,
    digest:hash(directAnswer)});
  if (kind==='faq') K('faq-library',{id:queryId,question:ctx.query,answerId:id,page,selector});
}
const sitemap=read('dist/sitemap.xml');
function loadPage(page) {
  assert.match(page,/^\/(?:guides\/[a-z0-9-]+\/)?$/);
  assert(sitemap.includes('<loc>'+origin+page+'</loc>'),'Missing from sitemap: '+page);
  const dom=parse(read('dist'+page+'index.html'));
  assert(!all(dom,n=>attr(n,'name')==='robots' && /noindex/i.test(attr(n,'content'))).length,'Noindex: '+page);
  return dom;
}
let published = 0;
const guides = fs.readdirSync('content').filter(f=>f.endsWith('.md')).sort();
for (const file of guides) {
  const raw=read('content/'+file);
  const fm=load(raw.split(/^---\s*$/m)[1]);
  if(fm.draft) continue;
  published++;
  const page=fm.slug, dom=loadPage(page);
  const slug=page.split('/')[2];
  const body=one(dom,hasClass('prose-theme'),page);
  const refs=unique(all(dom,tag('a')).map(n=>attr(n,'href')).filter(url=>/^https?:/.test(url)));
  K('sources',{id:slug,file:'content/'+file,url:origin+page,digest:hash(raw),outboundReferences:refs,
    scope:'Page-level links only. Claim-level verification pending.'});
  const ctx={...makeTopic(slug,fm.category,fm.target_keyword,page,slug,'guide_frontmatter'),updated:(fm.updated_at instanceof Date?fm.updated_at.toISOString():String(fm.updated_at)).slice(0,10),version:fm.game_version};
  const quick=one(dom,hasClass('quick-answer'),'quick answer');
  const answer=one(quick,n=>tag('p')(n)&&!hasClass('kicker')(n),'direct answer');
  mapAnswer(ctx,slug,fm.title,'article .quick-answer p:not(.kicker)',plain(answer));
  const nodes=body.childNodes.filter(n=>n.tagName);
  let faq=false;
  for (const [i,h] of nodes.entries()) {
    if (h.tagName==='h2') faq=plain(h)==='Frequently Asked Questions';
    if (!faq || h.tagName!=='h3') continue;
    const anchor=attr(h,'id');
    assert(anchor && nodes[i+1]?.tagName==='p','Review FAQ structure for '+page);
    one(dom,byId(anchor),anchor);
    const query=plain(h);
    const intentId=/should|what happens|how do i/i.test(query)?'situational':
      /where/i.test(query)?'navigational':/full game|changed in/i.test(query)?'temporal':'informational';
    mapAnswer({...ctx,query,intentId},slug+'-'+hash(anchor).slice(0,10),query,'#'+anchor+' + p',plain(nodes[i+1]),'faq');
  }
}
const home=loadPage('/');
const tool=one(home,byId('tool'),'planner');
const toolCtx={...makeTopic('tool','Economy',cfg.gameName+' wage calculator','/','planner'),updated:null,version:data.version.label};
for (const mode of data.calculator.modes) {
  one(tool,n=>attr(n,'data-mode-tab')===mode.id,mode.id);
  K('features',{id:mode.id,name:mode.label,inputs:mode.inputs,page:'/',selector:'#tool',sourceId:'planner'});
}
const help=one(tool,hasClass('hint-body'),'planner help');
mapAnswer({...toolCtx,featureId:'tier_estimate'},'tiers','Human tier calculation','#tool .hint-body p',plain(one(help,tag('p'),'tier hint')),'tool_help');
const hud=all(help,tag('li')).at(-1);
assert(plain(hud).includes('HUD Pay/d'));
mapAnswer({...toolCtx,featureId:'hud_daily_pay',query:'Can I use the daily pay shown on my current HUD?'},'hud','HUD input','#tool .hint-body li:last-child',plain(hud),'tool_help');
const formulas=all(one(tool,hasClass('tool-notice'),'planner notice'),tag('p')).at(-1);
assert(plain(formulas).includes('Payroll reserve ='));
K('features',{id:'reserve',name:'Payroll reserve and spendable silver',page:'/',selector:'#tool',sourceId:'planner'});
mapAnswer({...toolCtx,featureId:'reserve',query:'How much can I spend after reserving wages and planned costs?'},'reserve','Reserve and surplus formulas','#tool .tool-notice p:last-of-type',plain(formulas),'formula');
const ledger=one(loadPage(ledgerPage),byId('ledger'),'guide ledger');
const ledgerCtx={...makeTopic('ledger','Economy',cfg.gameName+' Human tier wages',ledgerPage,'ledger'),updated:null,version:data.version.label,featureId:'ledger'};
K('features',{id:'ledger',name:'Filter Demo costs',page:ledgerPage,selector:'#ledger',sourceId:'ledger'});
one(ledger,n=>attr(n,'data-ledger-filter')!==undefined,'ledger filter');
const rows=all(one(ledger,hasClass('ledger-table'),'ledger table'),n=>attr(n,'data-ledger-row')!==undefined);
assert.equal(rows.length,data.ledger.length);
const values=rows.map((row,i)=>{
  const cells=all(row,tag('td')).map(plain);
  assert.equal(cells[0],data.ledger[i].name);
  assert.equal(cells[2],data.ledger[i].value);
  return cells[0]+' — '+cells[2];
});
for (const [i,wage] of data.formulas.human_tier_wages.entries()) {
  assert.equal(data.ledger[i].value,wage+' silver/day');
  K('entity-attributes',{id:'tier-'+(i+1),entityId:'human-tier',tier:i+1,attribute:'daily wage',value:wage,unit:'silver/day',sourceId:'ledger',version:data.version.label});
}
mapAnswer(ledgerCtx,'ledger','Human tier wage rows','#ledger tbody tr:nth-child(-n+5)',values.slice(0,5).join(' | '),'table');

// Unanswered hypotheses point at candidate topics only, with no invented answer or coverage.
for (const [topicId,query] of [
  ['tool','How many 0.4.11 food units do I get from one grain versus one bread?'],
  ['tool','What is the measured generous pay multiplier in Demo 0.4.11?'],
  ['recruitment-settlement-specialty','Which two towns have confirmed Knight availability in Demo 0.4.11?'],
  ['demo-vs-full-game','What is the exact confirmed full game release day?']
]) {
  const topic=list('knowledge/topics').find(t=>t.id===topicId);
  assert(topic,'Review unmapped research gap for '+topicId);
  bindQuery({topicId,keywordId:topicId,page:null,entityIds:topic.entityIds,intentId:'temporal',query},null,null,'gap');
}
const queries=list('knowledge/queries'), components=list('mapping/component-mapping');
function group(field,id) {
  const rows=queries.filter(q=>field==='entityIds'?q.entityIds.includes(id):q[field]===id);
  const matches=components.filter(c=>rows.some(r=>r.componentId===c.id));
  const links={id,queryIds:rows.map(r=>r.id),pages:unique(matches.map(c=>c.page)),
    componentIds:matches.map(c=>c.id),answerIds:matches.map(c=>c.answerId),
    featureIds:unique(matches.map(c=>c.featureId).filter(Boolean)),
    gaps:rows.filter(q=>q.status==='gap').map(q=>q.id)};
  return links;
}
for (const [type,field] of [['intent','intentId'],['entity','entityIds'],['keyword','keywordId'],['topic','topicId']]) {
  for (const {id} of list('knowledge/'+(type==='entity'?'entities':type+'s'))) {
    const links=group(field,id);
    M(type,links);
    if(type==='intent') K('intent-clusters',{id,queryIds:links.queryIds});
  }
}
for (const category of cfg.categories) {
  const members=list('knowledge/topics').filter(t=>t.clusterId===category.id);
  if (members.length) K('topic-clusters',{id:category.id,page:'/category/'+category.slug+'/',topicIds:members.map(t=>t.id)});
}

for (const [key,rows] of Object.entries(graph)) {
  assert(rows.length>0 && rows.every(r=>r.id) && unique(rows.map(r=>r.id)).length===rows.length,'Empty or duplicate IDs in '+key);
}
for(const q of queries) {
  for(const [name,id] of [['intents',q.intentId],['topics',q.topicId],['keywords',q.keywordId],...q.entityIds.map(id=>['entities',id])])
    assert(list('knowledge/'+name).some(row=>row.id===id),'Dangling '+name+' for '+q.query);
  if(q.status==='gap') {assert(!q.page && !q.answerId && !q.componentId);continue;}
  assert(components.some(c=>c.id===q.componentId&&c.queryId===q.id&&c.page===q.page));
  assert(list('knowledge/answers').some(a=>a.id===q.answerId&&a.queryId===q.id&&a.page===q.page));
}
for(const c of components) {
  assert(list('knowledge/sources').some(row=>row.id===c.sourceId));
  if(c.featureId) assert(list('knowledge/features').some(row=>row.id===c.featureId));
}
const check=process.argv.includes('--check');
const drift=[];
for(const [key,rows] of Object.entries(graph)) {
  const file='seo/'+key+'.json';
  const output='[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]\n';
  if(check) {
    if(!fs.existsSync(file)||read(file)!==output) drift.push(file);
  } else {
    fs.mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});
    fs.writeFileSync(file,output);
  }
}
assert(!drift.length,'Knowledge drift. Rebuild and review changes: '+drift.join(', '));
console.log(JSON.stringify({mode:check?'check':'write',files:Object.keys(graph).length,guides:published,
  components:components.length,queries:queries.length,publishedFAQs:list('knowledge/faq-library').length,
  gaps:queries.filter(r=>r.status==='gap').length,review:queries.filter(r=>r.status==='freshness_review').length,observedQueries:null}));
