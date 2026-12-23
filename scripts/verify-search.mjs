import { readFileSync,statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "parse5";
import assert from "node:assert/strict";

// Search cards are created on demand. Check every URL against the actual pre-rendered files.
export function verifySearch({root,dist,records,prefix=""}) {
  const data=file=>JSON.parse(readFileSync(join(root,"src/data",file+".json"),"utf8"));
  const sources=data("kb/sources"), pages=data("kb/pages");
  const questions=data("kb/questions"), entities=data("kb/entities"), relations=data("kb/relations");
  const {recommended_queries,search_placeholder}=data("recommended-queries");
  const urls=new Set(), images=new Set(), docs=new Map();
  const origin="https://swordandbannerguide.com";
  function pathOf(target) {
    const url=new URL(target, origin);
    assert(url.origin===origin && url.pathname.startsWith(prefix+"/") && !url.search &&
      url.pathname+url.hash===target, "Noncanonical link "+target);
    return url.pathname.slice(prefix.length);
  }
  function document(path) {
    if (docs.has(path)) return docs.get(path);
    assert(path.endsWith("/") && path!=="/search/" && path!=="/404/","Non-answer path "+path);
    const html=readFileSync(join(dist,path,"index.html"),"utf8");
    const ids=new Set();
    function visit(node) {
      if (node.tagName==="script" || node.tagName==="template") return;
      const id=node.attrs?.find(a=>a.name==="id")?.value;
      if (id) {
        assert(!ids.has(id),"Duplicate #"+id+" in "+path);
        ids.add(id);
      }
      node.childNodes?.forEach(visit);
    }
    visit(parse(html));
    docs.set(path,ids);
    return ids;
  }
  function verify(target) {
    if (urls.has(target)) return;
    const path=pathOf(target);
    const ids=document(path);
    if (target.includes("#")) assert(ids.has(decodeURIComponent(target.split("#")[1])), "Missing answer at "+target);
    urls.add(target);
  }
  const ids=new Set();
  for (const hit of records) {
    assert(hit.id && !ids.has(hit.id) && hit.description?.trim() && hit.kind,"Invalid search record "+hit.id);
    ids.add(hit.id);
    const evidence=sources.find(r=>r.ref===hit.ref);
    assert(evidence && evidence.version===hit.version && evidence.checked && evidence.sources.length, "No evidence for "+hit.id);
    assert.equal(!!hit.review,evidence.status!=="source reviewed",hit.id);
    if (hit.kind==="guide") assert(pages.some(p=>p.path===hit.url && p.title===hit.title),hit.id);
    else {
      const pool=hit.kind==="relation" ? relations : ["answer","tool","wiki"].includes(hit.kind) ? questions : entities;
      assert(pool.some(r=>r.id===hit.id && r.url===hit.url && r.evidenceId===evidence.id),"Unbound hit "+hit.id);
      assert(hit.url.includes("#"),"Missing section "+hit.id);
    }
    verify(hit.url);
    if (hit.source) verify(hit.source);
    if (hit.image) {
      assert(statSync(join(dist,pathOf(hit.image))).size>0,hit.image);
      images.add(hit.image);
    }
  }
  for (const item of questions) verify(item.url);
  for (const page of pages) {
    assert(page.steps.length && page.need && questions.some(q=>q.id===page.answerId && q.page===page.path),page.path);
    for (const step of page.steps) verify(page.path+"#"+step.anchor);
  }
  assert.equal(search_placeholder.split(",").length,3);
  assert(recommended_queries.length<=8);
  assert.equal(new Set(recommended_queries.map(r=>r.intent)).size,recommended_queries.length);
  for (const item of recommended_queries) {
    const target=prefix+item.target_url+"#"+item.anchor;
    const selected=records.find(row=>row.id===item.question_id);
    assert(selected && selected.url===target && !selected.review,item.label);
    verify(target);
  }
  console.log(`Search verified • ${records.length} records, ${urls.size} destinations, ${images.size} images, ${recommended_queries.length} recommendations`);
}
