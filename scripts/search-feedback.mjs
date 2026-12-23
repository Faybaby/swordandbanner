import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Accept the site event shape or a GA4 BigQuery JSON export. Never send test data anywhere.
function parseEvent(event) {
  if (event.params) return event;
  const params={};
  for (const {key,value} of event.event_params ?? []) {
    if (["search_id","search_term","result_count"].includes(key))
      params[key]=value.string_value ?? value.int_value;
  }
  return {name:event.event_name,params};
}

export function feedback(events=[]) {
  const searches=new Map(), clicked=new Set();
  let recommendations=0, ignored=0;
  for (const raw of events) {
    const {name,params}=parseEvent(raw);
    if (name==="query_click") { recommendations++; continue; }
    if (!["view_search_results","card_click"].includes(name)) continue;
    const id=params.search_id;
    // Exclude older UI signals, directory filters, and automatic GA4 events with no search ID.
    if (!id || typeof id!=="string") { ignored++; continue; }
    if (name==="card_click") {clicked.add(id);continue;}
    const n=Number(params.result_count);
    if (params.result_count==null || !Number.isSafeInteger(n) || n<0) throw Error("Invalid result_count");
    if (searches.has(id) && searches.get(id).count!==n) throw Error("One search ID has conflicting result counts");
    searches.set(id,{count:n,term:params.search_term?.trim().toLowerCase()});
  }
  const missing=new Map();
  let results=0, clicks=0;
  for (const [id,{count,term}] of searches) {
    if (count) {
      results++;
      if (clicked.has(id)) clicks++;
    } else if (term) missing.set(term,(missing.get(term)||0)+1);
  }
  const total=searches.size;
  return {
    status:total?"observed":"pending", searches:total, withResults:results, withClick:clicks,
    searchSuccessRate:total?results/total:null, resultClickRate:total?clicks/total:null,
    queryClicks:recommendations, ignored, zeroResults:total-results,
    zeroTerms:Array.from(missing,([term,count])=>({term,count})).sort((a,b)=>b.count-a.count)
  };
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const input=process.argv[2] ? readFileSync(process.argv[2],"utf8").trim() : "";
  const rows=!input?[]:input.startsWith("[")?JSON.parse(input):input.split(/\r?\n/).map(s=>JSON.parse(s));
  console.log(JSON.stringify(feedback(rows),null,2));
}
