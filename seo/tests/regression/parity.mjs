// Strict output comparison for internal-only changes. Ignore randomly generated search IDs only.
import { readFileSync, readdirSync } from 'node:fs';
import path, { join } from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const manifest = dir => {
  const hashes = new Map();
  for(const entry of readdirSync(dir,{recursive:true,withFileTypes:true})){
    if(!entry.isFile()) continue;
    const file=join(entry.parentPath,entry.name);
    const content=readFileSync(file);
    let value=content;
    if(file.endsWith('.html')){
      const ids = new Map();
      value=content.toString('utf8').replace(/\b(id|for)="search-([a-z0-9]{1,6})"/g,(match,key,id)=>{
        if(!ids.has(id)) ids.set(id,ids.size);
        return key+'="search-INSTANCE'+ids.get(id)+'"';
      });
    }
    hashes.set(path.relative(dir,file),createHash('sha256').update(value).digest('hex'));
  }
  return hashes;
};
const base=manifest(process.argv[2]),candidate=manifest('dist');
assert(base.size>0);
assert.deepEqual(candidate,base);
console.log('Matched '+base.size+' outputs after normalizing search instance IDs.');
