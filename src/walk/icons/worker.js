// Builds the famous buildings beside the page: the near model of one takes 50 to 200 ms, and it used to come in the middle of a walk past it.
import { FILES } from './files.js';
import { Mason, carver, pages, surfaceSpec, sidOf } from './kit.js';
import { slice } from './slice.js';
import { year } from '../../year.js';

/** m: { file, bin, near, low, sheet: how the sheet of drawings of the page is taken } -> what index.js needs to put the model up, and the lists to hand over without a copy. */
export async function build(m) {
  const { MODELS } = await FILES[m.file](), e = MODELS.find((q) => q.bin === m.bin); if (!e) throw new Error('no such model'); if (m.year) year.take(m.year); carver.low = m.low; pages.take(m.sheet); const had = m.sheet.cells.length, when = e.when, M = new Mason({ near: m.near, low: m.low }); e.build(M);
  const g = M.done(), A = g.attributes, s = A.aS.array, used = new Set(); for (let v = 0; v < s.length; v += 4) used.add(sidOf(s, v)); const walls = m.near ? slice(A.position.array, g.index.array, e.at) : null, fresh = pages.state(had), S = g.boundingSphere, B = g.boundingBox;
  for (const c of fresh.cells) c.pix = pages.pixels(c);
  const o = { bin: m.bin, near: m.near, when, had, sheet: fresh, specs: [...used].map((id) => [id, surfaceSpec(id)]), pos: A.position.array, nor: A.normal.array, uv: A.uv.array, aS: s, aB: A.aB.array, idx: g.index.array, sphere: [S.center.x, S.center.y, S.center.z, S.radius], box: [...B.min.toArray(), ...B.max.toArray()], walls };
  return [o, [o.pos, o.nor, o.uv, o.aS, o.aB, o.idx, ...fresh.cells.map((c) => c.pix?.data).filter(Boolean), ...(walls ? [walls.body.seg, walls.view.seg] : [])].map((a) => a.buffer)];
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage) self.onmessage = async ({ data: m }) => { try { const [o, t] = await build(m); self.postMessage({ id: m.id, ...o }, t); } catch (e) { self.postMessage({ id: m.id, error: String(e?.message || e) }); } };
