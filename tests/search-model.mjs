// Offline fixtures exercise selection rules. None of these observations goes to the public site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { analyse } from "../scripts/search-demand.mjs";
import { collect, validate } from "../scripts/collect-search-demand.mjs";
import { feedback } from "../scripts/search-feedback.mjs";
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const source=readFileSync("src/lib/rank.ts","utf8");
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {rank}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
const index=read("public/search-index.json"), policy=read("src/data/search-policy.json");
const questions=read("src/data/kb/questions.json"), sources=read("src/data/kb/sources.json");
const config=read("src/data/recommended-queries.json");
const ask=(term,expected)=>{
  const hits=rank(index,term);
  assert.equal(hits[0]?.id,expected,term+" → "+hits[0]?.id+" instead of "+expected);
  assert.equal(hits.length,new Set(hits.map(r=>r.url)).size,"Duplicate destination for "+term);
  return hits;
};
test("exact questions, entities, approved synonyms and every published recommendation",()=>{
  for (const hit of index) {
    if (!["relation","guide"].includes(hit.kind)) ask(hit.title,hit.id);
  }
  for (const intent of policy.intents) for (const term of intent.aliases) ask(term,intent.question_id);
  for (const {query,aliases,question_id,target_url,anchor} of config.recommended_queries) {
    for (const term of [query,...aliases]) {
      const [hit]=ask(term,question_id);
      assert.equal(hit.url,target_url+"#"+anchor);
      assert(!hit.review);
    }
  }
});
test("long questions, common misspellings and action versus subject",()=>{
  for (const [id,terms] of Object.entries({
    "recruit-knight":["recruit knight","recrut knigth","hiRE-a   knight", "How do I get a knight?", "where can I find a Knight in Sword and Banner?"],
    "knight":["Knight","knights","knigth","knig"],
    "light-cavalry":["light-cavalry"," LIGHT  Cavalry "],
    "garrison-limits-quick-answer":["garrison limit","garrisson cap","how many troops in a garrison", "garrison limit by town size","What is the garrison cap in Sword & Banner?"],
    "city":["how many soldiers can a city hold"],
    "town":["how many troops can I station in a town with barracks"],
    "payroll":["troop wages","troop-pay","wage calculator","payroll"],
    "troop-pay-payroll-reserve-what-are-current-human-daily-wages-by-tier":["how much do Human troops cost per day", "wages by tier"],
    "demo-vs-full-game-when-did-the-demo-launch":["demo release date","when did the Sword & Banner demo launch on Steam?"],
    "demo-vs-full-game-quick-answer":["when is the full game coming out", "when will Sword and Banner be released?"],
    "first-warband":["sword and banner tips","first steps","beginner tips"],
    "wiki":["sword and banner wiki","sword & banner wiki","Game wiki"],
    "human-troop-upgrade-routes-what-can-a-peasant-upgrade-into":["Peasant upgrade tree","What can a peasant upgrade into?"],
    "archer-longbowman":["peasant archer longbowman","can you upgrade archers to longbowmen"],
    "linden-town":["which units can I recruit in Linden Town?"],
    "bandit-bounty":["bandit quest"],"mantlet":["where to buy a mantlet"],
    "early-silver-jobs-ransoms-quick-answer":["how do I get more silver early?"],
    "cohesion-food-desertion-does-one-food-still-feed-only-ten-men":["how much food do I need?"],
    "shield-wall":["Shield wall hotkey"],"attack-move":["attack move"],"herefrid":["herefrid xp"],
    "lieutenants-promotion-quick-answer":["unlock lieutenant"],
    "upgrade-gear":["why can't I upgrade?"],"found-a-settlement-quick-answer":["how to found a settlement"]
  })) for (const term of terms) ask(term,id);
  for (const term of ["", "  ? ", "mercenary contract swtor","mercenary contract SW TOR","shadow of war garrison limit","qzxjy","how to get more workers","sword and banner xzqfoo"]) ask(term,undefined);
});

const url="https://swordandbannerguide.com/about/";
const row=(keys,clicks,impressions,position=5)=>({keys,clicks,impressions,position,ctr:clicks/impressions});
const pool=[
  ["sword and banner wiki",2,14],["sword & banner wiki",1,4],["recruit knights",4,32],["troop wages",3,18],
  ["garrison limit",1,20],["earn silver",0,10],["peasant upgrade tree",0,25,11],
  ["stop desertions",0,2,3],["found a settlement",2,33],["mercenary contract swtor",7,70],
  ["old answer needed",0,40],["sword and banner",1,7],["demo release date",0,8,3]
];
async function simulate() {
  const requests=[];
  const response=async options=>{
    const {dimensions,startDate,endDate,filters,dataState}=options;
    assert.equal(dataState,"final");
    const key=dimensions.join(".");
    requests.push(options);
    const final="2026-01-20";
    if (key==="date") return {rows:[row([endDate>final?final:endDate],3,90)]};
    if (key==="date.query.page") return {rows:pool.filter(([,c])=>c>=2).flatMap(([q,c])=>[
      row([final,q,url],1,2),row(["2026-01-19",q,url],c-1,10)])};
    if (key==="page") return {rows:[row([url],3,90)]};
    if (key==="query") return {rows:pool.map(([q,...v])=>row([q],...v))};
    if (key==="query.page") return {rows:pool.map(([q,...v])=>row([q,url],...v))};
    assert.equal(key,"query.page.country.device");
    assert(startDate<=endDate && endDate<=final && !filters.length);
    return {rows:[row(["sword and banner wiki",url,"usa","MOBILE"],1,endDate===final?11:7)]};
  };
  const data=await collect(response,new Date("2026-01-23T01:00:00Z"));
  assert.equal(requests.filter(r=>r.filters.length && r.filters[0].expression==="usa").length,8);
  return data;
}
test("paired complete Pacific days, 3/2/1 selection, exclusions and exact trend deltas",async()=>{
  const data=await simulate();
  const {report,output}=analyse(data,policy,questions,sources);
  assert.equal(output.through,"2026-01-20");
  assert.deepEqual(output.recommended_queries.map(q=>q.tier),["hot","hot","hot","opportunity","opportunity","potential"]);
  assert.equal(output.recommended_queries.find(q=>q.intent==="wiki").aliases[0],"sword & banner wiki");
  assert.equal(new Set(output.recommended_queries.map(q=>q.intent)).size,6);
  assert.equal(report.windows.length,4);
  assert(report.windows.every(w=>w.exact[0].device==="MOBILE" && w.exact[0].change.impressions===4));
  const review=q=>report.review.find(r=>r.query===q);
  assert.equal(review("sword and banner wiki").action,"review-landing-and-links");
  assert.equal(review("stop desertions").reason,"observe");
  assert.equal(review("found a settlement").reason,"missing-or-unverified-answer");
  assert.equal(review("old answer needed").action,"assess-intent-and-coverage");
  assert.equal(review("mercenary contract swtor").action,"exclude");
  assert(!JSON.stringify(output).includes("impressions") && !JSON.stringify(output).includes("swtor"));
  data.daily=[];
  assert(!analyse(data,policy,questions,sources).output.recommended_queries.some(q=>q.tier==="hot"));
  for (const w of data.windows) w.query=[];
  assert.deepEqual(analyse(data,policy,questions,sources).output.recommended_queries,[]);
});
test("reject missing, duplicated or unsuitable Console observations",async()=>{
  for (const mutate of [d=>d.state="all",d=>d.property="sc-domain:other.example",d=>d.windows.pop(),
    d=>d.windows[0].date=[],d=>d.windows[0].query.push(d.windows[0].query[0]),
    d=>d.windows[0]["query.page.country.device"][0].keys[1]="https://other.example/"]) {
    const data=await simulate();
    mutate(data);
    assert.throws(()=>validate(data));
  }
});
test("no GA4 data is pending, repeat cards count as one search with a click",()=>{
  assert.equal(feedback().searchSuccessRate,null);
  const event=(name,id,n)=>({name,params:{search_id:id,result_count:n,search_term:"knight"}});
  const stats=feedback([event("view_search_results","a",4),event("view_search_results","a",4),
    event("view_search_results","b",0),event("card_click","a"),event("card_click","a"),
    event("query_click"),event("view_search_results",undefined,0),
    {event_name:"view_search_results",event_params:[{key:"result_count",value:{int_value:"2"}},{key:"search_id",value:{string_value:"c"}}]}]);
  assert.equal(stats.searchSuccessRate,2/3);
  assert.equal(stats.resultClickRate,1/3);
  assert.equal(stats.zeroTerms[0].count,1);
  assert.equal(stats.queryClicks,1);
});
