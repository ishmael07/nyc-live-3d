// Names and kinds of the raised roads.
import fs from 'node:fs'; const { E }=await import('./lib.mjs'); const o={}; for(const e of E) o[e.i]=[e.name||'',e.ref||'',e.link?1:0,e.hw?1:0,e.bridge||'',e.street?1:0]; fs.writeFileSync('ename.json',JSON.stringify(o)); console.log(Object.keys(o).length);
