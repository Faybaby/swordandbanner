import {test} from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('a bad build is rejected without touching the real output',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'sword-seo-'));
  try {
    const bad=path.join(root,'dist');
    fs.cpSync('dist',bad,{recursive:true});
    const edit=(file,fn)=>{
      const p=path.join(bad,file),old=fs.readFileSync(p,'utf8'),changed=fn(old);
      assert.notEqual(old,changed,file);
      fs.writeFileSync(p,changed);
    };
    edit('index.html',html=>html.replace('rel="canonical"','rel="invalid"').replace('href="/#wage-planner"','href="/#no-such-anchor"').replace('"@type":"WebSite"','"@type":"Unknown"'));
    edit('index.html',html=>html.replaceAll('/guides/troop-pay-payroll-reserve/#ledger','/guides/troop-pay-payroll-reserve/'));
    edit('index.html',html=>html.replace('www.youtube.com/watch?v=xSYbPoh6yCA','www.youtube.com/'));
    edit('guides/index.html',html=>html.replace('</main>', `
      <a href="../index.html?ref=test#tool">home</a>
      <a href="https://swordandbannerguide.com/guides/index.html#invalid-fragment">guides</a>
      <a href="https://other.example/index.html">external</a></main>`));
    edit('_redirects',s=>s+'\n/about/index.html / 301\n');
    edit('robots.txt',s=>s.replace('Allow: /','Disallow: /'));
    edit('sitemap.xml',s=>s.replace('</urlset>','</broken>'));
    edit('search/index.html',s=>s.replace('content="noindex','content="index'));
    edit('guides/troop-pay-payroll-reserve/index.html',s=>s.replace(/"acceptedAnswer":\{"@type":"Answer","text":"/,'$&A made up answer '));
    edit('guides/troop-pay-payroll-reserve/index.html',s=>s.replace(/(<tr\b[^>]*\s)data-ledger-row\b/,'$1data-missing-row'));
    const result=spawnSync(process.execPath,['seo/scripts/audit/static.mjs','--dist',bad,'--out',path.join(root,'report')],{encoding:'utf8'});
    assert.equal(result.status,1,result.stderr);
    const problems=JSON.parse(fs.readFileSync(path.join(root,'report/technical/crawl-audit.json'))).issues;
    assert.deepEqual(problems.filter(i=>i.code==='noncanonical-index-link').map(i=>i.detail),
      ['../index.html?ref=test#tool','https://swordandbannerguide.com/guides/index.html#invalid-fragment']);
    assert.ok(problems.some(i=>i.code==='missing-fragment'&&i.detail.endsWith('#invalid-fragment')));
    const reportDir=path.join(root,'report/technical');
    const codes=fs.readdirSync(reportDir).flatMap(file=>JSON.parse(fs.readFileSync(path.join(reportDir,file))).issues.map(i=>i.code));
    for (const word of ['non-root-internal-link','unexpected-redirect','canonical-policy','missing-fragment','missing-node','review-robots-change','invalid-xml','robots-policy','faq-not-in-html',
      'missing-ledger-link','missing-static-ledger-data','missing-video-link'])
      assert.ok(codes.includes(word),word+' missing from '+codes.join(', '));
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
