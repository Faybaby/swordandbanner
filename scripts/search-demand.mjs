import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { isAbsolute, resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { reviewHtml } from "./search-review.mjs";
import { collect, validate, periods } from "./collect-search-demand.mjs";

const read = file => JSON.parse(readFileSync(file,"utf8"));
const clean = text => text.toLowerCase().replace(/&/g," and ").replace(/[-\s]+/g," ").replace(/[?!.]+$/,"").trim();
const subject = text => clean(text).replace(/\bsword and bann?er\b/,"").trim();
const joint = "query.page.country.device";
const sum = (rows, key) => rows.reduce((s,r) => s+r[key],0);
function stats(rows) {
  if (!rows.length) return null;
  const clicks=sum(rows,"clicks"), impressions=sum(rows,"impressions");
  return {clicks,impressions,ctr:clicks/impressions,position:rows.reduce((s,r)=>s+r.position*r.impressions,0)/impressions};
}
function compare(now, before) {
  const change = now && before ? Object.fromEntries(Object.keys(now).map(k => [k,now[k]-before[k]])) : null;
  return {now,before,change};
}
function breakdown(w,p) {
  // Compare exact raw keys. A suppressed query isn't a zero-click row.
  const group = rows => new Map(rows.map(r=>[JSON.stringify(r.keys),r]));
  const curr=group(w[joint]), prior=group(p[joint]);
  const exact=[...new Set([...curr.keys(),...prior.keys()])].map(key=>{
    const [query,page,country,device]=JSON.parse(key);
    return {query,page,country,device,...compare(stats(curr.has(key)?[curr.get(key)]:[]),stats(prior.has(key)?[prior.get(key)]:[]))};
  });
  return {days:w.days,start:w.start,end:w.end,previousStart:p.start,previousEnd:p.end,
    observedDays:w.date.length,previousDays:p.date.length,
    worldwide:compare(stats(w.date),stats(p.date)),usa:compare(stats(w.usDates),stats(p.usDates)),exact};
}

export function analyse(data, policy, questions, sources) {
  validate(data);
  const current = n => data.windows.find(w=>w.days===n&&!w.prior);
  const windows = periods.map(n=>breakdown(current(n),data.windows.find(w=>w.days===n&&w.prior)));
  const catalog = new Map(questions.map(q=>[q.id,q]));
  const verified = new Set(sources.filter(s=>s.status==="source reviewed" && s.version && s.sources?.length).map(s=>s.id));
  const aliases = new Map();
  for (const row of policy.intents) for (const alias of row.aliases) {
    const key=subject(alias);
    if (!key || (aliases.has(key) && aliases.get(key)!==row)) throw Error("Ambiguous search intent: "+key);
    aliases.set(key,row);
  }
  const buckets = new Map(), review = [], candidates = [];
  for (const row of current(28).query) {
    const query=row.keys[0], key=subject(query);
    const owner=aliases.get(key);
    const landings=current(28)["query.page"].filter(r=>r.keys[0]===query)
      .map(r=>({page:r.keys[1],clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.position}));
    let reason = null;
    if (/\b(swtor|bannerlord|shadow of war|mount and blade|warband mods)\b/.test(clean(query))) reason="other-game";
    else if (!key) reason="brand-only";
    else if (!owner || !/^[a-z0-9 &'?.-]{2,80}$/i.test(query) || /\d{5}|www\.|\.[a-z]{2,}/i.test(query)) reason="needs-intent-review";
    // Only human-approved matches may become links. Never publish unseen raw queries or private metrics.
    const q=owner && catalog.get(owner.question_id);
    if (!reason && !(q && q.description && q.anchor && verified.has(q.evidenceId))) reason="missing-or-unverified-answer";
    const audit={query,...stats([row]),landings,intent:owner?.intent,reason,target:q?.url};
    review.push(audit);
    if (reason) continue;
    if (!buckets.has(owner.intent)) buckets.set(owner.intent,{owner,q,rows:[],audits:[]});
    const bucket=buckets.get(owner.intent);
    bucket.rows.push(row);
    bucket.audits.push(audit);
  }
  const {hot,opportunity,potential}=policy.thresholds;
  const examples = [];
  for (const {owner,q,rows,audits} of buckets.values()) {
    const terms = new Set(rows.map(r=>r.keys[0]));
    const metrics = stats(rows);
    const recent=stats(current(7).query.filter(r=>terms.has(r.keys[0])));
    const clickDays=new Set(data.daily.filter(r=>r.keys[0]>=current(28).start && terms.has(r.keys[1]) && r.clicks>0).map(r=>r.keys[0])).size;
    const {clicks,impressions,position}=metrics;
    // A distinct high-impression zero-click need is evaluated before near-ranking opportunities.
    const tier=clicks>=hot.clicks && clickDays>=hot.clickDays && recent?.clicks>=hot.recentClicks ? "hot"
      : clicks===0 && impressions>=potential.impressions ? "potential"
      : impressions>=opportunity.impressions && position>=opportunity.minPosition && position<=opportunity.maxPosition ? "opportunity" : null;
    for (const audit of audits) {
      audit.reason=tier??"observe";
      audit.clickDays=clickDays;
      audit.destinationMismatch=audit.landings.some(r=>new URL(r.page).pathname.replace(/index\.html$/,"")!==q.page);
    }
    if (owner.example) examples.push({term:owner.example,impressions});
    if (!tier) continue;
    const [best,...others]=rows.toSorted((a,b)=>b.clicks-a.clicks || b.impressions-a.impressions || a.keys[0].localeCompare(b.keys[0]));
    candidates.push({tier,metrics,recent,clickDays,record:{
      query:best.keys[0],label:owner.label,intent:owner.intent,question_id:q.id,target_url:q.page,
      anchor:q.anchor,aliases:others.map(r=>r.keys[0]),updated_at:data.retrievedUTC.slice(0,10),tier
    }});
  }
  const selected=[], used=new Set();
  for (const tier of ["hot","opportunity","potential"]) {
    let left=policy.slots[tier];
    const options=candidates.filter(c=>c.tier===tier).sort((a,b)=>
      (tier==="hot"?b.metrics.clicks-a.metrics.clicks:0) || b.metrics.impressions-a.metrics.impressions ||
      (b.recent?.impressions??0)-(a.recent?.impressions??0) || a.record.intent.localeCompare(b.record.intent));
    for (const {record:r} of options) {
      if (!left || selected.length>=8) break;
      const keys=[r.intent,r.question_id,r.target_url+"#"+r.anchor];
      if (keys.some(k=>used.has(k))) continue;
      keys.forEach(k=>used.add(k));
      selected.push({...r,priority:selected.length+1});
      left--;
    }
  }
  for (const a of review) {
    a.selected=selected.some(r=>r.intent===a.intent);
    a.action=a.reason==="other-game"?"exclude"
      : a.reason==="brand-only"?"monitor-homepage"
      : a.reason==="missing-or-unverified-answer"?"verify-or-expand-source"
      : a.reason==="needs-intent-review"?"assess-intent-and-coverage"
      : a.destinationMismatch?"review-landing-and-links"
      : a.impressions >= potential.impressions && !a.clicks?"review-answer-and-snippet"
      : a.selected?"check-accuracy":"monitor";
    const advice={
      "exclude":["Out of scope","Exclude cross-game queries."],
      "monitor-homepage":["/","Keep brand traffic separate from player questions."],
      "verify-or-expand-source":[a.target || "Content backlog","Verify the answer and prerequisites before recommending."],
      "assess-intent-and-coverage":[a.landings[0]?.page || "Content backlog","Check relevance and existing coverage. Create a page only for an evidenced independent need."],
      "review-landing-and-links":[a.landings[0]?.page || a.target,"Check the landing page introduction and internal link to the direct answer."],
      "review-answer-and-snippet":[a.target,"Check the opening answer, page title and search snippet."],
      "check-accuracy":[a.target,"Recheck answer and source after each patch."],
      "monitor":[a.target,"Wait for a stronger sample before revising the page."]
    };
    [a.location,a.nextStep]=advice[a.action];
    a.windows=periods.map(n=>{
      const now=current(n), before=data.windows.find(w=>w.days===n&&w.prior);
      const match=w=>stats(w.query.filter(r=>r.keys[0]===a.query));
      return {days:n,...compare(match(now),match(before))};
    });
  }
  const terms=[...new Set([...examples.sort((a,b)=>b.impressions-a.impressions).map(e=>e.term), ...policy.examples])].slice(0,3);
  return {
    output:{through:data.end, search_placeholder:"Search "+terms.join(", ")+"…",recommended_queries:selected},
    report:{property:data.property,source:data.source,timezone:data.timezone,through:data.end,
      thresholds:policy.thresholds,windows,candidates,review}
  };
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {values:opts}=parseArgs({options:{input:{type:"string"},out:{type:"string"},apply:{type:"boolean"}}});
  if (!opts.out) throw Error("Provide a private directory outside the repository with --out");
  const out=resolve(opts.out);
  function guard(path) {
    const rel=relative(realpathSync("."),path);
    if (rel!==".." && !rel.startsWith("../") && !isAbsolute(rel)) throw Error("Keep private reports outside the repository");
  }
  guard(out);
  mkdirSync(out,{recursive:true,mode:0o700});
  guard(realpathSync(out));
  const data=opts.input?read(opts.input):await collect();
  const {output,report}=analyse(data, read("src/data/search-policy.json"),
    read("src/data/kb/questions.json"),read("src/data/kb/sources.json"));
  function save(file,obj) { writeFileSync(file, JSON.stringify(obj,null,2)+"\n",{mode:0o600}); }
  if (!opts.input) save(resolve(out,data.end+".json"),data);
  save(resolve(out,data.end+"-review.json"),report);
  writeFileSync(resolve(out,data.end+"-review.html"),reviewHtml(report,output),{mode:0o600});
  save(resolve(out,data.end+"-suggested.json"),output);
  if (opts.apply) {
    const file="src/data/recommended-queries.json";
    if (data.end<read(file).through) throw Error("Refusing to overwrite a newer selection with older data");
    save(file,output);
  }
  console.log("Search Console • final PT",data.end,report.review.length,"queries reviewed,",output.recommended_queries.length,
    "recommended.",opts.apply?"Updated public selection.":"Preview only.");
}
