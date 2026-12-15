import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const config=JSON.parse(fs.readFileSync('site.config.json'));
const build=process.argv.includes('--build');
if(config.domain!=='swordandbannerguide.com' || config.siteMode!=='mixed'){
  if(build) process.exit(0);
  throw Error('Select the Sword mixed profile');
}
const run=(script,...args)=>execFileSync(process.execPath,['seo/scripts/'+script+'.mjs',...args],{stdio:'inherit'});
const tmp=fs.mkdtempSync(path.join(tmpdir(),'sword-audit-'));
try {
  run('audit/static','--out',tmp);
  run('validation/budget');
  if(!build) {
    for(const file of fs.readdirSync(tmp,{recursive:true}).filter(p=>p.endsWith('.json'))){
      const local=fs.readFileSync(path.join('seo',file),'utf8');
      assert(local===fs.readFileSync(path.join(tmp,file),'utf8'),'Regenerate and review '+file+' via node seo/run.mjs refresh');
    }
    run('extraction/knowledge','--check');
    run('extraction/benchmark','--check');
    run('experiments/retrieval','--check');
    const tests=fs.readdirSync('seo/tests',{recursive:true}).filter(p=>p.endsWith('.test.mjs')).map(p=>path.join('seo/tests',p));
    execFileSync(process.execPath,['--test',...tests],{stdio:'inherit'});
  }
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
