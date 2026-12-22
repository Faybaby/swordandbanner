// Offline, uncompressed bytes. Explicitly review increases against a fixed baseline.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { parse } from 'parse5';
const size = p=>fs.statSync(p).size;
const sum = a=>a.reduce((x,y)=>x+y,0);
function measure(root) {
  const files=fs.readdirSync(root,{recursive:true}).map(p=>join(root,p));
  const html=files.filter(p=>p.endsWith('.html'));
  // Charge the actual high-priority asset even when comparing a previous release.
  const doc=parse(fs.readFileSync(join(root,'index.html'),'utf8'));
  const head=doc.childNodes.find(n=>n.tagName==='html').childNodes.find(n=>n.tagName==='head');
  const preloads=head.childNodes.filter(n=>n.tagName==='link')
    .map(n=>Object.fromEntries(n.attrs.map(a=>[a.name,a.value])))
    .filter(link=>link.rel==='preload' && link.as==='image').map(link=>link.href);
  assert(preloads.length && preloads.every(p=>p.startsWith('/images/')), 'Expected a local homepage image preload');
  return {home:size(join(root,'index.html')), largestPage:Math.max(...html.map(size)), totalHtml:sum(html.map(size)),
    css:sum(files.filter(p=>p.endsWith('.css')).map(size)), hero:Math.max(...preloads.map(p=>size(join(root,p)))),
    executableJs:sum(files.filter(p=>p.endsWith('.js')).map(size))+
      sum(html.map(p=>sum([...fs.readFileSync(p,'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
        .filter(m=>!m[1].includes('application/ld+json')).map(m=>Buffer.byteLength(m[2])))))};
}
const file='seo/benchmarks/baseline/bytes.json';
if(process.argv[2]==='--baseline'){
  assert(process.argv[3] && /^[a-f0-9]{40}$/.test(process.argv[4]));
  fs.writeFileSync(file,JSON.stringify({revision:process.argv[4],bytes:measure(process.argv[3])},null,2)+'\n');
}
const baseline=JSON.parse(fs.readFileSync(file));
const bytes=measure('dist');
const rules=JSON.parse(fs.readFileSync('seo/config/quality-rules.json'));
assert(!fs.existsSync('dist/seo'),'Internal datasets cannot be deployed');
const indexBytes=size('dist/search-index.json');
assert(indexBytes<=rules.searchIndexLimit,'Search index over budget: '+indexBytes);
for(const [k,v] of Object.entries(bytes)){
  const max=Math.ceil(baseline.bytes[k]*(1+rules.maxRelativeGrowth[k]))+rules.knowledgeGrowthBytes[k];
  assert(v<=max, k+' exceeds review threshold: '+v+' > '+max);
}
console.log('Within size budgets', bytes);
if(process.argv.includes('--report')) fs.writeFileSync('seo/technical/performance-audit.json',JSON.stringify({
  baseline,bytes,indexBytes,knowledgeGrowthBytes:rules.knowledgeGrowthBytes,scope:'Local file bytes. JS counts repeated inline code across pages, excluding JSON-LD. Browser lab timings recorded separately.',
  field:{LCP:null,INP:null,CLS:null},status:'within internal byte thresholds'
},null,2)+'\n');
