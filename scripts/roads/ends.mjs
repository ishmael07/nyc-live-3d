// Where the raised roads end, and how high.
import fs from 'node:fs'; const { E,hills }=await import('./lib.mjs'); const o=[]; for(const e of E){ if(!e.Z||e.ghost) continue; const n=e.x.length-1; for(const k of [0,n]){ o.push([e.x[k],e.y[k],e.Z[k],e.w,e.z[k],e.street?1:0,e.i].map((v)=>+v.toFixed(2))); } } fs.writeFileSync('ends.json',JSON.stringify(o)); console.log(o.length);
