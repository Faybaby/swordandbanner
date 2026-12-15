// Isolated tooling. The site's own build and deployment configuration stay untouched.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const [mode,...args]=process.argv.slice(2);
const exec=(command,argv)=>execFileSync(command,argv,{stdio:'inherit'});
const run=(file,...opts)=>exec(process.execPath,['seo/'+file+'.mjs',...opts]);
switch(mode){
  case 'ci':
    exec(process.platform==='win32'?'npm.cmd':'npm',['run','build']);
    run('scripts/validation/check'); break;
  case 'check': run('scripts/validation/check'); break;
  case 'refresh':
    run('scripts/audit/static');
    run('scripts/extraction/knowledge');
    run('scripts/extraction/benchmark');
    run('scripts/validation/budget','--report');
    run('scripts/experiments/retrieval');
    break;
  case 'browser': run('tests/regression/browser',...args); break;
  case 'live': run('scripts/monitoring/live'); break;
  case 'gsc': case 'geo': run('scripts/reporting/'+mode,...args); break;
  default: throw Error('Use ci, check, refresh, browser, live, gsc or geo');
}
