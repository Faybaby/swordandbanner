import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'parse5';
import {load} from 'js-yaml';
const read = f=>fs.readFileSync(f,'utf8');
const attr = (n,k)=>n.attrs?.find(a=>a.name===k)?.value;
const walk = n=>[n,...(n.childNodes??[]).flatMap(walk)];
function dom(path){
  const nodes=walk(parse(read('dist'+path+'index.html')));
  const graph=JSON.parse(nodes.find(n=>attr(n,'type')==='application/ld+json').childNodes[0].value)['@graph'];
  return {nodes, get:t=>graph.find(n=>n['@type']===t)};
}
test('all visible guide cards have a list entry and list targets are unique',()=>{
  for (const {page} of JSON.parse(read('seo/mapping/page-mapping.json')).filter(r=>r.page==='/'||r.page==='/guides/'||r.page.startsWith('/category/'))){
    const {nodes,get}=dom(page);
    const cards=nodes.filter(n=>attr(n,'class')?.split(' ').includes('guide-card-title')).map(n=>attr(walk(n).find(n=>n.tagName==='a'),'href'));
    const targets=get('ItemList').itemListElement.map(e=>new URL(e.url).pathname);
    assert.ok(cards.length);
    assert.equal(new Set(targets).size,targets.length);
    for(const url of cards) assert.ok(targets.includes(url),page+' '+url);
  }
});
test('article dates agree across tags and provenance gaps are disclosed. FAQ counts agree',()=>{
  const faqs=JSON.parse(read('seo/knowledge/faq-library.json'));
  const issues=JSON.parse(read('seo/technical/schema-audit.json')).issues;
  for(const file of fs.readdirSync('content').filter(f=>f.endsWith('.md'))){
    const fm=load(read('content/'+file).split(/^---\s*$/m)[1]); if(fm.draft) continue;
    const {nodes,get}=dom(fm.slug);
    const article=get('Article');
    const published=fm.published_at instanceof Date?fm.published_at.toISOString().slice(0,10):fm.published_at;
    if(published) assert.equal(article.datePublished,published);
    else if(article.datePublished) assert(issues.some(i=>i.page===fm.slug&&i.code==='publication-source-missing'));
    assert.equal(get('WebPage').datePublished,article.datePublished);
    assert.equal(attr(nodes.find(n=>attr(n,'property')==='article:published_time')??{},'content'),article.datePublished);
    assert.equal(get('FAQPage')?.mainEntity.length??0,faqs.filter(f=>f.page===fm.slug).length);
  }
});
