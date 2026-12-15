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
    edit('index.html',html=>html.replace('rel="canonical"','rel="invalid"').replace('href="/#tool"','href="/#no-such-anchor"').replace('"@type":"WebSite"','"@type":"Unknown"'));
    edit('robots.txt',s=>s.replace('Allow: /','Disallow: /'));
    edit('sitemap.xml',s=>s.replace('</urlset>','</broken>'));
    edit('search/index.html',s=>s.replace('content="noindex','content="index'));
    edit('guides/troop-pay-payroll-reserve/index.html',s=>s.replace(/"acceptedAnswer":\{"@type":"Answer","text":"/,'$&A made up answer '));
    const result=spawnSync(process.execPath,['seo/scripts/audit/static.mjs','--dist',bad,'--out',path.join(root,'report')],{encoding:'utf8'});
    assert.equal(result.status,1,result.stderr);
    for (const word of ['canonical','missing-fragment','missing-node','review-robots-change','invalid-xml','robots-policy','faq-not-in-html'])
      assert.ok(result.stdout.includes(word),word+' '+result.stderr);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
