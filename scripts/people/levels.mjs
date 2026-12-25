// Coarser lists of triangles on the same points, for bake.py. MESHOPT = folder whose node_modules holds the npm package meshoptimizer (MIT).
//   node levels.mjs <folder>     reads <folder>/job.json: { stride, weights, runs: [{ in, out, target, error, flags, lock, drop }] }, pos.f32, att.f32, lock.u8, deep.u8 (points left out by drop) and <in>.u32; writes <out>.u32
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier: M, MeshoptEncoder: E } = await import(pathToFileURL(createRequire(pathToFileURL((process.env.MESHOPT || process.cwd()) + '/')).resolve('meshoptimizer')).href); await M.ready; await E.ready;
const d = process.argv[2], job = JSON.parse(fs.readFileSync(`${d}/job.json`, 'utf8')), read = (n, T) => { const b = fs.readFileSync(`${d}/${n}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const pos = read('pos.f32', Float32Array), att = read('att.f32', Float32Array), lock = read('lock.u8', Uint8Array), deep = fs.existsSync(`${d}/deep.u8`) ? read('deep.u8', Uint8Array) : null;
for (const r of job.runs) {
  let idx = read(`${r.in}.u32`, Uint32Array); if (r.drop && deep) idx = idx.filter((_, i) => { const t = i - (i % 3); return !(deep[idx[t]] && deep[idx[t + 1]] && deep[idx[t + 2]]); }); let [out, err] = r.target ? M.simplifyWithAttributes(idx, pos, 3, att, job.stride, job.weights, r.lock ? lock : null, r.target * 3, r.error, r.flags || []) : [idx, 0];
  if (out.length) { out = Uint32Array.from(out); const [map] = E.reorderMesh(out, true, false), back = new Uint32Array(map.length); map.forEach((n, o) => { if (n !== 0xffffffff) back[n] = o; }); out = out.map((i) => back[i]); } // triangles that share points follow each other
  fs.writeFileSync(`${d}/${r.out}.u32`, Buffer.from(out.buffer, out.byteOffset, out.byteLength)); console.log(r.out, idx.length / 3, '->', out.length / 3, 'error', err.toFixed(4));
}
