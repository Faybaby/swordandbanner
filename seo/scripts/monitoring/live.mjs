// Run explicitly after publishing. Only public GETs against the project's fixed host.
// No redirect following, bot spoofing, credentials, retries or sitemaps as URL inputs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { parse } from 'parse5';
import { navigation } from './navigation.mjs';
const origin = 'https://swordandbannerguide.com';
const paths = [
  ['/',200], ['/robots.txt',200], ['/sitemap.xml',200],
  ['/guides/',200], ['/guides/recruitment-settlement-specialty/',200],
  ['/wiki/',200], ['/faq/',200], ['/category/reference/',200], ['/llms.txt',200],
  ['/help/',404], ['/disclaimer/',404], ['/feedback/',404],
  ['/library/',301,'/wiki/'], ['/library/guides/demo-vs-full-game/index.html',301,'/guides/demo-vs-full-game/'],
  ['/library/does-not-exist-20261215/',404]
];
function snapshot(html, path) {
  const document = parse(html);
  const nodes = document.childNodes.find(n=>n.tagName==='html').childNodes.find(n=>n.tagName==='head').childNodes;
  const lookup = (key,value,name) => nodes.find(n=>n.attrs?.some(a=>a.name===key && a.value===value))?.attrs.find(a=>a.name===name)?.value;
  const graph = nodes.filter(n=>n.attrs?.some(a=>a.value==='application/ld+json')).flatMap(n=>JSON.parse(n.childNodes[0].value)['@graph']??[]);
  return {...navigation(document, origin+path), title:nodes.find(n=>n.tagName==='title')?.childNodes[0]?.value, canonical:lookup('rel','canonical','href'),
    robots:lookup('name','robots','content'),schema:graph.map(n=>n['@type']).sort()};
}
for (const [path,expected,location] of paths) {
  await wait(800);
  try {
    const output = execFileSync('curl',['-q','-sS','--compressed','--max-time','15','--max-filesize','1500000',
      '--write-out','\n%{http_code}\n%{redirect_url}\n%header{x-robots-tag}',origin+path],{encoding:'utf8',maxBuffer:1800000});
    const parts=output.split('\n'), xRobots=parts.pop(), redirect=parts.pop(), status=Number(parts.pop());
    const body=parts.join('\n'), problems=[];
    let indexLinks;
    if (status!==expected) problems.push('status expected '+expected);
    if (location && redirect!==origin+location) problems.push('Location expected '+origin+location);
    if (expected===200) {
      const local=readFileSync('dist'+path+(path.endsWith('/')?'index.html':''),'utf8');
      if (xRobots) problems.push('review X-Robots-Tag');
      if (path.endsWith('/')) {
        const actual=snapshot(body,path), built=snapshot(local,path);
        indexLinks=actual.indexLinks.length;
        for(const key of Object.keys(built)) if(JSON.stringify(actual[key])!==JSON.stringify(built[key])) problems.push('build differs: '+key);
      } else if(body.trim()!==local.trim()) problems.push('build differs');
    }
    console.log(JSON.stringify({at:new Date().toISOString(),path,status,redirect,xRobots,indexLinks,problems}));
    if(problems.length) process.exitCode=1;
  } catch (e) {console.error(path,'not verified',e.code??e.name);process.exitCode=1;}
}
