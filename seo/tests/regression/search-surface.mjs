// Compare two local builds for a change that must preserve discovery and search entry points.
// Unlike parity.mjs, JSON-LD, styles and internal document structure may differ.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {parse} from 'parse5';

const [baseline, current='dist']=process.argv.slice(2);
assert(baseline, 'Pass the previous build directory');
const htmlFiles=dir=>readdirSync(dir,{recursive:true}).filter(name=>name.endsWith('.html')).sort();
const files=htmlFiles(baseline);
assert.ok(files.includes('index.html'));
assert.deepEqual(htmlFiles(current), files, 'HTML route set changed');
for (const name of ['robots.txt','sitemap.xml','_redirects','_headers','search-index.json']) {
  assert.ok(readFileSync(join(baseline,name)).equals(readFileSync(join(current,name))), name+' changed');
}
function signals(file) {
  const entries=[];
  function visit(node) {
    const attrs=Object.fromEntries((node.attrs??[]).map(({name,value})=>[name,value]));
    const key=attrs.name??attrs.property;
    if (node.tagName==='meta' && ['description','robots','googlebot','bingbot','og:url'].includes(key))
      entries.push([key,attrs.content]);
    if (node.tagName==='link' && ['canonical','alternate'].includes(attrs.rel))
      entries.push([attrs.rel,attrs.href,attrs.hreflang]);
    if (node.tagName==='a') entries.push(['a',attrs.href,attrs.rel]);
    if (node.tagName==='title' || node.tagName==='h1')
      entries.push([node.tagName,content(node).replace(/\s+/g,' ').trim()]);
    node.childNodes?.forEach(visit);
  }
  function content(n) {
    return n.nodeName==='#text' ? n.value : (n.childNodes??[]).map(content).join('');
  }
  visit(parse(readFileSync(file,'utf8')));
  return entries;
}
for (const name of files) {
  assert.deepEqual(signals(join(current,name)),signals(join(baseline,name)),name);
}
console.log('Unchanged routes and search signals across '+files.length+' HTML files.');
