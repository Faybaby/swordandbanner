import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
const read = path => readFileSync(path,"utf8");
const load = name => JSON.parse(read("src/data/kb/"+name+".json"));
const index = JSON.parse(read("dist/search-index.json"));
const entities=load("entities"), edges=load("relations"), questions=load("questions");
const pages=load("pages"), sources=load("sources");
const page = path => read("dist"+path+"index.html");
function local(value) {
  assert.match(value,/^\/(?!\/)/);
  const [path,id]=value.split("#");
  if (!path.endsWith("/")) return assert(existsSync("dist"+path),value);
  const html=page(path);
  if(id) assert(html.includes('id="'+id+'"'),value);
}
test("every indexed destination, source, image and relationship resolves in the HTML",()=>{
  for (const rows of [index,entities,edges,questions,sources]) {
    assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  }
  for (const hit of index) {
    for (const target of [hit.url,hit.source,hit.image].filter(Boolean)) local(target);
    assert(hit.title && hit.description && hit.keywords.length,hit.id);
  }
  for (const edge of edges) {
    for(const id of [edge.from,edge.to]) assert(entities.some(x=>x.id===id),id);
    local(edge.url);
  }
  for (const row of [...entities,...questions]) {
    assert(sources.find(e=>e.id===row.evidenceId)?.sources.length,row.id);
  }
  for (const {path,answerId} of pages) {
    const q=questions.find(q=>q.id===answerId);
    assert.equal(q.page,path);
    assert(page(path).includes('id="quick-answer"'));
    assert(page("/").includes('href="'+path+'"'),path);
  }
});
test("the historical URLs stay distinct from the live index and directory traps never redirect",()=>{
  assert.equal(read('dist/sitemap-0.xml'),read('dist/sitemap.xml'));
  const rules=read('dist/_redirects').split(/\r?\n/).filter(s=>s.startsWith('/')).map(line=>line.trim().split(/\s+/));
  for(const from of ['/library/','/library']) assert.deepEqual(rules.filter(r=>r[0]===from),[[from,'/wiki/','301']]);
  for(const [from,to] of rules) {
    assert(!/\*|^\/(?:chapter-|novels|help|feedback|disclaimer)/.test(from),from);
    assert(!rules.some(r=>r[0]===to),'chained redirect '+from);
    local(to);
  }
  assert.match(read("dist/404.html"),/content="noindex/);
  assert.match(page('/search/'),/content="noindex, follow"/);
  assert.match(page('/search/'),/rel="canonical" href="https:\/\/swordandbannerguide.com\/search\/"/);
  for(const path of ['demo-vs-full-game','controls-hotkeys','demo-crash-fixes']) {
    assert(page('/category/reference/').includes('href="/guides/'+path+'/"'),path);
  }
  for (const base of ['src','content']) {
    for(const file of readdirSync(base,{recursive:true}).filter(p=>/\.(?:astro|md|js|ts|mjs)$/.test(p))) {
      assert.doesNotMatch(read(base+'/'+file),/\bhref\s*=\s*["'](?:guides|about|category|search|wiki|faq)(?:\/|["'])/,file);
    }
  }
});
