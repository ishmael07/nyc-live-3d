// Lets a piece of the city run for minutes or hours and says what went wrong, one line per fault.
//   node scripts/check/run.mjs canal --min 5 --seed 7 --hour 14          one place
//   node scripts/check/run.mjs quick                                     eight places, five minutes each (one process per place)
//   node scripts/check/run.mjs all --min 30 --slices 6                   everything, for the night
//   --mode stand | walk | drive | road     what the player does    --wx rain | snow | ice    --low    --slow (all answers of the map fail now and then: FLAKY=5)    --show T1   every fault of a rule
import { PLACES, QUICK } from './places.mjs';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]?.startsWith('--') || argv[i + 1] == null ? true : argv[i + 1]; }, what = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'quick';
if (PLACES[what]) {
  const { one } = await import('./slice.mjs'), r = await one(what, { seed: +arg('seed', 7), hour: +arg('hour', 14), min: +arg('min', 5), mode: arg('mode', 'walk'), wx: arg('wx', ''), quality: arg('low', false) ? 'low' : 'high', dt: +arg('dt', 0.05), show: arg('show', '') || '', end: +arg('end', 105) }); console.log(r.text); if (arg('json', false)) console.log(`JSON ${JSON.stringify(r.counts)}`); process.exit(0);
} else {
  const { spawnSync } = await import('node:child_process'), list = what === 'all' ? Object.keys(PLACES) : what.includes(',') ? what.split(',') : QUICK, min = arg('min', '5'), slices = +arg('slices', 1), HOURS = [14, 8.5, 17.5, 23.8, 3, 12.5], MODES = ['walk', 'drive', 'stand', 'road', 'walk', 'drive'], WX = ['', '', 'rain', '', '', 'snow'], sum = {}; let bad = 0;
  for (const p of list) for (let k = 0; k < slices; k++) {
    const seed = +arg('seed', 7) + k * 13, a = [new URL('./run.mjs', import.meta.url).pathname, p, '--min', min, '--seed', seed, '--hour', arg('hour', HOURS[k % 6]), '--mode', arg('mode', MODES[k % 6]), ...(arg('wx', WX[k % 6]) ? ['--wx', arg('wx', WX[k % 6])] : []), ...(arg('low', false) ? ['--low'] : []), '--json', '--end', arg('end', '105')].map(String), r = spawnSync(process.execPath, ['--max-old-space-size=1400', ...a], { encoding: 'utf8', maxBuffer: 1e8, env: process.env }), t = r.stdout || ''; console.log(t.split('\n').filter((l) => !l.startsWith('JSON')).join('\n').trim() || `${p}: ${r.stderr.slice(-400)}`); const j = /JSON (.*)/.exec(t); if (!j) { bad++; continue; } for (const [q, n] of Object.entries(JSON.parse(j[1]))) sum[q] = (sum[q] || 0) + n;
  } console.log(`\nALL ${list.length * slices} slices: ${Object.entries(sum).map(([k, n]) => `${k} ${n}`).join(' · ')}${bad ? ` · ${bad} did not finish` : ''}`);
}
