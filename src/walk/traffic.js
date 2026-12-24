// Cars that drive the real streets: lanes, one-way rules, lights, queues, and brakes for people. Parked ones line the kerbs.
import * as THREE from 'three';
import { TYPES, PAINTS, WHITE, BLACK, YELLOW, GREENCAB, WHEEL, carMaterial } from './cars.js';
import { light, phase } from './signals.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createTraffic({ streets, quality, buses }) {
  const low = quality === 'low', group = new THREE.Group(), N = low ? 20 : 46, R = low ? 130 : 210, cars = [], parked = new Map(), MAXP = low ? 90 : 260; let seedN = 1; const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647); seedN = (Date.now() % 2147483000) + 1;
  // three levels of detail for each kind: near, middle, far
  const sets = TYPES.map((T, t) => { const mats = [carMaterial(t, { fine: !low }), carMaterial(t, { fine: false })]; return [true, false, null].map((fine) => { const mat = mats[fine ? 0 : 1], max = fine ? 14 : fine === false ? 90 : 160, g = T.geo(fine); g.setAttribute('drive', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)); const m = new THREE.InstancedMesh(g, mat, max); m.setColorAt(0, YELLOW); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = fine !== null; m.receiveShadow = true; m.count = 0; group.add(m); return m; }); });
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; const bg = bc.getContext('2d'); bg.filter = 'blur(7px)'; bg.fillRect(14, 14, 36, 36); const blobM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), color: 0, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }), blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.45, 1.55), blobM, N + MAXP + 40); blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 4; group.add(blobs);
  // headlights on the asphalt
  const hc = document.createElement('canvas'); hc.width = 128; hc.height = 64; { const g = hc.getContext('2d'); for (const y of [22, 42]) { const r = g.createRadialGradient(6, y, 1, 44, y, 74); r.addColorStop(0, 'rgba(255,240,214,.9)'); r.addColorStop(0.35, 'rgba(255,236,205,.34)'); r.addColorStop(1, 'rgba(255,236,205,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = r; g.beginPath(); g.moveTo(2, y - 3); g.lineTo(128, y - 30); g.lineTo(128, y + 30); g.lineTo(2, y + 3); g.fill(); } }
  const beamT = new THREE.CanvasTexture(hc); beamT.colorSpace = THREE.SRGBColorSpace; const beamM = new THREE.MeshBasicMaterial({ map: beamT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }), beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 5.2).translate(6.3, 0, 0), beamM, N + 4); beams.frustumCulled = false; beams.count = 0; beams.renderOrder = 6; group.add(beams);
  const M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1);

  // 0 sedan 1 suv 2 cab (suv) 3 cab (sedan) 4 van 5 box truck 6 big suv 7 cab (minivan) 8 police 9 pickup 10 minivan. Shares counted on Midtown street photos; moving, then parked.
  const MOVE = [[0, 0.16], [1, 0.19], [6, 0.15], [7, 0.085], [2, 0.07], [3, 0.045], [4, 0.13], [5, 0.06], [9, 0.04], [10, 0.05], [8, 0.02]], PARK = [[0, 0.24], [1, 0.32], [6, 0.18], [4, 0.13], [9, 0.05], [10, 0.05], [7, 0.01], [8, 0.02]], among = (L, r) => { for (const [t, w] of L) if ((r -= w) < 0) return t; return L[0][0]; };
  const pickType = (r) => among(MOVE, r), paintOf = (t, r) => (t === 2 || t === 3 || t === 7 ? (r > 0.93 ? GREENCAB : YELLOW) : t === 8 ? WHITE : t === 4 || t === 5 ? (r < 0.7 ? WHITE : PAINTS[Math.floor(r * 97) % PAINTS.length]) : (t === 6 || t === 0) && r < 0.3 ? BLACK : PAINTS[Math.floor(r * 997) % PAINTS.length]);
  streets.on.add.push((c) => { const a = c.props.cars, L = []; for (let i = 0; i < a.length; i += 4) { const s = a[i + 3], r2 = (s * 97.31) % 1; const t = among(PARK, s); L.push({ x: a[i], y: a[i + 1], h: a[i + 2], t, col: paintOf(t, r2), roll: s * 9, brake: 0, on: 0, hire: 0, no: Math.floor(s * 5231) % 8, z: 0 }); } if (L.length) { parked.set(`${c.i},${c.j}`, L); still = null; } });
  streets.on.drop.push((c) => { parked.delete(`${c.i},${c.j}`); still = null; });
  let still = null, sx = 1e9, sy = 0;

  // ---------------------------------------------------------------- roads
  const G = (k) => streets.tiles.get(k), pose = [0, 0, 0];
  function prep(g) { if (g.prep) return g; g.prep = true; g.out = g.nodes.map(() => []); g.edges.forEach((e, i) => { const n = e.pts.length / 2, s = new Float32Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(e.pts[k * 2] - e.pts[k * 2 - 2], e.pts[k * 2 + 1] - e.pts[k * 2 - 1]); e.s = s; e.len = s[n - 1]; e.lanes ||= []; e.ways = [1, -1].map((d) => e.lanes.filter((l) => l.dir === d).sort((a, b) => (a.o - b.o) * d)); if (e.rank > 4 || !e.lanes.length || e.len < 3) return; if (e.ways[0].length) g.out[e.a].push([i, 1]); if (e.ways[1].length) g.out[e.b].push([i, -1]); }); g.big = g.edges.map((e, i) => [i, e]).filter(([, e]) => e.rank <= 4 && e.len > 14 && e.lanes.length); return g; }
  function at(e, d, o, u, out = pose) { const s = clamp(d > 0 ? u : e.len - u, 0, e.len); let k = 1; const n = e.s.length; while (k < n - 1 && e.s[k] < s) k++; const f = (s - e.s[k - 1]) / (e.s[k] - e.s[k - 1] || 1), ax = e.pts[k * 2 - 2], ay = e.pts[k * 2 - 1], bx = e.pts[k * 2], by = e.pts[k * 2 + 1], l = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l, uy = (by - ay) / l; out[0] = ax + (bx - ax) * f - uy * o; out[1] = ay + (by - ay) * f + ux * o; out[2] = Math.atan2(uy * d, ux * d); return out; }
  const stopAt = (e, d) => (d > 0 ? e.stop[1] : e.len - e.stop[0]), startAt = (e, d) => (d > 0 ? e.stop[0] : e.len - e.stop[1]), wayOf = (e, d) => e.ways[d > 0 ? 0 : 1];
  function plan(c) { // the way through the next junction
    const g = G(c.k), e = g.edges[c.e], n = c.d > 0 ? e.b : e.a, all = g.out[n].filter(([i]) => i !== c.e); c.next = null; if (!all.length) return; const p = at(e, c.d, 0, e.len).slice(), L = all.map(([i, d]) => { const f = g.edges[i], q = at(f, d, 0, 0), a = wrap(q[2] - p[2]); return { i, d, a, w: Math.abs(a) < 0.5 ? 6 : Math.abs(a) < 2.2 ? 1.1 : 0.02, f }; }); let sum = 0; for (const l of L) sum += l.w * (l.f.rank <= 2 ? 1.5 : 1); let r = rnd() * sum, l = L[0]; for (l of L) { r -= l.w * (l.f.rank <= 2 ? 1.5 : 1); if (r <= 0) break; }
    const ws = wayOf(l.f, l.d); let j = Math.abs(l.a) < 0.5 ? clamp(c.lane, 0, ws.length - 1) : l.a > 0 ? ws.length - 1 : 0; c.next = { e: l.i, d: l.d, lane: j, a: l.a }; // lanes are counted from the right
  }
  const lanePos = (c) => wayOf(G(c.k).edges[c.e], c.d)[c.lane]?.o ?? 0;
  function join(c) { // curve from here into the next street
    const g = G(c.k), n = c.next, f = g.edges[n.e], p = [c.x, c.y, c.h], u = Math.min(f.len * 0.9, Math.max(0.5, startAt(f, n.d))), q = at(f, n.d, wayOf(f, n.d)[n.lane].o, u).slice(), D = Math.hypot(q[0] - p[0], q[1] - p[1]), k = D * (Math.abs(n.a) > 0.5 ? 0.55 : 0.35); c.turn = { p, q, k, L: Math.max(1, D * (Math.abs(n.a) > 0.5 ? 1.12 : 1)), s: 0, u }; c.stopped = 0;
  }
  function bez(t, f, c) { const { p, q, k } = t, x1 = p[0] + Math.cos(p[2]) * k, y1 = p[1] + Math.sin(p[2]) * k, x2 = q[0] - Math.cos(q[2]) * k, y2 = q[1] - Math.sin(q[2]) * k, g = 1 - f, a = g * g * g, b = 3 * g * g * f, d = 3 * g * f * f, e = f * f * f; c.x = a * p[0] + b * x1 + d * x2 + e * q[0]; c.y = a * p[1] + b * y1 + d * y2 + e * q[1]; const X = g * g * (x1 - p[0]) + 2 * g * f * (x2 - x1) + f * f * (q[0] - x2), Y = g * g * (y1 - p[1]) + 2 * g * f * (y2 - y1) + f * f * (q[1] - y2); if (Math.hypot(X, Y) > 0.01) c.h = Math.atan2(Y, X); }
  function hop(c) { // the map comes in squares: carry on in the neighbouring one
    for (const [k, g] of streets.tiles) { if (!g || k === c.k) continue; prep(g); let best = null, bd = 9; for (const [i, e] of g.big) for (const d of [1, -1]) { if (!wayOf(e, d).length) continue; const n = e.pts.length; for (let q = 0; q + 3 < n; q += 2) { const ax = e.pts[q], ay = e.pts[q + 1], dx = e.pts[q + 2] - ax, dy = e.pts[q + 3] - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((c.x - ax) * dx + (c.y - ay) * dy) / l2, 0, 1), D = Math.hypot(c.x - ax - dx * t, c.y - ay - dy * t); if (D > 7 || Math.abs(wrap(Math.atan2(dy * d, dx * d) - c.h)) > 0.5) continue; const s = e.s[q / 2] + t * Math.sqrt(l2), u = d > 0 ? s : e.len - s; if (e.len - u < 6) continue; if (D < bd) { bd = D; best = [i, d, u]; } } } if (best) { const e = g.edges[best[0]], W = wayOf(e, best[1]); c.k = k; c.e = best[0]; c.d = best[1]; c.u = best[2]; let bl = 0, bq = 1e9; W.forEach((l, j) => { const q = at(e, c.d, l.o, c.u), D = Math.hypot(q[0] - c.x, q[1] - c.y); if (D < bq) { bq = D; bl = j; } }); c.lane = bl; c.off = 0; const q = at(e, c.d, W[bl].o, c.u); c.off = (c.x - q[0]) * -Math.sin(q[2]) * c.d + (c.y - q[1]) * Math.cos(q[2]) * c.d; plan(c); return true; } } return false;
  }
  function spawn(px, py, first) {
    const keys = [...streets.tiles.keys()].filter((k) => G(k)); if (!keys.length) return null;
    for (let tries = 0; tries < 14; tries++) { const k = keys[Math.floor(rnd() * keys.length)], g = prep(G(k)); if (!g.big.length) continue; const [i, e] = g.big[Math.floor(rnd() * g.big.length)], d = rnd() < 0.5 ? 1 : -1, W = wayOf(e, d); if (!W.length || (e.rank > 3 && rnd() < 0.6)) continue; const lane = Math.floor(rnd() * W.length), a = startAt(e, d) + 3, b = stopAt(e, d) - 3; if (b <= a) continue; const u = a + rnd() * (b - a), q = at(e, d, W[lane].o, u), D = Math.hypot(q[0] - px, q[1] - py); if (D > R || (!first && D < R * 0.6) || D < 12 || cars.some((c) => Math.hypot(c.x - q[0], c.y - q[1]) < 11)) continue;
      const t = pickType(rnd()), c = { k, e: i, d, lane, u, off: 0, x: q[0], y: q[1], h: q[2], v: 5 + rnd() * 4, t, col: paintOf(t, rnd()), roll: 0, brake: 0, on: 1, hire: rnd() < 0.6 ? 1 : 0, no: Math.floor(rnd() * 8), fast: 0.85 + rnd() * 0.3, len: TYPES[t].len, w: TYPES[t].w, turn: null, wait: 0, stopped: 0, z: 0 }; plan(c); return c; } return null;
  }
  const lanes = new Map();
  function drive(c, dt, now, P, extra) {
    const g = G(c.k); if (!g) return false; prep(g); const e = g.edges[c.e], top = (e.rank <= 2 ? 10.8 : 8.2) * c.fast; let v0 = top, gap = 1e9, lead = 0; const half = c.len / 2;
    const see = (d, v) => { if (d < gap) { gap = d; lead = v; } };
    if (c.turn) { const T = c.turn, n = c.next; if (Math.abs(n.a) > 0.5) v0 = Math.min(v0, 4.6); const L = lanes.get(`${c.k}/${n.e}/${n.d}/${n.lane}`); if (L?.length) { const f = L[0]; see(T.L - T.s + f.u - T.u - f.len / 2 - half, f.v); } }
    else {
      const L = lanes.get(`${c.k}/${c.e}/${c.d}/${c.lane}`), i = L.indexOf(c); if (i + 1 < L.length) see(L[i + 1].u - c.u - L[i + 1].len / 2 - half, L[i + 1].v);
      const st = stopAt(e, c.d), left = st - c.u - half, node = g.nodes[c.d > 0 ? e.b : e.a], grp = c.d > 0 ? e.gb : e.ga;
      if (left > -1.5 && c.next) {
        if (node.signal) { const s = light(grp, phase(node.x, node.y, now)); if (s === 2 || (s === 1 && left > (c.v * c.v) / 7)) see(left - 0.4, 0); }
        else if (node.cross && grp === 1) { if (c.stopped < 1.1) { see(left - 0.3, 0); if (left < 1.4 && c.v < 0.4) c.stopped += dt; } }
        if (i === L.length - 1 && left < 30) { const Q = lanes.get(`${c.k}/${c.next.e}/${c.next.d}/${c.next.lane}`), f = Q?.[0]; if (f && f !== c) { const d = left + 12 + f.u - startAt(g.edges[c.next.e], c.next.d) - f.len / 2; if (f.v < 2 && d < 26) see(Math.max(left - 0.4, d - 8), 0); else see(d, f.v); } } // never block the box
        if (Math.abs(c.next.a) > 0.5 && left < 22) v0 = Math.min(v0, 4.6 + Math.max(0, left) * 0.28);
      }
    }
    const cs = Math.cos(c.h), sn = Math.sin(c.h), ahead = (x, y, w, v, r) => { const dx = x - c.x, dy = y - c.y, f = dx * cs + dy * sn; if (f < 0 || f > 32) return; const o = Math.abs(-dx * sn + dy * cs); if (o < w) see(f - half - r, v); };
    if (P.z < 1) { ahead(P.x, P.y, 1.55, 0, 0.9); if (gap < 7 && c.v < 1.2 && Math.hypot(P.x - c.x, P.y - c.y) < 8) { c.wait += dt; } else c.wait = 0; }
    for (const b of extra) ahead(b.x, b.y, 2.3, b.v, 6.4); if (c.turn) for (const o of cars) if (o !== c && !o.gone && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 14 && (o.turn ? o.id < c.id : o.v < 1)) ahead(o.x, o.y, 1.5, o.v, o.len / 2);
    for (const w of api.walkers) ahead(w.x, w.y, c.turn ? 1.9 : 1.6, 0, 0.8);
    if (c.halt != null) { see(c.halt.d - 0, 0); }
    // the usual car-following rule: free road, desired gap, comfortable brakes
    const want = 2 + Math.max(0, c.v * 1.15 + (c.v * (c.v - lead)) / 5.2), a = clamp(2.1 * (1 - (c.v / v0) ** 4 - (want / Math.max(0.15, gap)) ** 2), -7.5, 2.1); const was = c.v; c.v = Math.max(0, c.v + a * dt); if (c.v < 0.06 && gap < 2.4) c.v = 0; c.brake += ((a < -0.7 || c.v < 0.15 ? 1 : 0) - c.brake) * Math.min(1, dt * 10); const ds = ((was + c.v) / 2) * dt; c.roll = (c.roll + ds / WHEEL[c.t]) % TAU; c.off *= Math.exp(-dt * 1.4);
    if (c.turn) { const T = c.turn; T.s += ds; bez(T, Math.min(1, T.s / T.L), c); if (T.s >= T.L) { const n = c.next; c.e = n.e; c.d = n.d; c.lane = n.lane; c.u = T.u; c.turn = null; c.off = 0; plan(c); } }
    else { c.u += ds; const st = stopAt(e, c.d) - half + 0.6; if (c.u >= st && c.next) { join(c); } else if (c.u >= e.len - 0.6) { if (!hop(c)) return false; } if (!c.turn) { const E = G(c.k).edges[c.e]; at(E, c.d, lanePos(c) + c.off, c.u); c.x = pose[0]; c.y = pose[1]; const dh = wrap(pose[2] - c.h); c.h = wrap(c.h + clamp(dh, -2.4 * dt, 2.4 * dt) + (Math.abs(dh) > 1.4 ? dh : 0)); } }
    return true;
  }
  let first = true, id = 1, near = [];
  const put = (o, d2, cnt) => { if (d2 > 500) { ball.center.set(o.x, o.y, 1); if (!frustum.intersectsSphere(ball)) return; } const f = d2 < (low ? 170 : 620) && cnt[o.t][0] < (low ? 4 : 14) ? 0 : d2 < (low ? 1600 : 5600) && cnt[o.t][1] < 90 ? 1 : 2, m = sets[o.t][f], i = cnt[o.t][f]; if (i >= m.instanceMatrix.count) return; cnt[o.t][f]++; M.makeRotationZ(o.h).setPosition(o.x, o.y, o.z); m.setMatrixAt(i, M); m.setColorAt(i, o.col); const D = m.geometry.attributes.drive.array; D[i * 4] = o.roll; D[i * 4 + 1] = o.brake; D[i * 4 + 2] = o.on; D[i * 4 + 3] = o.hire + 2 * o.no; };
  const cnt = TYPES.map(() => [0, 0, 0]), frustum = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 9); // 9 m: room for a shadow that falls into the picture
  const api = {
    group, cars, walkers: [], get near() { return near; },
    update(ctx) {
      const P = ctx.player, now = ctx.now / 1000, dt = Math.min(0.1, ctx.dt), nearBus = []; for (const b of buses()) if (Math.hypot(b.x - P.x, b.y - P.y) < R) nearBus.push({ x: b.x, y: b.y, h: b.h, v: b.vis ?? b.speed ?? 0, l: 12.4, w: 2.6 });
      if (streets.near >= 1) { let n = 0; while (cars.length < N * api.density && n++ < (first ? 60 : 2)) { const c = spawn(P.x, P.y, first); if (c) { c.id = id++; cars.push(c); } } if (cars.length > N * 0.5) first = false; }
      lanes.clear(); for (const c of cars) { if (c.turn) continue; const k = `${c.k}/${c.e}/${c.d}/${c.lane}`, L = lanes.get(k); L ? L.push(c) : lanes.set(k, [c]); } for (const L of lanes.values()) L.sort((a, b) => a.u - b.u);
      for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (!drive(c, dt, now, P, nearBus) || Math.hypot(c.x - P.x, c.y - P.y) > R * 1.2) { c.gone = true; cars.splice(i, 1); } }
      if (!still || Math.hypot(P.x - sx, P.y - sy) > 8) { still = []; sx = P.x; sy = P.y; for (const L of parked.values()) for (const p of L) { const d = (p.x - P.x) ** 2 + (p.y - P.y) ** 2; if (d < R * R) still.push([d, p]); } still.sort((a, b) => a[0] - b[0]); still.length = Math.min(still.length, MAXP); }
      for (const c of cnt) c[0] = c[1] = c[2] = 0; frustum.setFromProjectionMatrix(M.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse)); near = []; let b = 0; const blob = (o, l, w, z) => { M.makeRotationZ(o.h).scale(S.set(l, w, 1)).setPosition(o.x, o.y, z); if (b < blobs.instanceMatrix.count) blobs.setMatrixAt(b++, M); };
      for (const c of cars) { const d = (c.x - P.x) ** 2 + (c.y - P.y) ** 2; put(c, d, cnt); if (d < 8000) blob(c, c.len, c.w, 0.012); if (d < 150) near.push({ x: c.x, y: c.y, h: c.h, l: c.len, w: c.w, v: c.v, car: c }); } for (const [, p] of still) { const d = (p.x - P.x) ** 2 + (p.y - P.y) ** 2, T = TYPES[p.t]; put(p, d, cnt); if (d < 6000) blob(p, T.len, T.w, 0.012); if (d < 150) near.push({ x: p.x, y: p.y, h: p.h, l: T.len, w: T.w, v: 0 }); } for (const q of nearBus) { blob(q, 12.6, 2.7, 0.012); if (Math.hypot(q.x - P.x, q.y - P.y) < 16) near.push(q); }
      sets.forEach((two, t) => two.forEach((m, f) => { m.count = cnt[t][f]; if (!m.count) return; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.drive.needsUpdate = true; })); blobs.count = b; blobs.instanceMatrix.needsUpdate = true; const dark = ctx.env.night; beams.visible = dark > 0.15; if (beams.visible) { beamM.color.setScalar(dark * 0.55); let q = 0; for (const c of cars) { if (q >= N + 4) break; const l = c.len / 2 - 0.1; M.makeRotationZ(c.h).setPosition(c.x + Math.cos(c.h) * l, c.y + Math.sin(c.h) * l, 0.02); beams.setMatrixAt(q++, M); } beams.count = q; beams.instanceMatrix.needsUpdate = true; }
    },
    density: 1, clear() { cars.length = 0; first = true; }, dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
  return api;
}
