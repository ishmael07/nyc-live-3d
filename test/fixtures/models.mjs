// As if all models of src/walk/cars/models.js were there: whoever has no row in the table yet borrows that of its nearest likeness, stretched to its own size. Import this before anything that reads the table.
import TABLE from '../../src/walk/cars/table.js';
import { MODELS, likeness } from '../../src/walk/cars/models.js';
const real = Object.keys(TABLE), scale = (v, s) => (Array.isArray(v) ? v.map((q, i) => (Array.isArray(q) ? scale(q, s) : q * s[i % 3])) : v);
/** Name of the made-up ones → name of the one whose files they borrow. */
export const made = {};
for (const n of Object.keys(MODELS)) {
  if (TABLE[n]) continue; const from = likeness(n, real), I = TABLE[from], s = MODELS[n].size.map((q, i) => q / I.size[i]), q = structuredClone(I); q.size = MODELS[n].size.slice(); q.hub = [I.hub[0] * s[0], I.hub[1] * s[0], I.hub[2] * s[1], I.hub[3] * s[1], I.hub[4]]; for (const k in q.lamps) q.lamps[k] = scale(I.lamps[k], s); if (MODELS[n].lamp) q.roof ||= [-0.2, 0, q.size[2]]; TABLE[n] = q; made[n] = from;
}
/** before: the sixteen there were when only the first cars had been made (a table that holds no more must still fill the streets). */
export const all = Object.keys(TABLE), before = 'crown mkz charger tesla prius impala jeep patrol pickup suv wagon cop van medic truck mini'.split(' ');
