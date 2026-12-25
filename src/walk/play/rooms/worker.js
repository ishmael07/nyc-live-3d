// Furnishes rooms off the main thread: a full shop takes up to half a second.
import { build } from './build.js';
onmessage = ({ data }) => { let r = null, error = ''; try { r = build(data.o); } catch (e) { error = String(e?.message || e); } const t = []; if (r) for (const a of [r.solid, r.glass, ...r.leaves.flatMap((l) => [l.solid, l.glass])]) if (a) for (const k of ['pos', 'nor', 'uv', 'col', 'mat', 'idx', 'lit']) t.push(a[k].buffer); postMessage({ id: data.id, r, error }, [...new Set(t)]); };
