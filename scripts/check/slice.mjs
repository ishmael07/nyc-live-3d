// One place, one seed, some minutes: the city runs, the rules look on.
import { world, clock, waiting } from './world.mjs';
import { PLACES } from './places.mjs';
import { watch, RULES } from './rules.mjs';
import { player } from './player.mjs';
export const WX = { rain: { rain: 0.8, wet: 0.9 }, snow: { snow: 0.8, wet: 0.3, white: 1 }, ice: { wet: 0.5, white: 0.2, ice: 1 } };
export async function one(name, { seed = 7, hour = 14, min = 5, mode = 'walk', wx = '', quality = 'high', dt = 0.05, show = '', end = 1e9 } = {}) {
  const t0 = clock.real(), p = PLACES[name], W = await world(p[1], p[2], { seed, hour, quality, weather: WX[wx] || {} }), t1 = clock.real(), R = watch(W); player(W, mode); const n = Math.round((min * 60) / dt); let i = 0; for (; i < n; i++) { W.step(dt); R.look(dt); if (i % 100 === 0) { const w = clock.real(); do await new Promise((r) => setTimeout(r, 0)); while (waiting() && clock.real() - w < 60000); /* the next streets come in these pauses, all that were asked for, or a slow machine would see another city than a fast one */ if (clock.real() - t0 > end * 1000) break; } }
  const ms = clock.real() - t1, by = new Map(), text = []; for (const f of R.out) { const k = f.rule; if (!by.has(k)) by.set(k, []); by.get(k).push(f); } const S = R.sum, counts = Object.fromEntries([...by].map(([k, l]) => [k, l.length])); counts.min = +(W.t / 60).toFixed(1); counts.passed = S.passed;
  text.push(`${name} seed ${seed} ${hour}h ${mode}${wx ? ' ' + wx : ''}${quality === 'low' ? ' low' : ''}: ${(W.t / 60).toFixed(1)} min${i < n ? ' (cut short)' : ''}, ${(ms / i).toFixed(1)} ms a step, ${(S.cars / S.looks).toFixed(0)} cars at ${(S.v / (S.n || 1)).toFixed(1)} m/s, ${(S.passed / (W.t / 60)).toFixed(0)} streets a minute | ${[...by].sort().map(([k, l]) => `${k} ${l.length}`).join(' · ') || 'no fault'}`);
  for (const [k, l] of [...by].sort()) { const all = String(show).split(',').includes(k); if (!all) text.push(`  ${k} ${RULES[k]}`); for (const f of all ? l : l.slice(0, 3)) { const { rule, a, b, ...o } = f; text.push(`  FAIL ${rule} ${name} seed=${seed} t=${o.t} ${o.who} x=${o.x} y=${o.y} z=${o.z} ${o.away} m away${o.deep ? ` deep=${o.deep.toFixed(2)}` : ''}${o.for ? ` for=${o.for.toFixed(1)}s` : ''}${o.v ? ` v=${o.v}` : ''}${o.turn ? ` turning=${o.turn}` : ''}${o.leg ? ` ${o.leg}` : ''}`); } } return { text: text.join('\n'), counts, W, R };
}
