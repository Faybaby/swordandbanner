import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'parse5';
import {load} from 'js-yaml';
const read = f=>fs.readFileSync(f,'utf8');
const attr = (n,k)=>n.attrs?.find(a=>a.name===k)?.value;
const walk = n=>[n,...(n.childNodes??[]).flatMap(walk)];
const text = n=>walk(n).filter(x=>x.nodeName==='#text').map(x=>x.value).join('').trim();
const site = JSON.parse(read('site.config.json'));
const origin = 'https://'+site.domain;
function dom(path){
  const nodes=walk(parse(read('dist'+path+'index.html')));
  const graph=JSON.parse(nodes.find(n=>attr(n,'type')==='application/ld+json').childNodes[0].value)['@graph'];
  return {nodes, get:t=>graph.find(n=>n['@type']===t)};
}
test('each list matches the visible card names, URLs and order exactly',()=>{
  for (const {page} of JSON.parse(read('seo/mapping/page-mapping.json')).filter(r=>r.page==='/'||r.page==='/guides/'||r.page.startsWith('/category/'))){
    const {nodes,get}=dom(page);
    const cards=nodes.filter(n=>attr(n,'class')?.split(' ').includes('guide-card-title')).map(n=>{
      const a=walk(n).find(n=>n.tagName==='a');
      assert.equal(n.tagName,page.startsWith('/category/')?'h2':'h3');
      return {url:new URL(attr(a,'href'),origin+page).href,name:text(a)};
    });
    assert.ok(cards.length);
    const targets=get('ItemList').itemListElement.map(({url,name})=>({url,name}));
    assert.deepEqual(targets,cards,page);
    assert.equal(new Set(targets.map(t=>t.url)).size,targets.length);
  }
});
test('the visible calculator is separate from the game and references the site publisher',()=>{
  const {nodes,get}=dom('/');
  const app=get('WebApplication'), game=get('VideoGame');
  assert.equal(game.name,site.gameName);
  assert.equal(game.sameAs,site.steamUrl);
  assert.equal(app.about['@id'],game['@id']);
  assert.equal(app.publisher['@id'],get('Organization')['@id']);
  assert.equal(app.isPartOf['@id'],get('WebSite')['@id']);
  assert.equal(app.url,origin+'/#wage-planner');
  const tool=walk(nodes.find(n=>attr(n,'id')==='tool'));
  assert.equal(app.name,text(tool.find(n=>attr(n,'id')==='tool-heading')));
  assert.deepEqual(app.featureList,tool.filter(n=>attr(n,'data-mode-tab')).map(text));
});
test('only explicit first publication dates appear in HTML, JSON-LD and the feed',()=>{
  const faqs=JSON.parse(read('seo/knowledge/faq-library.json'));
  const items=read('dist/feed.xml').match(/<item>[\s\S]*?<\/item>/g);
  for(const file of fs.readdirSync('content').filter(f=>f.endsWith('.md'))){
    const fm=load(read('content/'+file).split(/^---\s*$/m)[1]); if(fm.draft) continue;
    const {nodes,get}=dom(fm.slug);
    const article=get('Article');
    const published=fm.published_at instanceof Date?fm.published_at.toISOString().slice(0,10):fm.published_at?.slice(0,10);
    const item=items.find(s=>s.includes('<guid>'+origin+fm.slug+'</guid>'));
    assert.ok(item,fm.slug);
    assert.equal(item.match(/<pubDate>([^<]*)<\/pubDate>/)?.[1],published?new Date(published).toUTCString():undefined);
    assert.equal(article.datePublished,published);
    assert.equal(get('WebPage').datePublished,published);
    assert.equal(attr(nodes.find(n=>attr(n,'property')==='article:published_time')??{},'content'),published);
    assert.equal(get('WebPage').dateModified,article.dateModified);
    assert.equal(get('FAQPage')?.mainEntity.length??0,faqs.filter(f=>f.page===fm.slug).length);
  }
});
