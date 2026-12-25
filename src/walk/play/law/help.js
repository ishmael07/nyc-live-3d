// Help on its way: ambulances and fire engines that cross the city with a siren, two medics for whoever lies on the ground, and now and then a house with smoke in a window, an engine at the kerb and hoses across the sidewalk.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../../kit.js';
import { onDuty } from './uniform.js';
import { AMBULANCE, ENGINE } from './bodies.js';
import { MEDIC, FIRE, pick } from './lines.js';
const TAU = Math.PI * 2, { hypot, atan2, cos, sin, min, max, abs } = Math, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const RIDE = [['What does that ride cost?', 'About fourteen hundred.', 'I can walk.'], ['Do I have to go with you?', 'It is a free country. The ride is not.', 'I am fine. Look. Standing.'], ['Is there a cheaper hospital?', 'There is a pharmacy on the corner.', 'Perfect. Thank you.'], ['How long is the wait over there?', 'Six hours. Maybe seven.', 'I feel much better.']];

/** Smoke out of a window: a few soft puffs that rise, grow and fade. */
export function puffs(n) { const L = Array.from({ length: n }, (_, i) => ({ u: i / n, r: (i * 0.618) % 1 })); return (dt, f) => { for (const p of L) { p.u += dt / (4.2 + p.r * 2); if (p.u >= 1) { p.u -= 1; p.r = (p.r + 0.618) % 1; } const u = p.u; f((p.r - 0.5) * 0.9 + u * u * 1.6, u * 7.5 * (0.7 + 0.5 * p.r), 0.7 + u * 3.4, Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.8 * 0.5, p.r * 6 + u); } }; }

export function createHelp(G) {
  const { play, streets, traffic, roads, force, me, low, rnd } = G, jobs = [], group = new THREE.Group(), seen = new WeakSet(), N = low ? 7 : 14; let next = 45 + rnd() * 60, fireT = 150 + rnd() * 150, puff = null; const step = puffs(N), M = new THREE.Matrix4(), C = new THREE.Color();
  const far = (c, d) => hypot(c.x - me.x, c.y - me.y) > d && !force.visible(c.x, c.y);
  function car(t, col, a, b) { const p = force.birth(a, b); if (!p) return null; const c = traffic.make(t, p[0], p[1], p[2], { col }); c.on = 1; c.flash = 1 + rnd() * 9; traffic.extra.push(c); return c; }
  const WHITE = new THREE.Color(0xe9eae8), RED = new THREE.Color(0x9c0f12);
  const drop = (c) => { const i = traffic.extra.indexOf(c); if (i >= 0) traffic.extra.splice(i, 1); c.siren = false; c.flash = 0; };
  const crew = (duty, x, y, h, name) => { const p = play.cast.add({ x, y, z: streets.height(x, y), heading: h, look: onDuty(duty), seed: rnd(), name, move: 'stand' }); p.duty = duty; return p; };
  const end = (j) => { j.over = true; j.bot?.stop(); for (const p of j.crew || []) p.leave = true; if (j.car) drop(j.car); j.mesh?.removeFromParent(); j.mesh?.geometry.dispose(); if (j.fire && puff) puff.visible = false; };
  /** Off it drives, and is gone once nobody looks. */
  const away = (j) => { j.state = 'away'; j.t = 0; j.car.siren = false; j.car.flash = 0; j.bot = roads.bot(j.car, { away: 420, v: 9, calm: true }); };

  // ---------------------------------------------------------------- passing through
  function pass() { const u = rnd(), t = u < 0.6 ? AMBULANCE : ENGINE, c = car(t, t === ENGINE ? RED : WHITE, low ? 75 : 110, low ? 125 : 185); if (!c) return false; c.siren = true; const a = atan2(me.y - c.y, me.x - c.x) + (rnd() - 0.5) * 0.5, D = low ? 120 : 190, j = { kind: 'pass', car: c, state: 'drive', t: 0 }; j.bot = roads.bot(c, { to: { x: me.x + cos(a) * D, y: me.y + sin(a) * D }, v: t === ENGINE ? 13.5 : 15.5, siren: true, reach: 120 }); jobs.push(j); return j; }

  // ---------------------------------------------------------------- somebody lies on the ground
  function ambulance(who, at = who) {
    if (!who || seen.has(who) || jobs.filter((j) => j.kind === 'care').length > (low ? 0 : 1) || play.walk.inside) return false; seen.add(who); const c = car(AMBULANCE, WHITE, low ? 60 : 85, low ? 120 : 165); if (!c) return false; c.siren = true;
    const j = { kind: 'care', who, x: at.x, y: at.y, car: c, state: 'drive', t: 0, crew: [], talk: pick(RIDE, rnd) }; j.bot = roads.bot(c, { to: { x: at.x, y: at.y }, v: 16, siren: true, gap: 6, reach: 60 }); jobs.push(j); return j;
  }
  function care(j, dt) {
    const c = j.car, p = j.who, gone = p.dead || p.leave; if (j.state === 'drive') { const d = hypot(c.x - j.x, c.y - j.y); if (gone || j.t > 75) return away(j); if (j.bot.arrived || (d < 15 && c.v < 2.5) || (d < 26 && j.bot.idle > 3)) { j.bot.stop(); c.v = 0; c.brake = 1; c.siren = false; j.state = 'out'; j.t = 0; for (const s of [1, -1]) { const x = c.x - sin(c.h) * 1.6 * s + cos(c.h) * 1.6, y = c.y + cos(c.h) * 1.6 * s + sin(c.h) * 1.6; j.crew.push(crew('medic', x, y, c.h, 'Medic')); } play.sound('door-car', c, 0.8); } return; }
    const [a, b] = j.crew; if (j.state === 'out') { if (gone) { j.state = 'back'; j.t = 0; return; } if (!j.sent) { j.sent = true; const w = atan2(a.y - p.y, a.x - p.x); a.go(p.x + cos(w + 0.5) * 0.95, p.y + sin(w + 0.5) * 0.95, { run: true, near: 0.35 }); b.go(p.x + cos(w - 0.7) * 1.25, p.y + sin(w - 0.7) * 1.25, { run: true, near: 0.35 }); } const near = hypot(a.x - p.x, a.y - p.y) < 2.4; if (!a.goal && !near && j.t < 40) { j.sent = false; return; } /* the car may stand far off in a jam: they run all the way, and round what is in between */ if ((near && ((!a.goal && !b.goal) || j.t > 12)) || j.t > 40) { a.stop(); b.stop(); a.turn(p); b.turn(p); a.move = a.rest = 'work'; a.pitch = 0; b.move = b.rest = 'talk'; p.taken = true; j.state = 'care'; j.t = 0; a.say(pick(MEDIC, rnd)); } return; }
    if (j.state === 'care') { const near = hypot(a.x - me.x, a.y - me.y) < 26, L = j.talk; if (j.t > 5 && !j.l1) { j.l1 = 1; if (near) play.ui.say('', L[0], 0, p); } if (j.t > 8 && !j.l2) { j.l2 = 1; if (near) b.say(L[1]); } if (j.t > 11 && !j.l3) { j.l3 = 1; if (near) play.ui.say('', L[2], 0, p); if (!gone) { if (p.folk?.up) p.folk.up(); else if (p.struck) p.struck = 0; } a.move = a.rest = 'stand'; b.move = b.rest = 'stand'; } if (j.t > 14.5) { j.state = 'back'; j.t = 0; } return; }
    if (j.state === 'back') { let in_ = 0; for (const [i, k] of j.crew.entries()) { const s = i ? -1 : 1, x = c.x - sin(c.h) * 1.6 * s + cos(c.h) * 1.6, y = c.y + cos(c.h) * 1.6 * s + sin(c.h) * 1.6, d = hypot(k.x - x, k.y - y); if (k.leave) { in_++; continue; } if (d < 0.9 || j.t > 20) { k.leave = true; k.stop(); if (hypot(k.x - me.x, k.y - me.y) < 40) play.sound('door-car', c, 0.6); in_++; } else if (!k.goal) k.go(x, y, { near: 0.6 }); } if (in_ >= j.crew.length) { j.crew = []; away(j); } }
  }

  // ---------------------------------------------------------------- a house with smoke in the window
  /** Looks for a kerb with a house behind it, out of sight: { car: [x, y, h], door: [x, y], hydrant, n: from the house to the street }. */
  function site(a = 70, b = 135) {
    for (let k = 0; k < 14; k++) {
      const an = k % 3 ? me.heading + (rnd() - 0.5) * 2.4 : rnd() * TAU, d = a + rnd() * (b - a), n = roads.near(me.x + cos(an) * d, me.y + sin(an) * d, null, 25)[0]; if (!n || n.e.len < 46 || n.e.rank > 4 || n.e.w < 7) continue; const e = n.e, dir = e.ways[0].length ? 1 : -1, u = 16 + rnd() * (e.len - 32), P = traffic.roads.at(e, dir, 0, u), h = P[2], nx = sin(h), ny = -cos(h), X = P[0], Y = P[1]; let o = 0; while (o < e.w / 2 + 3 && streets.kerb(X + nx * o, Y + ny * o) < 0) o += 0.15; if (o > e.w / 2 + 2.8 || o < 2.6) continue; const cx = X + nx * (o - 1.42), cy = Y + ny * (o - 1.42); const D = hypot(cx - me.x, cy - me.y); if (D < a * 0.75 || D > b * 1.15 || force.visible(cx, cy) || !force.free(cx, cy, 7)) continue;
      let w = 0; for (let q = 1; q < 11; q += 0.2) if (streets.blocked(X + nx * (o + q), Y + ny * (o + q)) || play.walk.solids?.has?.(X + nx * (o + q), Y + ny * (o + q))) { w = q; break; } if (w < 2 || w > 10.5) continue; let hyd = null, hd = 38; for (const c of streets.chunks.values()) { const H = c.props?.hydrants; if (!H) continue; for (let i = 0; i + 1 < H.length; i += 4) { const D = hypot(H[i] - cx, H[i + 1] - cy); if (D < hd) { hd = D; hyd = [H[i], H[i + 1]]; } } }
      return { car: [cx, cy, h], door: [X + nx * (o + w - 0.25), Y + ny * (o + w - 0.25)], kerb: [X + nx * o, Y + ny * o], hyd, nx, ny };
    } return null;
  }
  /** Hoses on the ground in one drawing: from the hydrant into the pump, from the pump over the sidewalk to the door. */
  function hoses(s) {
    const k = new Kit(), [x, y, h] = s.car, z = (px, py) => streets.height(px, py) + 0.045, side = (u, v) => [x + cos(h) * u + sin(h) * v, y + sin(h) * u - cos(h) * v]; const line = (a, b, bow, col, r, seed) => { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(8, Math.ceil(L / 0.45)), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, P = []; for (let i = 0; i <= n; i++) { const t = i / n, w = bow * sin(t * Math.PI) * sin(t * 7.3 + seed) + 0.16 * sin(t * 23 + seed * 2) * sin(t * Math.PI), px = a[0] + tx * L * t - ty * w, py = a[1] + ty * L * t + tx * w; P.push([px, py, z(px, py)]); } k.set(col, 0.85); k.tube(P, r, low ? 5 : 7); };
    const pump = side(0.3, 1.35), d = s.door; line(pump, [d[0] + cos(h) * 0.35, d[1] + sin(h) * 0.35], 1.3, 0xb9a45c, 0.036, 0.7); line([pump[0] - cos(h) * 0.4, pump[1] - sin(h) * 0.4], [d[0] - cos(h) * 0.25, d[1] - sin(h) * 0.25], 1.7, 0x8f2f25, 0.032, 2.9); if (s.hyd) line(side(0.9, 1.35), s.hyd, 0.9, 0x23262b, 0.055, 1.7); const q = side(-1.2, 2.0); k.set(0xb9a45c, 0.85); for (let i = 0; i < 3; i++) k.tube(Array.from({ length: 21 }, (_, j) => { const a = (j / 20) * TAU, r = 0.62 - i * 0.09; return [q[0] + cos(a) * r * 1.35, q[1] + sin(a) * r, z(q[0], q[1]) + i * 0.012]; }), 0.034, low ? 5 : 7);
    const m = new THREE.Mesh(k.done(), kitMaterial()); m.receiveShadow = true; m.castShadow = !low; group.add(m); return m;
  }
  function smoke() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 2, 32, 32, 31); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(0.5, 'rgba(255,255,255,.32)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.62 }), N); m.frustumCulled = false; m.setColorAt(0, C.set(1, 1, 1)); m.renderOrder = 7; group.add(m); return m; }
  function fire(s = site()) {
    if (!s) return false; const [x, y, h] = s.car, c = traffic.make(ENGINE, x, y, h, { col: RED }); for (const L of traffic.parked.values()) for (const p of L) if (!p.off && hypot(p.x - x, p.y - y) < 7.4 && abs((p.x - x) * -sin(h) + (p.y - y) * cos(h)) < 2) p.off = true; /* nobody parks in front of a fire */ c.on = 1; c.flash = 1 + rnd() * 9; traffic.extra.push(c);
    const j = { kind: 'fire', fire: true, car: c, state: 'work', t: 0, crew: [], site: s, z: 7.5 + Math.floor(rnd() * 3) * 3.3, line: 6 }; j.mesh = hoses(s); const at = (u, v) => [x + cos(h) * u + s.nx * v, y + sin(h) * u + s.ny * v], names = ['Firefighter', 'Firefighter', 'Lieutenant', 'Firefighter'], spots = [[at(0.35, 2.0), h - Math.PI / 2 + Math.PI, 'work'], [[s.door[0] - s.nx * 1.1 + cos(h) * 0.9, s.door[1] - s.ny * 1.1 + sin(h) * 0.9], atan2(s.ny, s.nx), 'hold'], [at(3.6, 2.6), atan2(s.ny, s.nx) + 0.4, 'talk'], [at(2.7, 2.9), atan2(-s.ny, -s.nx) + 0.6, 'listen']]; for (const [i, [q, a, move]] of spots.entries()) { if (low && i === 3) break; if (streets.blocked(q[0], q[1])) continue; const p = crew('fire', q[0], q[1], a, names[i]); p.move = p.rest = move; j.crew.push(p); } jobs.push(j); play.mark?.('law-fire', { x, y, color: '#ff7a2e', small: true, name: 'A fire' }); return j;
  }
  function burn(j, dt) {
    if (j.fire && j.state === 'work') {
      const c = j.car, d = hypot(c.x - me.x, c.y - me.y); j.d = d; if (j.t > 270 || d > (low ? 170 : 240)) { if (far(c, 45)) { play.mark?.('law-fire', null); return end(j); } if (j.t > 270) { j.state = 'pack'; play.mark?.('law-fire', null); for (const p of j.crew) p.go(c.x + cos(c.h) * 2.4 + sin(c.h) * 1.7, c.y + sin(c.h) * 2.4 - cos(c.h) * 1.7, { near: 0.7 }).then(() => { p.leave = true; }); j.t = 0; j.mesh?.removeFromParent(); j.mesh?.geometry.dispose(); j.mesh = null; if (puff) puff.visible = false; } return; }
      if ((j.line -= dt) <= 0 && d < 17 && j.crew.length) { j.line = 14 + rnd() * 12; pick(j.crew, rnd).say(pick(FIRE, rnd)); } if ((j.eyes = (j.eyes || 2) - dt) <= 0) { j.eyes = 14; if (d < 60) play.folk?.scare?.(c.x, c.y, 18, 'siren'); }
    } else if (j.state === 'pack' && j.t > 9) { for (const p of j.crew) p.leave = true; j.crew = []; j.fire = false; away(j); }
  }

  return {
    group, jobs, ambulance, pass, fire, site,
    update(dt, cam, night) {
      for (const j of jobs.slice()) { j.t += dt; if (j.over) continue; const c = j.car; if (c === traffic.mine || c.gone) { if (!c.gone && j.crew?.length) j.crew[0].say(c.t === ENGINE ? 'Hey! That is a fire engine! We are using that!' : 'Hey! That is an ambulance, not a cab!'); c.siren = false; j.car = null; if (j.kind === 'care') j.who.folk?.up?.(); end(j); continue; } G.shunt?.tick(c, j.bot && !j.bot.dead ? j.bot : null, dt, !(j.kind === 'fire' || j.state === 'out' || j.state === 'care')); if (j.state === 'away') { if ((far(c, low ? 60 : 85) && j.t > 3) || (j.t > 25 && far(c, 45)) || (j.t > 80 && far(c, 18)) || j.t > 240) end(j); } else if (j.kind === 'care') care(j, dt); else if (j.kind === 'fire') burn(j, dt); else if (j.kind === 'pass' && ((j.t > 6 && far(c, low ? 70 : 105)) || (j.bot.arrived && far(c, 30)))) end(j); else if (j.kind === 'pass' && j.bot.arrived) away(j); }
      for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].over) jobs.splice(i, 1);
      if (!G.hidden() && !G.heat.level) { if ((next -= dt) <= 0) next = jobs.length ? 20 : pass() ? (low ? 130 : 95) + rnd() * 110 : 12; if ((fireT -= dt) <= 0) fireT = jobs.some((j) => j.fire) || !fire() ? 25 : 380 + rnd() * 300; }
      const F = jobs.find((j) => j.fire && j.state === 'work' && j.d < 150); if (F && cam) { puff ||= smoke(); puff.visible = true; let i = 0; const s = F.site, [dx, dy] = s.door, k = 0.24 * (1 - night) + 0.012; step(dt, (o, up, r, a, spin) => { r *= min(1, a * 2.4); M.lookAt(cam.position, spot.set(dx, dy, F.z), cam.up).multiply(rot.makeRotationZ(spin)).scale(size.set(r, r, 1)).setPosition(dx - s.nx * (0.3 + up * 0.12) + cos(F.car.h) * o, dy - s.ny * (0.3 + up * 0.12) + sin(F.car.h) * o, F.z + up); puff.setMatrixAt(i, M); puff.setColorAt(i, C.setRGB(k, k, k * 1.03)); i++; }); puff.instanceMatrix.needsUpdate = true; puff.instanceColor.needsUpdate = true; } else if (puff) puff.visible = false;
    },
    /** For the test page and for those who ask: is something on its way? */ get busy() { return jobs.length > 0; }, soon(a = 0.1, b = 1e9) { next = a; fireT = b; },
    clear() { play.mark?.('law-fire', null); for (const j of jobs) end(j); jobs.length = 0; if (puff) puff.visible = false; next = 45 + rnd() * 60; fireT = 100 + rnd() * 150; },
  };
}
const rot = new THREE.Matrix4(), size = new THREE.Vector3(), spot = new THREE.Vector3();
