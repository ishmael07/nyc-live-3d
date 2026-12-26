// Parts for the great bridges: struts, slabs that follow a sloping deck, see-through sheets of trusses and ropes, and long models cut into pieces, of which only the ones round the player are drawn in full.
import * as THREE from 'three';
import { Mason, material } from './kit.js';
import { hills } from '../../height.js';
import { HILL, GLSL_HILL } from '../hills.js';
import { bridgeUp } from '../levels/true.js';

export class Smith extends Mason {
  /** Four-sided member between two points: w across (level), h upwards. skip: letters of faces to leave out: t top, b bottom, l left, r right. */
  strut(p, q, w, h = w, skip = '') {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d); if (L < 1e-3) return this; for (let i = 0; i < 3; i++) d[i] /= L;
    const m = Math.hypot(d[0], d[1]), s = m < 0.02 ? [1, 0, 0] : [d[1] / m, -d[0] / m, 0], u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]], o = (P, i, j) => [P[0] + (s[0] * i * w + u[0] * j * h) / 2, P[1] + (s[1] * i * w + u[1] * j * h) / 2, P[2] + (s[2] * i * w + u[2] * j * h) / 2];
    const f = (a, b, W) => this.quad(o(p, ...a), o(q, ...a), o(q, ...b), o(p, ...b), { uv: [[0, 0], [L, 0], [L, W], [0, W]] });
    if (!skip.includes('r')) f([1, -1], [1, 1], h); if (!skip.includes('t')) f([1, 1], [-1, 1], w); if (!skip.includes('l')) f([-1, 1], [-1, -1], h); if (!skip.includes('b')) f([-1, -1], [1, -1], w); return this;
  }
  /** A length of deck from t0 to t1 between o0 and o1. a, b: [underside, top] at both ends. skip: t top, b bottom, l and r the sides, 0 and 1 the ends. */
  run(t0, t1, o0, o1, a, b, skip = '01') {
    const q = (A, B, C, D, uv) => this.quad(A, B, C, D, { uv });
    if (!skip.includes('t')) q([t0, o0, a[1]], [t1, o0, b[1]], [t1, o1, b[1]], [t0, o1, a[1]], [[t0, o0], [t1, o0], [t1, o1], [t0, o1]]); if (!skip.includes('b')) q([t0, o1, a[0]], [t1, o1, b[0]], [t1, o0, b[0]], [t0, o0, a[0]], [[t0, -o1], [t1, -o1], [t1, -o0], [t0, -o0]]);
    if (!skip.includes('r')) q([t0, o0, a[0]], [t1, o0, b[0]], [t1, o0, b[1]], [t0, o0, a[1]], [[t0, 0], [t1, 0], [t1, b[1] - b[0]], [t0, a[1] - a[0]]]); if (!skip.includes('l')) q([t1, o1, b[0]], [t0, o1, a[0]], [t0, o1, a[1]], [t1, o1, b[1]], [[-t1, 0], [-t0, 0], [-t0, a[1] - a[0]], [-t1, b[1] - b[0]]]);
    if (!skip.includes('0')) q([t0, o1, a[0]], [t0, o0, a[0]], [t0, o0, a[1]], [t0, o1, a[1]], [[-o1, 0], [-o0, 0], [-o0, a[1] - a[0]], [-o1, a[1] - a[0]]]); if (!skip.includes('1')) q([t1, o0, b[0]], [t1, o1, b[0]], [t1, o1, b[1]], [t1, o0, b[1]], [[o0, 0], [o1, 0], [o1, b[1] - b[0]], [o0, b[1] - b[0]]]); return this;
  }
  /** A thin sheet seen from both sides. It carries a drawing one can see through, so it throws no shadow (the mark in `seed`, read by DARK). */
  sheet(a, b, c, d, uv, one = false) { const s = this.seed; this.seed = 255; this.quad(a, b, c, d, { uv }); if (!one) this.quad(b, a, d, c, { uv: [uv[1], uv[0], uv[3], uv[2]] }); this.seed = s; return this; }
  /** Upright sheet along the bridge at o, from height a to b at t0 and from c to d at t1. u0, u1: where the drawing starts and ends. */
  veil(t0, t1, o, [a, b], [c, d], u0 = t0, u1 = t1, one = false) { return this.sheet([t0, o, a], [t1, o, c], [t1, o, d], [t0, o, b], [[u0, 0], [u1, 0], [u1, d - c], [u0, b - a]], one); }
}
/** Shadows of the bridges: everything but the see-through sheets. */
const DARK = new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 aS; void main(){ /*hill:level*/gl_Position=aS.z>254.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });

/** The same for shapes that hold their height over the sea: shadows know no hills. */
let dark = null; export const DARK_HIGH = () => (dark ||= new THREE.ShaderMaterial({ uniforms: HILL, vertexShader: `${GLSL_HILL}${DARK.vertexShader.replace('/*hill:level*/', 'vec4 w=modelMatrix*vec4(position,1.); w.z-=hillAt(w.xy); /*hill:none*/').replace('modelMatrix*vec4(position,1.); }', 'w; }')}`, fragmentShader: DARK.fragmentShader }));
/** One model made of pieces in order along the bridge: [t0, t1, build(M)]. Works for a few milliseconds a call; true when the geometry is there. */
export class Strip {
  /** o.up: brings the finished corners to their true heights (rises). */
  constructor(pieces, o) { this.pieces = pieces; this.M = o.smith || new Smith(o); this.up = o.up || null; this.cuts = []; this.geo = null; this.tris = 0; }
  step(ms = 4) { if (this.geo) return true; const end = performance.now() + ms; while (this.cuts.length < this.pieces.length) { const [a, b, f] = this.pieces[this.cuts.length], s = this.M.i.length; f(this.M); this.cuts.push([a, b, s, this.M.i.length]); if (performance.now() > end) return false; } if (this.up) { this.up(this.M.p); this.up = null; return false; } if (this.M.warp?.()) return false; /* laid along a bend in a frame of its own */ this.work ||= this.M.closing(); let r; while (!(r = this.work.next()).done) if (performance.now() > end) return false; this.work = null; this.geo = r.value; this.tris = this.geo.index.count / 3; this.solid = [this.geo.attributes.position.array, this.geo.index.array]; this.M = null; return true; }
  /** First and last index of the pieces that touch [t0, t1]. */
  span(t0, t1) { let a = -1, b = 0; for (const c of this.cuts) if (c[1] > t0 && c[0] < t1) { if (a < 0) a = c[2]; b = c[3]; } return a < 0 ? [0, 0] : [a, b]; }
  /** Another view of the same buffers with a range of its own. */
  twin() { const g = new THREE.BufferGeometry(), s = this.geo; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); g.boundingSphere = s.boundingSphere; g.boundingBox = s.boundingBox; return g; }
}
/** Whether a bridge stands at its true height, and what takes its shape there; t0: where along it the shape begins. */
export const rises = (b, place, t0 = 0) => (hills.on && b?.high ? (p) => bridgeUp(p, b, place, t0) : null);
/** On the hills nothing near is built before the ground below it is known. */
export function known(b, place, t0, t1) { if (!hills.on) return true; if (!b.high) return false; const q = [0, 0]; let ok = true; for (let t = t0; ; t = Math.min(t1, t + 400)) { place(b, t, 0, q); if (!hills.settled(q[0], q[1], 60)) { ok = false; hills.around(q[0], q[1], 60).catch(() => 0); } if (t >= t1) break; } return ok; }
/** high: the corners hold their height over the sea. */
export function piece(geo, low, name, high = false) { const m = new THREE.Mesh(geo, material({ low, high })); m.customDepthMaterial = high ? DARK_HIGH() : DARK; if (high && !geo.userData.high) { geo.userData.high = true; geo.computeBoundingSphere(); geo.boundingSphere.radius += 45; } /* the ball round it counts from the sea */ m.castShadow = m.receiveShadow = true; m.userData.cast = 0b1110; m.name = name; return m; }
