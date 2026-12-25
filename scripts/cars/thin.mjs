// Fewer triangles for the detail levels of a car. node thin.mjs <folder with meshoptimizer's node_modules> <job file> <result file>, called by bake.py.
// The job: a line of JSON, then float32 positions (3 per vertex), float32 attributes (k per vertex), uint32 indices. groups: [{ first, count, w (how much error it bears), least }], levels: [{ total, groups: [numbers] , most }].
import { readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [, , where, from, to] = process.argv, { MeshoptSimplifier: M } = await import(pathToFileURL(join(where, 'node_modules/meshoptimizer/index.js')).href); await M.ready; M.useExperimentalFeatures = true;
const B = readFileSync(from), nl = B.indexOf(10), J = JSON.parse(B.subarray(0, nl)), D = B.buffer.slice(B.byteOffset + nl + 1, B.byteOffset + B.length); let o = 0;
const P = new Float32Array(D, o, J.n * 3); o += J.n * 12; const A = new Float32Array(D, o, J.n * J.k); o += J.n * J.k * 4; const I = new Uint32Array(D, o, J.m);
const out = [], head = [];
for (const L of J.levels) {
  const run = (e) => L.groups.map(([g, w, flags, least]) => { const G = J.groups[g], S = I.slice(G.first, G.first + G.count); if (!S.length) return S; const [r] = M.simplifyWithAttributes(S, P, 3, A, J.k, J.weights, null, Math.min(S.length, 3 * (least || 0)), e * w, ['ErrorAbsolute', ...(flags || [])]); return r; });
  let a = 1e-5, b = L.most || 0.5, best = run(b), size = (R) => R.reduce((s, r) => s + r.length / 3, 0); for (let i = 0; i < 13; i++) { const e = Math.sqrt(a * b), R = run(e); if (size(R) > L.total) a = e; else { b = e; best = R; } }
  head.push({ e: b, parts: best.map((r) => r.length / 3) }); out.push(...best);
}
writeFileSync(to, Buffer.concat([Buffer.from(JSON.stringify(head) + '\n'), ...out.map((r) => Buffer.from(r.buffer, r.byteOffset, r.byteLength))]));
