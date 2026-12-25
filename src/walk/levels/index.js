// The levels of the city: loads the net of raised roads, cuts and tunnels, builds what lies near the player piece by piece, and tells everything that moves how high it stands. See net.js (numbers), shape.js (shapes), look.js (surfaces).
import * as THREE from 'three';
import { decompressSync } from 'fflate';
import { address } from '../assets/index.js';
import { decks } from '../../city/spans.js';
import { W } from '../shade.js';
import { RM } from '../play/rooms/light.js';
import { parse, whole, createNet, link, mouth, roomOf, GROUND, CUT, ROOF, TUBE, FILL, PIERS, DEEP } from './net.js';
import { Bag, build, portal, arch, stations, feetOf, K, LINING, cell } from './shape.js';
import { materials, createSigns, LOOK, BOXES } from './look.js';
import { graphOf } from './graph.js';
import { createTurn } from './jersey.js'; import { central } from './central.js';
const { min, max, abs, hypot, floor, sin, cos } = Math, CELL = 128, LONG = 64;
async function unzip(z) { if (new Uint8Array(z, 0, 2)[0] !== 31) return z; try { return await new Response(new Response(z).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch { const d = decompressSync(new Uint8Array(z)); return d.buffer.slice(d.byteOffset, d.byteOffset + d.length); } }
/** Lets the picture go on while a long job runs: takes 3 ms at a time. */
function calm() { let t = performance.now(); return async () => { if (performance.now() - t < 3) return; await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }; }

export function createLevels({ quality, me = null, lamps = null, traffic = () => null, view = null }) {
  const low = quality === 'low', group = new THREE.Group(), cells = new Map(), NEAR = low ? 85 : 165, FAR = low ? 380 : 760; group.name = 'raised roads'; let eye = 0.11, net = null, M = null, S = null, job = null, scanX = 1e9, scanY = 0, on = null, inTube = null, beat = 0, lit = false; const want = [], none = { posts: [], boxes: [], hang: [] };
  const api = {
    group, ready: null, waiting: true, graph: null, get net() { return net; }, get edges() { return net?.edges || []; }, /** 0..1: how deep in a tunnel one is; 1: nothing of the city can be seen any more. */ dark: 0, get tube() { return inTube; }, get deep() { return api.dark >= 1; }, get building() { return !!job || want.length > 0; },
    at: (x, y, z, stay) => net?.at(x, y, z ?? 0, stay) || null, ceil: (x, y, z) => (net ? net.ceil(x, y, z) : 1e9), hole: (x, y, m) => !!net?.hole(x, y, m), keep: (q, r, h) => (net ? net.keep(q, r, h) : 0), bar: (q, r) => !!net?.bar(q, r), clear: (...a) => (net ? net.clear(...a) : 1), trace: (...a) => net?.trace(...a) || null,
    /** For the worker that makes the ground: what is cut out of it, and where nothing may stand. b: [x0, y0, size]. */
    around([x0, y0, size]) {
      const x1 = x0 + size, y1 = y0 + size;      const cuts = [], keep = []; if (!net) return null; for (const e of net.edges) { if (e.flat || e.ghost || e.bridge || e.x1 < x0 - 12 || e.x0 > x1 + 12 || e.y1 < y0 - 12 || e.y0 > y1 + 12) continue; for (let k = 0; k < e.f.length; k++) { const t = e.f[k] & 7; if (t === GROUND || t === ROOF || t === TUBE) continue; const ax = e.x[k], ay = e.y[k], bx = e.x[k + 1], by = e.y[k + 1], w = e.w / 2; if (max(ax, bx) < x0 - w - 3 || min(ax, bx) > x1 + w + 3 || max(ay, by) < y0 - w - 3 || min(ay, by) > y1 + w + 3) continue;
        const l = e.s[k + 1] - e.s[k] || 1, c = (bx - ax) / l, s = (by - ay) / l, z = min(e.z[k], e.z[k + 1]), L = (e.f[k] >> 3) & 3, R = (e.f[k] >> 5) & 3; if (t === CUT) { const a = w + (L === 1 ? 1.75 : L === 2 ? 0.1 : 0.3), b = w + (R === 1 ? 1.75 : R === 2 ? 0.1 : 0.3), o = (a - b) / 2, first = k === 0 || (e.f[k - 1] & 7) !== CUT, last = k === e.f.length - 1 || (e.f[k + 1] & 7) !== CUT; cuts.push(ax - s * o, ay + c * o, c, s, first ? 0 : -0.25, last ? l : l + 0.25, (a + b) / 2); } else if (t === FILL) cuts.push(ax, ay, c, s, 0, l, w + 0.3); /* inside the earth of a ramp there is no pavement */ keep.push(ax, ay, c, s, -0.3, l + 0.3, w + 0.8, t === PIERS ? z - DEEP : -1); } } return { cuts, keep };
    },
    /** The piers that stand in a square, for those who must not walk or drive through them: [x, y, r, ...]. */
    posts(x0, y0, size) { if (!net) return null; const o = []; for (const e of net.edges) { if (e.flat || !e.bents.length || e.x1 < x0 || e.x0 > x0 + size || e.y1 < y0 || e.y0 > y0 + size) continue; const F = (e.posts ||= feetOf(e)); for (let k = 0; k < F.length; k += 3) if (F[k] >= x0 && F[k] < x0 + size && F[k + 1] >= y0 && F[k + 1] < y0 + size && !net.hole(F[k], F[k + 1], 0.5)) o.push(F[k], F[k + 1], F[k + 2]); } return o; },
    /** Lets everything on foot stand on the levels. Takes the place of the street in `world`. */
    raise(world) {
      const { height, collide, clear, things, tread } = world, q = [0, 0];
      const onto = (x, y, z) => { const r = net?.at(x, y, z ?? 0); return r && (r.z > 0.02 || r.z < -0.02) && !r.e.bridge ? r : null; };
      world.height = (x, y, z) => { const r = onto(x, y, z); on = r ? r.e : null; if (r) { const w = r.e.w / 2, s = LINING[r.e.tag]?.walk, up = r.kind === TUBE && s && r.o * s > w ? 0.92 : 0; return r.z + 0.01 + up; } return height(x, y, z); };
      if (tread) world.tread = (x, y, z) => { const r = onto(x, y, z); return r ? r.z + 0.01 : tread(x, y, z); };
      world.collide = (p, r) => { if (!net) return collide(p, r); const z = me?.z ?? 0; q[0] = p[0]; q[1] = p[1]; if (on) { const k = net.keep(p, r, z); if (k) return k > 1; } const hit = collide(p, r), b = z > -1 && z < 1.4 && net.bar(p, r); return hit || b; };
      world.clear = (ax, ay, bx, by) => { if (!on || !net) return clear(ax, ay, bx, by); const z = me?.z ?? 0; return z > 1.5 ? 1 : z < -1.5 ? net.clear(ax, ay, bx, by, z) : min(clear(ax, ay, bx, by), 1); }; if (things) world.things = (...a) => (on && abs(me?.z ?? 0) > 1.5 ? none : things(...a)); world.over = (x, y, z) => (net ? net.ceil(x, y, z) : 1e9); const lid = Object.getOwnPropertyDescriptor(world, 'top')?.value ?? null; Object.defineProperty(world, 'top', { configurable: true, get: () => { if (!net || !me) return lid; const c = net.ceil(me.x, me.y, me.z); return c < 1e8 ? c : lid; } });
    },
    update(ctx) { if (net) frame(ctx?.dt || 0.016); }, get turning() { return turn.busy; },
    /** How far the tunnel goes on from here, along (dir 1) or against the road, up to `most` metres. */
    run(e, s, dir, most) { let d = 0, k = 0, g = 0; while (g++ < 40) { const n = e.f.length; k = dir > 0 ? 0 : n - 1; if (dir > 0) { while (k < n && e.s[k + 1] <= s + 0.01) k++; for (; k < n; k++) { if ((e.f[k] & 7) !== TUBE) return min(most, d + max(0, e.s[k] - s)); if (d + e.s[k + 1] - s > most) return most; } d += e.len - s; } else { while (k >= 0 && e.s[k] >= s - 0.01) k--; for (; k >= 0; k--) { if ((e.f[k] & 7) !== TUBE) return min(most, d + max(0, s - e.s[k + 1])); if (d + s - e.s[k] > most) return most; } d += s; } const o = (dir > 0 ? e.next : e.prev)?.[0]; if (!o) return min(most, d); e = o[0]; if (o[1] !== (dir > 0 ? 0 : 1)) dir = -dir; s = dir > 0 ? 0 : e.len; } return min(most, d); },
    stats() { let t = 0, n = 0; for (const c of cells.values()) for (const m of [c.near, c.far]) for (const k in m || {}) if (m[k]?.visible) { n++; t += m[k].geometry.index.count / 3; } return { triangles: t, draws: n }; },
    dispose() { for (const c of cells.values()) { wipe(c, 'near'); wipe(c, 'far'); } turn.dispose(); S?.dispose(); M?.open.dispose(); M?.deep.dispose(); },
  };
  api.ready = (async () => {
    try {
      const pause = calm(), r = await fetch(address('walk/levels.bin')); if (!r.ok) throw new Error(`levels.bin: ${r.status}`); const E = whole(await parse(await unzip(await r.arrayBuffer()), pause), decks(), central()), signs = E.signs; await link(E, pause); const N = await createNet(E, pause); N.edges.signs = signs;
      const add = (e, a, b) => { const m = (a + b) / 2; let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < m) k++; const l = e.s[k + 1] - e.s[k] || 1, t = (m - e.s[k]) / l, i = floor((e.x[k] + (e.x[k + 1] - e.x[k]) * t) / CELL), j = floor((e.y[k] + (e.y[k + 1] - e.y[k]) * t) / CELL), q = `${i},${j}`; let c = cells.get(q); if (!c) cells.set(q, (c = { q, x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, parts: [], near: null, far: null, d: 1e9, signs: [], tolls: [] })); c.parts.push(e, a, b); return c; };
      for (const e of E) { await pause(); if (e.flat || e.ghost || e.bridge) continue; const n = max(1, Math.round(e.len / LONG)); for (let i = 0; i < n; i++) add(e, (e.len * i) / n, (e.len * (i + 1)) / n); }
      for (const [i, name, ref] of signs) { const e = E[i]; if (!e || e.len < 20) continue; const s = max(4, e.len - 70), c = add(e, s, s); c.parts.length -= 3; c.signs.push([e, s, name, ref]); }
      for (const e of E) { if ((e.tag !== 1 && e.tag !== 4) || !e.far || e.ghost) continue; for (const k of [0, e.x.length - 1]) { if (e.far[k] > 0.01 || (e.tag === 1 ? e.x[k] < 1000 : e.y[k] > -5600)) continue; let q = e, d = k ? 1 : -1, s = k ? e.len : 0, left = 95; /* the frame that takes the toll stands before the mouth on the side of Queens and Brooklyn */ for (let g = 0; g < 9 && left > 0; g++) { const room = d > 0 ? q.len - s : s; if (room > left) { s += d * left; left = 0; break; } left -= room; const o = (d > 0 ? q.next : q.prev)?.[0]; if (!o) break; q = o[0]; d = o[1] ? -1 : 1; s = d > 0 ? 0 : q.len; } if (!left && q.len > 2) { const c = add(q, s, s); c.parts.length -= 3; c.tolls.push([q, s]); } } }
      api.graph = await graphOf(N, pause); M = materials({ low }); S = createSigns({ low }); net = N;
    } catch (e) { console.warn('Raised roads and tunnels are missing:', e?.message || e); } api.waiting = false; return api;
  })();

  // ---------------------------------------------------------------- near and far pieces
  const mesh = (bag, mat, c, name) => { if (!bag.c) return null; const d = bag.done(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(d.kind, 4)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setAttribute('ext', new THREE.BufferAttribute(d.ext, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); for (let i = 0; i < d.pos.length; i += 3) { d.pos[i] -= c.x; d.pos[i + 1] -= c.y; } g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(c.x, c.y, 0); m.name = name; m.visible = false; m.updateMatrixWorld(true); m.matrixAutoUpdate = false; m.userData.still = true; group.add(m); return m; };
  function wipe(c, k) { const m = c[k]; if (!m) return; for (const n of ['road', 'deep']) if (m[n]) { m[n].removeFromParent(); m[n].geometry.dispose(); } for (const id of m.green || []) S.drop(id); lamps?.drop?.(`levels ${c.q} ${k}`); c[k] = null; }
  /** Works on one cell for some milliseconds; true when it is done. */
  function work(ms) {
    const t0 = performance.now(), { c, near } = job; while (job.i < c.parts.length) { const e = c.parts[job.i], a = c.parts[job.i + 1], b = c.parts[job.i + 2]; job.i += 3; build(job.bags, e, a, b, near, low); if (e.far) fronts(e, a, b, near); if (performance.now() - t0 > ms) return false; }
    if (near) for (const [e, s, name, ref] of c.signs) gantry(job.bags.road, e, s, name, ref); if (near) for (const [e, s] of c.tolls) toll(job.bags.road, e, s); const m = { road: mesh(job.bags.road, M.open, c, `raised ${c.q}`), deep: mesh(job.bags.deep, M.deep, c, `tunnel ${c.q}`), green: job.green }; if (m.road) { m.road.castShadow = m.road.receiveShadow = true; m.road.userData.cast = 0b1111; } wipe(c, near ? 'near' : 'far'); c[near ? 'near' : 'far'] = m; if (near && job.lights.length && lamps) lamps.add(`levels ${c.q} near`, job.lights); return true;
  }
  /** The stone fronts at the ends of a tunnel that lie in this piece, and the lamps on the parapets of a viaduct. */
  function fronts(e, a, b) { for (let k = 0; k < e.x.length; k++) { const s = e.s[k]; if (s < a - 0.01 || s > b + 0.01 || (s >= b - 0.01 && b < e.len - 0.01) || e.far[k] > 0.01) continue; const l = k > 0 && (e.f[k - 1] & 7) === TUBE, r = k < e.f.length && (e.f[k] & 7) === TUBE; if (l === r || (e.z[k] > -2.4 && !e.house)) continue; const T = stations(e, max(0, s - 0.5), min(e.len, s + 0.5), 1), q = T.reduce((p, v) => (abs(v.s - s) < abs(p.s - s) ? v : p)); const end = l ? 1 : -1; if (e.house) { arch(job.bags.road, e, { ...q, far: 200 }, end); continue; } portal(job.bags.road, e, { ...q, far: 200 }, end, [beyond(e, q, end, 1), beyond(e, q, end, -1)]); plates(job.bags.road, e, q, l ? 1 : -1); } }
  /** The cut before a tunnel is often wider than the tube: how far the wall has to go on beside the opening, in metres from the middle, until the side of the cut or the next opening. */
  function beyond(e, q, end, sg) { const w = e.w / 2 + 1.05; let o = w; for (; o < w + 14; o += 0.4) { const x = q.x - q.uy * sg * o, y = q.y + q.ux * sg * o, a = net.at(x + q.ux * end * 2.2, y + q.uy * end * 2.2, q.z); if (!a || abs(a.z - q.z) > 1.2 || abs(a.o) > a.e.w / 2 + 1.9 || a.kind === TUBE) break; const b = net.at(x - q.ux * end * 2.2, y - q.uy * end * 2.2, q.z); if (b && b.e !== e && abs(b.z - q.z) < 1.2 && b.kind === TUBE && abs(b.o) < b.e.w / 2 + 0.9) break; } return o > w + 0.01 ? o + 0.3 : w; }
  const quad = (B, q, end, o, h, w, tall, c, d = 0.22) => { const P = (i, j) => [q.x + q.ux * end * d - q.uy * (o + i * end), q.y + q.uy * end * d + q.ux * (o + i * end), q.z + h + j]; B.kind(K.SIGN, 0, 0, 0); B.quad(P(-w / 2, 0), P(w / 2, 0), P(w / 2, tall), P(-w / 2, tall), [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]], [0, 0, 0, 200]); };
  function plates(B, e, q, end) { const H = roomOf(e), up = -q.z + 1.05; if (up < H + 0.9) return; const c = { 1: 13, 2: 14, 3: 15, 4: 13, 5: 19, 6: 14, 7: 15, 8: 21 }[e.tag]; if (c) quad(B, q, end, 0, H + 0.42, 0.72, 0.72, cell(c)); if (e.tag && e.tag < 5) { const v = e.w / 2 - 0.4; quad(B, q, end, end * v, H + 0.42, 0.7, 0.7, cell(16)); quad(B, q, end, -end * v, H + 0.42, 0.7, 0.7, cell(20)); } }
  /** A green sign over the road: a frame of pipes, the board with the name of what the ramp leads to. */
  function gantry(B, e, s, name, ref) {
    const id = `${e.i}`, i = S.green(id, ref ? `${ref}  ${name}` : name, 'EXIT', true); if (i < 0) return; job.green.push(id); const T = stations(e, s, min(e.len, s + 1), 2)[0], w = e.w / 2 + 1.1, up = 5.6, P = (o) => [T.x - T.uy * o, T.y + T.ux * o], x = [0, 0, 0, 200], base = abs(T.z) < 0.3 ? 0 : T.z; B.kind(K.RAIL, 0, 0, 0); const [rx, ry] = P(-w); B.box(rx, ry, base, base + up + 2.2, 0.13, 0.13, T.ux, T.uy, x, 'abcdt'); for (const h of [0.35, 1.75]) { const [mx, my] = P(-w + 2.5); B.box(mx, my, base + up + h - 0.07, base + up + h + 0.07, 0.07, 2.5, T.ux, T.uy, x, 'abcdtu'); }
    quad(B, { ...T, z: base, x: T.x - T.ux * 0.2, y: T.y - T.uy * 0.2 }, -1, -w + 2.9, up, 4.6, 1.84, cell(i), 0); const [bx, by] = P(-w + 2.9); B.kind(K.RAIL, 0, 0, 0).box(bx - T.ux * 0.06, by - T.uy * 0.06, base + up, base + up + 1.84, 0.1, 2.3, T.ux, T.uy, x, 'actu');
  }
  /** Since 2017 nobody stops to pay: a frame over the road with cameras, boxes that read the tag behind the windscreen, and lamps. */
  function toll(B, e, s) {
    const T = stations(e, s, min(e.len, s + 0.6), 2)[0], w = e.w / 2 + 0.75, x = [0, 0, 0, 200], up = 5.4, P = (o, a) => [T.x - T.uy * o + T.ux * a, T.y + T.ux * o + T.uy * a]; B.kind(K.RAIL, 0, 0, 0);
    for (const a of [-0.9, 0.9]) { for (const o of [-w, w]) { const [px, py] = P(o, a); B.box(px, py, T.z, T.z + up + 1.35, 0.12, 0.12, T.ux, T.uy, x, 'abcdt'); } const [mx, my] = P(0, a); for (const h of [0, 1.2]) B.box(mx, my, T.z + up + h, T.z + up + h + 0.13, 0.07, w, T.ux, T.uy, x, 'abcdtu'); if (!low) for (let o = -w + 0.9; o < w; o += 1.8) { const [qx, qy] = P(o, a); B.box(qx, qy, T.z + up + 0.13, T.z + up + 1.2, 0.03, 0.03, T.ux, T.uy, x, 'abcd'); } }
    for (let i = 0; i < e.lanes; i++) { const o = (i + 0.5 - e.lanes / 2) * (e.w - 0.7) / e.lanes; for (const a of [-0.9, 0.9]) { const [qx, qy] = P(o, a); B.kind(K.RAIL, 1, 0, 0).box(qx, qy, T.z + up - 0.34, T.z + up - 0.02, 0.16, 0.24, T.ux, T.uy, x, 'abcdu'); } const [ax, ay] = P(o, 0); B.kind(K.RAIL, 0, 0, 0).box(ax, ay, T.z + up - 0.2, T.z + up - 0.08, 0.5, 0.4, T.ux, T.uy, x, 'abcdu'); }
    const c = cell(23); for (const v of e.one ? [-1] : [-1, 1]) quad(B, { ...T, x: T.x + T.ux * v, y: T.y + T.uy * v }, v, 0, up - 0.12, 1.6, 1.6, c, 0.06);
  }
  function scan(x, y) {
    want.length = 0; for (const c of cells.values()) { c.d = hypot(max(0, abs(c.x - x) - CELL / 2), max(0, abs(c.y - y) - CELL / 2)); if (c.d > NEAR * 1.3 && c.near && c !== job?.c) wipe(c, 'near'); if (c.d > FAR * 1.12 && c.far && c !== job?.c) wipe(c, 'far'); if (c.d < NEAR + 25 && !c.near) want.push([c.d - 200, c, true]); if (c.d < FAR && !c.far) want.push([c.d, c, false]); } want.sort((a, b) => a[0] - b[0]);
  }
  const car = () => traffic()?.mine || null, turn = createTurn({ me, net: () => net, car, view }), rank = [];
  /** The nearest cars and the player himself, for the shade and the light they give in a tube (look.js). */
  function boxes(x, y, z) {
    rank.length = 0; const T = traffic(), n = low ? 4 : BOXES, add = (c) => { if (c.off || c.gone || abs((c.z || 0) - z) > 4) return; const dx = c.x - x, dy = c.y - y, d = dx * dx + dy * dy; if (d > 3600) return; let i = rank.length; if (i >= n) { if (rank[i - 1].dT <= d) return; i--; } while (i > 0 && rank[i - 1].dT > d) { rank[i] = rank[i - 1]; i--; } rank[i] = c; c.dT = d; };
    if (T) { for (const c of T.cars) add(c); for (const c of T.extra) add(c); } if (!car()) { me.dT = 0; add(me); }
    for (let i = 0; i < n; i++) { const c = rank[i], A = LOOK.uBoxA.value[i], B = LOOK.uBoxB.value[i]; if (!c) { B.set(0, 0, 0, 0); continue; } if (c === me) { A.set(c.x, c.y, 1, 0); B.set(0.2, 0.2, 0, 0); continue; } A.set(c.x, c.y, cos(c.h), sin(c.h)); const lit = c.on === 0 ? 0 : 1; B.set((c.len || c.l || 4.8) / 2, (c.w || 1.9) / 2, lit * (0.045 + 0.2 * (c.brake || 0)), c === car() ? 0 : lit); }
  }
  function frame(dt) {
    const x = me.x, y = me.y, z = me.z; beat++; if (hypot(x - scanX, y - scanY) > 14 || (!want.length && !job && beat % 90 === 0)) { scanX = x; scanY = y; scan(x, y); }
    if (!job && want.length) { const [, c, near] = want.shift(); job = { c, near, i: 0, bags: { road: new Bag(), deep: new Bag() }, green: [], lights: [] }; job.bags.road.lights = job.lights; } if (job && work(low ? 2.5 : 3)) job = null;
    const r = net.at(x, y, z), under = r && r.kind === TUBE && (r.z < -2 || r.e.house) ? r : null, far = under ? mouth(r.e, r.k, r.s) : 0; inTube = under ? r.e : null; api.dark = under ? min(1, far / 85) : 0; const mouthward = under ? 0.34 + 0.66 * min(1, far / 45) : 0.11; /* the eye: seen from the sunlit street a tunnel is a dark hole with a row of lamps, inside it grows bright within a second or two */ eye += (mouthward - eye) * (beat < 3 || abs(mouthward - eye) > 0.8 ? 1 : min(1, dt * 1.5)); { const n = W.uDark.value; LOOK.uPower.value = 0.62 * eye * (1 - n) + 0.34 * n; } const e = inTube, T = LINING[e?.tag || 0]; LOOK.uRow.value.set(T.step, T.long, T.in, 0);
    const down = z < -1.2; for (const c of cells.values()) { if (!c.near && !c.far) continue; const n = !!c.near && c.d < NEAR + (c.near.shown ? 12 : 0), F = c.far, N = c.near; if (N) { N.shown = n; if (N.road) N.road.visible = n && !api.deep; if (N.deep) N.deep.visible = n && (down || mouthNear(c, x, y)); } if (F) { const v = !n && c.d < FAR; if (F.road) F.road.visible = v && !api.deep; if (F.deep) F.deep.visible = v && (down ? c.d < 420 : c.d < 150); } }
    if (under) boxes(x, y, z); box(under, x, y); turn.update(dt, under);
  }
  const mouthNear = (c, x, y) => c.d < 110 && hypot(x - c.x, y - c.y) < 260;
  /** The light of the tunnel on whatever is in it: the same numbers a room has (play/rooms/light.js), a box that goes along with the player. */
  function box(r, x, y) {
    if (!r) { if (lit) { RM.uRmS.value.y = 0; lit = false; LOOK.uCarB.value.x = 0; } return; } const e = r.e, H = roomOf(e), a = min(48, api.run(e, r.s, -1, 48)), b = min(120, api.run(e, r.s, 1, 120)), W2 = e.w / 2 + 1.7, ux = r.ux, uy = r.uy, gx = r.o; if (RM.uRmS.value.y > 0 && !lit) return; lit = true; if (me.seat) { const h = me.heading; LOOK.uCarA.value.set(me.x + cos(h) * 1.9, me.y + sin(h) * 1.9, r.z + 0.66, h); } LOOK.uCarB.value.x = me.seat ? 1 : 0;
    const cx = x + uy * gx, cy = y - ux * gx, X = [uy, -ux], ox = cx - ux * a - X[0] * W2, oy = cy - uy * a - X[1] * W2; RM.uRmO.value.set(ox, oy, X[0], X[1]); RM.uRmZ.value.set(r.z - 5, W2 * 2, a + b, H + 10); RM.uRmS.value.set(0, 1, W2, H); RM.uRmP.value.set(99, 0.05, 0, 0); RM.uRmW.value.set(0, 0, 0, 0); RM.uRmG.value.set(0, -1, 9, 0);
    const T = LINING[e.tag] || LINING[0], p = LOOK.uPower.value, warm = !(e.tag > 0 && e.tag < 5), s0 = Math.round(r.s / T.step); for (let i = 0; i < 6; i++) { const row = i & 1 ? 1 : -1, along = ((i >> 1) - 1) * 5.5 + (s0 * T.step + T.step / 2 - r.s) % 5.5; RM.uRmL.value[i].set(W2 + row * (e.w / 2 - 0.1), a + along, 5 + H - 0.2 + r.grade * along, 2.6); } RM.uRmC.value.set(p, p * (warm ? 0.8 : 0.965), p * (warm ? 0.52 : 0.9)); RM.uRmA.value.set(0, 0, 0); RM.uRmD.value.set(0, 0, 0); RM.uRmF.value.set(0.13, 0.13, 0.125); RM.uRmB.value.set(0.5, 0.49, 0.45);
  }
  return api;
}
