// Leaves and petals in the air. They come off the trees near the player when those shed (pheno.js), more in a gust, swing down, land, lie a while; a gust, a car or running feet lift the dry ones again. What lies for good is drawn by the ground (ground/litter.js) and by the cards round the player (grass.js).
//   air = createLeaves({ low, streets, map })     map: the pictures of the leaves (MAT.uGndA)
//   air.update(ctx, tracks)                       tracks: { me, cars } of snowfield.js' hook, or null
// Rates and speeds: a crown of ten metres carries some 26,000 leaves of 120 cm2 and loses them in 25 days, a ginkgo in three; a leaf sinks 1.0 to 1.6 m/s, a petal .5 to .9.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { wind } from './gfx/wind.js';
import { groupOf } from './ground/season.js';
import { openAt } from './ground/holes.js';
import { PAGE } from './ground/cells.js';
import { dress, today, tree } from './wear.js';

const { min, max, hypot, sin, cos, exp, floor, sqrt } = Math, PETAL = 12, CELL = [[11, 10, 9], [0, 1, 2, 12], [6, 7, 4, 5], [8, 9]]; // fields of the page of leaves by group (season.js)
/** Leaves a second that a tree lets go. now, next: its state (pheno.js) today and tomorrow; gust: wind now against 3 m/s. */
export function shed(now, next, dbh, gust) { const n = 26000 * min(1.6, max(0.05, (dbh || 8) / 14) ** 1.5), dry = now[5] > 0 || now[2] + now[3] > 0.05 ? 1 : 0; return (dry * max(0, now[0] - next[0]) * n) / 86400 * min(20, exp((gust - 1) * 1.36)); }
export const petals = (now) => (now[6] > 0.03 && now[4] > 0.05 ? 5 * min(1, now[6] * 2) * min(1, now[4] * 1.5) : 0);
/** One step of a leaf in the air. L: { x, y, z, v (how fast it sinks in still air), a (phase), w (turns a second), r (swing) }, u, q: wind there. → is it down? */
export function fly(L, dt, u, q, floorZ) { L.a += dt * 6.283 * L.w; L.up = max(0, (L.up || 0) - dt * 2.2); const k = 1 - exp(-dt * 3), low = min(1, 0.25 + (L.z - floorZ) / 3); L.vx += (u * low + cos(L.h) * L.r * cos(L.a) * 2.4 - L.vx) * k; L.vy += (q * low + sin(L.h) * L.r * cos(L.a) * 2.4 - L.vy) * k; L.x += L.vx * dt; L.y += L.vy * dt; L.z += (L.up - L.v * (0.72 + 0.45 * sin(L.a * 2))) * dt; if (L.z > floorZ + 0.012) return false; L.z = floorZ + 0.012; return true; }

export function createLeaves({ low, streets, map }) {
  const N = low ? 60 : 220, P = [], seat = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const a of [seat, look, tint]) a.setUsage(THREE.DynamicDrawUsage);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0.06, 0, -0.5, 0, 0.5, -0.5, 0.08, -0.5, 0.5, 0.08, 0, 0.5, 0, 0.5, 0.5, 0.05], 3)); g.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]); g.setAttribute('seat', seat); g.setAttribute('look', look); g.setAttribute('tint', tint); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: low ? { OUT2_OFF: 1 } : {}, uniforms: { ...W, uGndA: map }, vertexShader: /* glsl */ `attribute vec4 seat, look, tint; varying vec3 vWpos, vN, vU; varying vec4 vT; // seat: place, size; look: heading, roll, pitch, picture; tint: colour, how solid
    void main(){ float a=look.x, r=look.y, t=look.z; mat3 A=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.), B=mat3(1.,0.,0.,0.,cos(r),sin(r),0.,-sin(r),cos(r)), C=mat3(cos(t),0.,-sin(t),0.,1.,0.,sin(t),0.,cos(t)), M=A*B*C; vec3 q=M*(position*seat.w); vWpos=seat.xyz+q; vN=M*normalize(vec3(-position.x*.3,0.,1.)); float n=look.w; vU=vec3(position.xy+.5,n); if(n<${PETAL}.5) vU=vec3((vec2(mod(n,4.),floor(n/4.))+vec2(position.x+.5,.5-position.y))*.25,n); vT=tint; /*hill:legs vWpos seat.xy*/gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }`,
  fragmentShader: 'precision highp sampler2DArray; uniform sampler2DArray uGndA;\n' + OUT2 + HEAD + /* glsl */ `varying vec3 vN, vU; varying vec4 vT; void main(){ vec3 c=vT.rgb; if(vU.z>${PETAL}.5){ vec2 q=vU.xy-.5; if(dot(q*vec2(1.,1.5),q*vec2(1.,1.5))>.22) discard; } else { vec4 a=texture(uGndA,vec3(vU.xy,${PAGE.leaves}.)); if(a.a<.6) discard; float l=dot(a.rgb,vec3(.3,.6,.1)); c*=.45+l*5.; }
      vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.), sun=uSunV; c*=1.+.5*max(0.,-dot(n,sun))*vT.w; lit(c*(1.-.4*uWet),n,.6,0.,1.,0.); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; for (let i = 0; i < N; i++) P.push({ on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, v: 1, a: 0, w: 1, r: 0.5, h: 0, s: 0.1, t: 0, up: 0, c: [0.3, 0.2, 0.05], n: 0, roll: 0, pitch: 0, petal: false });
  let near = [], due = 0, at = 0, seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), A = [], B = [], w = [0, 0];
  /** The trees around that let something go now. */
  function trees(x, y) { near = []; const d = today(); for (const t of streets.tiles.values()) { const a = t?.trees; if (!a) continue; for (let i = 0; i < a.length; i += 4) { const k = a[i + 2] & 63; if (k >= 40 || hypot(a[i] - x, a[i + 1] - y) > (low ? 16 : 30)) continue; tree(k, a[i], a[i + 1], d, A); tree(k, a[i], a[i + 1], d + 1, B); const r = shed(A, B, a[i + 3], 1), p = petals(A), lies = A[5]; if (r > 1e-4 || p > 0 || lies > 0.15) { const D = dress(A[7], (a[i] * 7.31 + a[i + 1] * 3.17) % 1 < 0 ? 0.5 : (a[i] * 7.31 + a[i + 1] * 3.17) % 1, A); near.push({ x: a[i], y: a[i + 1], r, p, lies, g: groupOf(k), up: min(20, 4.5 + (a[i + 3] || 8) * 0.55), R: min(6, 1.6 + (a[i + 3] || 8) * 0.18), c: D.turned, q: D.petal }); } } } }
  function birth(t, petal, x, y, z, lift = 0) { let L = null; for (let k = 0; k < 6 && !L; k++) { at = (at + 1) % N; if (P[at].on !== 1) L = P[at]; } if (!L) return null; L.on = 1; L.x = x; L.y = y; L.z = z; L.vx = L.vy = 0; L.petal = petal; L.v = petal ? 0.5 + 0.4 * rnd() : 1 + 0.6 * rnd(); L.a = rnd() * 6.283; L.w = petal ? 0.6 + rnd() : 0.8 + 0.7 * rnd(); L.r = 0.3 + 0.5 * rnd(); L.h = rnd() * 6.283; L.t = 0; L.up = lift; L.s = petal ? 0.014 + 0.01 * rnd() : 0.07 + 0.07 * rnd(); const c = petal ? t.q : t.c, b = 0.8 + 0.4 * rnd(); for (let i = 0; i < 3; i++) L.c[i] = c[i] * b; const S = CELL[t.g - 1]; L.n = petal ? PETAL + 1 : S[floor(rnd() * S.length)]; return L; }
  /** What it falls onto. Over the stairs of the subway and over water it goes on down until nobody sees it. */
  const floorAt = (x, y) => { const z = streets.height(x, y); return openAt(streets, x, y, 0) ? z - 4 : (streets.dry ? streets.dry(x, y) < -0.1 : streets.wet?.(x, y)) ? z - 2.6 : z; };
  return {
    mesh, floor: floorAt, get flying() { let n = 0; for (const L of P) if (L.on === 1) n++; return n; }, get trees() { return near; },
    update(ctx, T = null) {
      const { x, y } = ctx.player, dt = min(0.1, ctx.dt); if (ctx.player.z > 30 || W.uUnder.value > 0.5) { mesh.visible = false; return; } if ((due -= dt) < 0) { due = 1.5; trees(x, y); }
      const g3 = wind.here / 3, wet = W.uWet.value; for (const t of near) { const boost = min(20, exp((g3 - 1) * 1.36)); let n = t.r * boost * dt; if (n > rnd()) { const a = rnd() * 6.283, r = t.R * sqrt(rnd()); birth(t, false, t.x + cos(a) * r, t.y + sin(a) * r, t.up * (0.45 + 0.5 * rnd())); } n = t.p * (0.4 + 0.6 * g3) * dt * (low ? 0.3 : 1); while (n > rnd()) { n -= 1; const a = rnd() * 6.283, r = t.R * sqrt(rnd()); birth(t, true, t.x + cos(a) * r, t.y + sin(a) * r, t.up * (0.35 + 0.45 * rnd())); } }
      // what a car or running feet lift out of the gutter, a few metres behind them
      if (T && near.length && wet < 0.25) { const kick = (px, py, h, v, k) => { for (const t of near) if (t.lies > 0.15 && hypot(t.x - px, t.y - py) < 7 && rnd() < k * t.lies * dt) { const s = (rnd() - 0.5) * 1.8, L = birth(t, false, px - cos(h) * 2 - sin(h) * s, py - sin(h) * 2 + cos(h) * s, 0.1, 0.8 + rnd() * 1.4); if (L) { L.vx = cos(h) * v * 0.35; L.vy = sin(h) * v * 0.35; } } }; for (const c of T.cars || []) if (c.v > 3 && hypot(c.x - x, c.y - y) < 25) kick(c.x, c.y, c.h, c.v, 9); const m = T.me; if (m && m.speed > 3.6 && !m.seat) kick(m.x + cos(m.heading) * 2, m.y + sin(m.heading) * 2, m.heading, m.speed * 0.5, 6); }
      let n = 0; for (const L of P) { if (!L.on) continue; if (hypot(L.x - x, L.y - y) > 45) { L.on = 0; continue; }
        if (L.on === 1) { wind.at(L.x, L.y, w); const z = floorAt(L.x, L.y); if (streets.kerb(L.x, L.y) > 1.2 && streets.blocked(L.x + L.vx * 0.12, L.y + L.vy * 0.12)) { L.vx *= -0.3; L.vy *= -0.3; w[0] = w[1] = 0; } if (fly(L, dt, w[0] * 0.6, w[1] * 0.6, z)) { L.on = 2; L.t = 0; L.pitch *= 0.1; L.roll *= 0.1; } else { L.roll = sin(L.a) * (L.petal ? 1.4 : 0.9); L.pitch = cos(L.a * 0.7) * 0.7; L.h += dt * L.w * 2; } }
        else { L.t += dt; if (L.t > 9) { L.on = 0; continue; } if (wet < 0.25 && L.t > 0.6 && wind.here * wind.gust(L.x, L.y) > 5.5 && rnd() < dt * 0.6) { L.on = 1; L.up = 0.7 + rnd(); L.z += 0.03; } else { const k = exp(-dt * 8); L.roll *= k; L.pitch *= k; } }
        const s = L.s * (L.on === 2 ? min(1, (9 - L.t) / 1.5) : 1); seat.setXYZW(n, L.x, L.y, L.z, s); look.setXYZW(n, L.h, L.roll, L.pitch, L.n); tint.setXYZW(n, L.c[0], L.c[1], L.c[2], L.on === 1 ? 1 : 0); n++; }
      g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of [seat, look, tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
}
