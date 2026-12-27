import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { PbfWriter } from 'pbf';
import { Network, Path } from '../src/live/network.js'; import { Train, runCurve, readSubwayFeed } from '../src/live/trains.js';
import { Timetable, serviceDay } from '../src/live/timetable.js'; import { decodeFeed } from '../src/live/gtfsrt.js';
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const net = new Network(J('subway.json')), tt = new Timetable(J('timetable.json'), net);
test('run curve is monotonic and continuous', () => { let p = 0; for (let u = 0; u <= 1.0001; u += 0.001) { const v = runCurve(u, 90); assert.ok(v >= p - 1e-9 && v - p < 0.003); p = v; } assert.equal(runCurve(1, 90), 1); });
test('service day handles both offsets', () => {
  assert.equal(serviceDay(Date.UTC(2026, 11, 21, 21)).zero, Date.UTC(2026, 11, 21, 5) / 1000); // EST
  assert.equal(serviceDay(Date.UTC(2027, 3, 21, 21)).zero, Date.UTC(2027, 3, 21, 4) / 1000);  // EDT
  assert.equal(serviceDay(Date.UTC(2026, 11, 22, 3)).date, '20261221'); });
test('timetable gives a plausible number of trains', () => {
  const rush = tt.running(Date.UTC(2026, 11, 21, 22, 30) / 1000).length, night = tt.running(Date.UTC(2026, 11, 22, 8) / 1000).length;
  console.log('rush', rush, 'night', night); assert.ok(rush > 350 && rush < 750); assert.ok(night > 40 && night < 200); });
test('every timetable train moves smoothly on a connected path', () => {
  const now = Date.UTC(2026, 11, 21, 22, 30) / 1000; let worst = 0, jumps = 0;
  for (const u of tt.running(now)) { const t = new Train(net, u.id); t.update(u, now); assert.ok(!t.path.broken, u.route);
    const { f } = t.path; for (let i = 3; i < f.length; i += 3) { const d = Math.hypot(f[i] - f[i - 3], f[i + 1] - f[i - 2]); if (d > 60) jumps++; if (Math.abs(f[i + 2] - f[i - 1]) > 0.12 * d + 0.4) worst++; }
    let p = null; for (let s = 0; s < 60; s++) { const q = [...t.step(now + s)]; if (p) assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 45); p = q; } }
  console.log({ jumps, steep: worst }); });
test('all pattern hops have geometry', () => { for (const [r, d, , s] of net.patterns) assert.ok(!new Path(net, s, d).broken, r); });
test('GTFS-realtime with NYCT extension decodes', () => {
  const w = new PbfWriter();
  w.writeMessage(1, (_, p) => { p.writeStringField(1, '1.0'); p.writeVarintField(3, 1797890000); }, null);
  w.writeMessage(2, (_, p) => { p.writeStringField(1, 'a'); p.writeMessage(3, (_2, q) => {
    q.writeMessage(1, (_3, r) => { r.writeStringField(1, '090000_1..S03R'); r.writeStringField(5, '1'); r.writeMessage(1001, (_4, x) => { x.writeStringField(1, '01 1500 242/SFT'); x.writeBooleanField(2, true); x.writeVarintField(3, 3); }, null); }, null);
    for (const [s, t] of [['127S', 1797890060], ['128S', 1797890150]]) q.writeMessage(2, (_3, r) => { r.writeMessage(2, (_4, x) => x.writeVarintField(2, t), null); r.writeStringField(4, s); r.writeMessage(1001, (_4, x) => x.writeStringField(2, '1'), null); }, null); }, null); }, null);
  const f = decodeFeed(w.finish()); assert.equal(f.ts, 1797890000);
  const [u] = readSubwayFeed(f, net); assert.equal(u.dir, 'S'); assert.equal(u.assigned, true); assert.equal(u.stops[0].id, '127'); assert.equal(u.stops[0].track, '1');
  const t = new Train(net, u.id); t.update(u, 1797890000); assert.equal(t.path.ids[t.first - 1], '126');
  t.step(1797890000); const w0 = t.where(1797890000); assert.equal(t.path.ids[w0.i], '127'); });
test('the two directions of a line never share a place, except where the real line has one track for both or two on top of each other', () => {
  const near = {}, shared = {}; let sum = 0; for (const [k, e] of net.edges) { const [a, b, d] = k.split('>'), o = net.edges.get(`${b}>${a}>S`), f = e.f; if (d !== 'N' || !o) continue; assert.equal(e.one, o.one, k);
    for (let i = 0; i + 3 < f.length; i += 3) { const dx = f[i + 3] - f[i], dy = f[i + 4] - f[i + 1], L = Math.hypot(dx, dy), n = Math.max(1, Math.round(L / 10)); if (L < 0.5) continue; sum += L; for (let q = 0; q < n; q++) { const u = (q + 0.5) / n, g = net.oppositeGap(a, b, 'N', f[i] + dx * u, f[i + 1] + dy * u, dy / L, -dx / L, 30); if (g !== null && Math.abs(g) < 3) (e.one ? shared : near)[k] = ((e.one ? shared : near)[k] || 0) + L / n; } } }
  assert.ok(sum > 350000); for (const k in near) assert.ok(near[k] < 60 && k === 'D43>D42>N', `${k}: ${Math.round(near[k])} m closer than 3 m`); // Coney Island: the tracks really cross in front of the terminal
  for (const k in shared) { const e = net.edges.get(k); assert.ok(e.one === 2 || e.x || /^S0/.test(k), `${k} shares a track`); } // a middle express track, used in one direction at a time, or the single track of the Franklin shuttle
});
test('trains keep their place from one stretch to the next, and the way through a stop leads straight on', () => {
  for (const p of net.patterns) { const s = p[3], d = p[1]; for (let i = 1; i + 1 < s.length; i++) { const a = net.edges.get(`${s[i - 1]}>${s[i]}>${d}`), b = net.edges.get(`${s[i]}>${s[i + 1]}>${d}`), n = a.f.length; const off = Math.hypot(a.f[n - 3] - b.f[0], a.f[n - 2] - b.f[1]); assert.ok(off < 0.11, `${s[i]} ${d} ${off}`); } }
  for (const id in net.stops) { const N = net.way(id, 'N'), S = net.way(id, 'S'); if (N.head && S.head && N.length === 3 && S.length === 3) assert.ok(N.head.x * S.head.x + N.head.y * S.head.y < 0.3, `${id}: both sides of the station lead the same way`); if (N.length === 3) assert.notEqual(N[0], N[2]); }
});
test('station layouts keep every track continuous and at its platform', () => {
  const n2 = Object.assign(new Network(J('subway.json')), { layouts: J('platforms.json') }); let shifted = 0, worst = 0;
  for (const [r, d, , s] of n2.patterns) { const p = new Path(n2, s, d); shifted += p.cs.filter((c) => c?.sh).length; let a = [...p.point(0, [0, 0, 0])]; for (let x = 5; x < p.len; x += 5) { const b = [...p.point(x, [0, 0, 0])]; worst = Math.max(worst, Math.hypot(b[0] - a[0], b[1] - a[1])); a = b; } assert.ok(worst < 12, `${r}${d} ${worst}`); p.cs.forEach((c) => c && assert.ok(Math.abs(c.sh) < 16, r + c.sh)); }
  console.log('shifted stops', shifted, 'largest step per 5 m', worst.toFixed(1)); assert.ok(shifted > 200); });
test('a train covers a run in the predicted time, within what its motors, brakes and curves allow', async () => {
  const { travel } = await import('../src/live/motion.js'); const f = [], n = 80; for (let k = 0; k <= n; k++) { const a = Math.max(0, Math.min(1.5, (k - 40) * 0.12)); f.push(k <= 40 ? k * 12 : 480 + 100 * Math.sin(a), k <= 40 ? 0 : 100 - 100 * Math.cos(a), 0); } const d = [0]; for (let k = 1; k <= n; k++) d.push(d[k - 1] + Math.max(0.01, Math.hypot(f[k * 3] - f[k * 3 - 3], f[k * 3 + 1] - f[k * 3 - 2])));
  const P = Object.assign(Object.create(Path.prototype), { f, d, _i: 0, at: [0, d[n]] }); for (const span of [60, 90, 150]) { let s = 0, v = 0, top = 0; const dt = 0.1; for (let t = 0; t <= span; t += dt) { const x = travel(P, 0, t, span), w = (x - s) / dt; assert.ok(x >= s - 1e-6); assert.ok(Math.abs(w - v) / dt < 2.2, `${span} ${t} ${w} ${v}`); top = Math.max(top, w); s = x; v = w; } assert.ok(Math.abs(travel(P, 0, span, span) - d[n]) < 1e-6); assert.ok(top < 25); }
});
test('a train stays on the track it came in on when the feed drops the stop it stands at', () => {
  const n3 = Object.assign(new Network(J('subway.json')), { layouts: J('platforms.json') }), t0 = 1797890000, stop = (id, s, track) => ({ id, arr: t0 + s, dep: t0 + s + 25, track }), all = [stop('123', 0, '2'), stop('124', 120, '1'), stop('125', 230, '1')], t = new Train(n3, 'x'); // a 1 on the express track at 72 St
  const u = { route: '1', dir: 'S', stops: all, cur: { stop: '123', status: 1, ts: t0 }, assigned: true, source: 'live', ts: t0 }, at = () => { const i = t.path.ids.indexOf('123'); return [...t.path.point(t.path.at[i], [0, 0, 0])]; };
  t.update(u, t0 + 5); const a = at(); t.update({ ...u, stops: all.slice(1), ts: t0 + 20 }, t0 + 20); const b = at(); assert.ok(t.path.ids.includes('123')); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05, `${a} ${b}`);
  const far = new Train(n3, 'y'); far.update({ ...u, stops: [stop('123', 0, '1'), ...all.slice(1)] }, t0); t.path = far.path; const c = at(); assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1]) > 3); // the two tracks do lie apart
});

test('the M stops on the side of the street where the J goes the other way; everywhere else a train keeps its own side', () => {
  assert.equal(net.platformOf('M13', 'N', 'M12', 'M14') === net.platformOf('M13', 'S', 'M14', 'M12'), false); const a = net.platformOf('M13', 'N', 'M14', 'M12'), b = net.platformOf('M13', 'S', 'M12', 'M14'); assert.ok(a !== b);
  assert.equal(net.platformOf('127', 'N', '128', '126'), 'N'); assert.equal(net.platformOf('127', 'N'), 'N'); const odd = new Set(); for (const k of net.edges.keys()) { const [p, q, d] = k.split('>'); if (net.platformOf(p, d, q) !== d) odd.add(p); if (net.platformOf(q, d, null, p) !== d) odd.add(q); }
  assert.deepEqual([...odd].sort(), ['A42', 'D14', 'M11', 'M12', 'M13', 'M14', 'M16', 'M18']);
});
test('a train whose times keep changing comes into every platform at a run, stops there and opens its doors', () => {
  const N = Object.assign(new Network(J('subway.json')), { layouts: J('platforms.json') }), t0 = 1797890000, D = 1 / 20; let seed = 7, stops = 0, shut = 0, crawl = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [route, dir, ids] of [['D', 'N', ['D22', 'D21', 'D20', 'D17', 'D16', 'D15']], ['1', 'S', ['123', '124', '125', '126', '127', '128']], ['6', 'S', ['621', '622', '623', '624', '625', '626', '627']]]) for (let run = 0; run < 12; run++) {
    const t = new Train(N, `z${run}`), at = ids.map((_, i) => t0 + 60 + i * 95), seen = new Map(); let door = 0;
    const say = (now) => { const up = ids.map((id, i) => ({ id, arr: at[i], dep: at[i] + 25 })).filter((s) => s.dep > now - 2); if (up.length > 1) t.update({ route, dir, stops: up, cur: null, assigned: true, source: 'live', ts: now }, now); return up.length > 1; }; say(t0);
    for (let k = 0; k < 420 / D; k++) { const now = t0 + k * D; if (k && k % (20 / D) === 0) { if (rnd() < 0.6) { const w = (rnd() * 0.9 - 0.2) * 45, i0 = at.findIndex((v) => v > now); if (i0 >= 0) for (let i = i0; i < ids.length; i++) at[i] = Math.max(at[i] + w, now + 3 + (i - i0) * 60); } if (!say(now)) break; }
      t.step(now); const P = t.path, w = t.where(now), open = w.at && t.speed < 0.15 && Math.abs(P.at[w.i] - t.dist) < 3 && t.times[w.i][1] - now > 4; door += Math.max(-D / 2.2, Math.min(D / 1.8, (open ? 1 : 0) - door)); // as in main.js
      for (const id of ids.slice(1, -1)) { const i = P.ids.indexOf(id); if (i < 0) continue; const d = P.at[i] - t.dist; let q = seen.get(id); if (!q) seen.set(id, (q = { crawl: 0, open: 0, past: false })); if (d < 150 && d > -1 && t.speed < 3 && t.speed > 0.05) q.crawl += D; if (i === w.i && door > 0.8 && t.speed < 0.1) q.open += D; if (d < -30) q.past = true; } }
    for (const q of seen.values()) if (q.past) { stops++; if (q.open < 6) shut++; if (q.crawl > 12) crawl++; } }
  assert.ok(stops > 45, `${stops} stops`); assert.ok(shut <= 1, `${shut} of ${stops} with shut doors`); assert.equal(crawl, 0, `${crawl} of ${stops} crept in`);
});
