// Grows the trees and draws their twigs away from the frame loop: a big plane takes 50 ms, its twigs 100, and a street has eight kinds.
import { SPECIES, buildTree, twigs } from './treegen.js';

self.onmessage = ({ data: m }) => {
  const S = SPECIES[m.name]; if (!S) return;
  if (m.lod === undefined) { const t = twigs(S, m.season, m.size); self.postMessage({ key: m.key, twigs: t }, [t.data.buffer]); return; }
  const t = buildTree(S, m.seed, m.lod, { street: m.street, leafy: m.leafy }), all = [...Object.values(t.wood), ...Object.values(t.fine)]; self.postMessage({ key: m.key, tree: t }, all.map((a) => a.buffer));
};
