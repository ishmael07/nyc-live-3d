// Small mesh builder: quads with colour, material number and "size aware" uv (metres from the middle + half size).
import * as THREE from 'three';
import { M } from './material.js';

const tmp = new THREE.Color();
export const rgb = (h) => { tmp.set(h); tmp.convertLinearToSRGB(); return [tmp.r, tmp.g, tmp.b]; };
const WHITE = [1, 1, 1];

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; }
  vert(p, n, c, mat, u) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], mat / 255); this.u.push(u ? u[0] : 0, u ? u[1] : 0, u ? u[2] : 0, u ? u[3] : 0); return this.v++; }
  // corners in any winding; `face` = direction the quad must look to. uv per corner, normals optional per corner
  quad(a, b, c, d, face, col = WHITE, mat = 0, uvs = null, ns = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const ex = c[0] - b[0], ey = c[1] - b[1], ez = c[2] - b[2];
    nx += uy * ez - uz * ey; ny += uz * ex - ux * ez; nz += ux * ey - uy * ex;
    let l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const flip = nx * face[0] + ny * face[1] + nz * face[2] < 0;
    const n = flip ? [-nx, -ny, -nz] : [nx, ny, nz];
    const s = this.v;
    this.vert(a, ns ? ns[0] : n, col, mat, uvs?.[0]); this.vert(b, ns ? ns[1] : n, col, mat, uvs?.[1]); this.vert(c, ns ? ns[2] : n, col, mat, uvs?.[2]); this.vert(d, ns ? ns[3] : n, col, mat, uvs?.[3]);
    if (flip) this.i.push(s, s + 2, s + 1, s, s + 3, s + 2); else this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // axis aligned box; skip = string with faces to leave out (x X y Y z Z, capital = positive side)
  box(x0, x1, y0, y1, z0, z1, col, mat = 0, skip = '') {
    const q = (a, b, c, d, f) => this.quad(a, b, c, d, f, col, mat);
    if (!skip.includes('X')) q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    if (!skip.includes('x')) q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
    if (!skip.includes('Y')) q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    if (!skip.includes('y')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    if (!skip.includes('Z')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    if (!skip.includes('z')) q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
  }
  // wheel: cylinder around the y axis, visible face on the `out` side
  wheel(x, y, z, r, w, out, seg, tyre, hub, rHub, mat = 0) {
    const yo = y + out * w / 2, yi = y - out * w / 2;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * 2 * Math.PI, b = ((k + 1) / seg) * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad([x + r * ca, yi, z + r * sa], [x + r * cb, yi, z + r * sb], [x + r * cb, yo, z + r * sb], [x + r * ca, yo, z + r * sa], [ca + cb, 0, sa + sb], tyre, mat, null, [[ca, 0, sa], [cb, 0, sb], [cb, 0, sb], [ca, 0, sa]]);
      this.quad([x + r * ca, yo, z + r * sa], [x + r * cb, yo, z + r * sb], [x + rHub * cb, yo, z + rHub * sb], [x + rHub * ca, yo, z + rHub * sa], [0, out, 0], tyre, mat);
      if (!(k & 1)) { const c = ((k + 2) / seg) * 2 * Math.PI, yh = yo - out * 0.03; this.quad([x, yh, z], [x + rHub * ca, yo, z + rHub * sa], [x + rHub * cb, yo, z + rHub * sb], [x + rHub * Math.cos(c), yo, z + rHub * Math.sin(c)], [0, out, 0], hub, mat); }
    }
  }
  // side wall at y = side * yw with rectangular holes: bands [{z0,z1,mat,col}], holes [{x0,x1,z0,z1}]
  wall(side, yw, x0, x1, bands, holes) {
    const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h.x0, h.x1])])].filter((x) => x >= x0 - 1e-6 && x <= x1 + 1e-6).sort((a, b) => a - b);
    for (const b of bands) {
      let run = null; // merge neighbouring columns with the same free intervals
      const flush = () => { if (run) for (const [a, c] of run.iv) this.quad([run.x0, side * yw, a], [run.x1, side * yw, a], [run.x1, side * yw, c], [run.x0, side * yw, c], [0, side, 0], b.col, b.mat); run = null; };
      for (let k = 0; k + 1 < xs.length; k++) {
        const xa = xs[k], xb = xs[k + 1], xm = (xa + xb) / 2; if (xb - xa < 1e-5) continue;
        let iv = [[b.z0, b.z1]];
        for (const h of holes) if (xm > h.x0 && xm < h.x1) iv = iv.flatMap(([a, c]) => (h.z1 <= a || h.z0 >= c ? [[a, c]] : [[a, h.z0], [h.z1, c]].filter(([s, t]) => t - s > 1e-4)));
        const key = JSON.stringify(iv);
        if (run && run.key === key) run.x1 = xb; else { flush(); run = { key, iv, x0: xa, x1: xb }; }
      }
      flush();
    }
  }
  // flat panel parallel to the side wall, with size-aware uv (u to the right as seen from outside)
  panel(side, y, x0, x1, z0, z1, col, mat, uv = null) {
    const hw = (x1 - x0) / 2, hh = (z1 - z0) / 2, s = -side; // seen from the left side (+y), forward (+x) is to the left
    const U = uv ?? [[-hw * s, -hh, hw, hh], [hw * s, -hh, hw, hh], [hw * s, hh, hw, hh], [-hw * s, hh, hw, hh]];
    this.quad([x0, side * y, z0], [x1, side * y, z0], [x1, side * y, z1], [x0, side * y, z1], [0, side, 0], col, mat, U);
  }
  reveal(side, yo, yi, x0, x1, z0, z1, col, mat = 0) { // edges of a recess
    const a = side * yo, b = side * yi;
    this.quad([x0, a, z0], [x0, b, z0], [x0, b, z1], [x0, a, z1], [1, 0, 0], col, mat);
    this.quad([x1, a, z0], [x1, b, z0], [x1, b, z1], [x1, a, z1], [-1, 0, 0], col, mat);
    this.quad([x0, a, z0], [x1, a, z0], [x1, b, z0], [x0, b, z0], [0, 0, 1], col, mat);
    this.quad([x0, a, z1], [x1, a, z1], [x1, b, z1], [x0, b, z1], [0, 0, -1], col, mat);
  }
  get tris() { return this.i.length / 3; }
  geometry() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.map((x) => Math.round(Math.max(-1, Math.min(1, x)) * 127))), 3, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255))), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(this.u), 4));
    g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    return g;
  }
}

// Half cross-section from the lower edge up and over to the middle of the roof
export function halfSection(w, h, zb, zw, e = 0.62, n = 7) {
  const pts = [[w / 2, zb], [w / 2, zw]];
  for (let k = 1; k <= n; k++) { const a = (k / n) * Math.PI / 2; pts.push([(w / 2) * Math.pow(Math.max(0, Math.cos(a)), e), zw + (h - zw) * Math.pow(Math.sin(a), e)]); }
  pts[pts.length - 1] = [0, h];
  return pts;
}
export function halfWidthAt(sec, z) {
  if (z <= sec[1][1]) return sec[0][0];
  for (let k = 1; k + 1 < sec.length; k++) if (z <= sec[k + 1][1]) { const t = (z - sec[k][1]) / (sec[k + 1][1] - sec[k][1] || 1); return sec[k][0] + (sec[k + 1][0] - sec[k][0]) * t; }
  return 0;
}
// roof over the length x0..x1
export function roof(b, sec, x0, x1, matFor) {
  const N = sec.map((_, k) => { const a = sec[Math.max(1, k - 1)], c = sec[Math.min(sec.length - 1, k + 1)]; let ny = c[1] - a[1], nz = a[0] - c[0]; const l = Math.hypot(ny, nz) || 1; return [ny / l, nz / l]; });
  N[1] = [1, 0]; N[N.length - 1] = [0, 1];
  for (let k = 1; k + 1 < sec.length; k++) {
    const [y0, z0] = sec[k], [y1, z1] = sec[k + 1], m = matFor(k, (z0 + z1) / 2);
    for (const s of [1, -1]) {
      const na = [0, s * N[k][0], N[k][1]], nb = [0, s * N[k + 1][0], N[k + 1][1]];
      b.quad([x0, s * y0, z0], [x1, s * y0, z0], [x1, s * y1, z1], [x0, s * y1, z1], [0, s * (y0 + y1), 1], m.col, m.mat, null, [na, na, nb, nb]);
    }
  }
}

// A shaped end of a vehicle. f(y, z) = x of the face, dir = +1 front / -1 rear. Outline = cross-section scaled by k.
export class Face {
  constructor(b, { f, dir, sec, zb, zt, inset = 0.985 }) { this.b = b; this.f = f; this.dir = dir; this.sec = sec; this.zb = zb; this.zt = zt; this.inset = inset; }
  P(y, z, off = 0) { return [this.f(y, z) + this.dir * off * 1.5, y, z]; }
  N(y, z) { const e = 0.01, dy = (this.f(y + e, z) - this.f(y - e, z)) / (2 * e), dz = (this.f(y, z + e) - this.f(y, z - e)) / (2 * e); const d = this.dir, l = Math.hypot(1, dy, dz); return [d / l, -d * dy / l, -d * dz / l]; }
  // base skin; style(y,z) -> {col, mat}
  skin(rows, cols, style) {
    const { b, sec, inset, zb, zt } = this, z = [], pts = sec.filter((p) => p[1] > zb && p[1] < zt - 0.002).map((p) => p[1]);
    for (let k = 0; k <= rows; k++) z.push(zb + ((sec[1][1] - zb) * k) / rows);
    for (const p of pts) if (p > sec[1][1] + 0.01) z.push(p); z.push(zt);
    this.rows = z;
    for (let r = 0; r + 1 < z.length; r++) for (let c = 0; c < cols; c++) {
      const w0 = halfWidthAt(sec, z[r]) * inset, w1 = halfWidthAt(sec, z[r + 1]) * inset, t0 = -1 + (2 * c) / cols, t1 = -1 + (2 * (c + 1)) / cols;
      const q = [[t0 * w0, z[r]], [t1 * w0, z[r]], [t1 * w1, z[r + 1]], [t0 * w1, z[r + 1]]], s = style((t0 + t1) / 2 * w0, (z[r] + z[r + 1]) / 2);
      b.quad(...q.map((p) => this.P(p[0], p[1])), [this.dir, 0, 0.2], s.col, s.mat, null, q.map((p) => this.N(p[0], p[1])));
    }
    return this;
  }
  // join the edge of the face to the walls and roof, which end at x = xe
  wrap(xe, style) {
    const { b, sec, inset, rows } = this;
    for (const s of [1, -1]) for (let r = 0; r + 1 < rows.length; r++) {
      const za = rows[r], zc = rows[r + 1], ya = halfWidthAt(sec, za), yc = halfWidthAt(sec, zc), st = style((za + zc) / 2);
      const up = [0, s * (zc - za + 1e-4), Math.max(0, ya - yc)], l = Math.hypot(up[1], up[2]), side = [0, up[1] / l, up[2] / l];
      const mixN = (y, z) => { const f = this.N(y, z), v = [f[0] * 0.5 + side[0], f[1] * 0.5 + side[1], f[2] * 0.5 + side[2]], q = Math.hypot(...v); return v.map((k) => k / q); };
      b.quad([xe, s * ya, za], this.P(s * ya * inset, za), this.P(s * yc * inset, zc), [xe, s * yc, zc], side, st.col, st.mat, null, [side, mixN(s * ya * inset, za), mixN(s * yc * inset, zc), side]);
    }
    return this;
  }
  // patch lying on the face, y0..y1 as seen in vehicle coordinates; uv runs left to right for somebody looking at it
  patch(y0, y1, z0, z1, off, col, mat, nx = 1, nz = 1) {
    const { b, dir } = this, hw = (y1 - y0) / 2, hh = (z1 - z0) / 2, ym = (y0 + y1) / 2, zm = (z0 + z1) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const ya = y0 + ((y1 - y0) * i) / nx, yb = y0 + ((y1 - y0) * (i + 1)) / nx, za = z0 + ((z1 - z0) * j) / nz, zb = z0 + ((z1 - z0) * (j + 1)) / nz;
      const q = [[ya, za], [yb, za], [yb, zb], [ya, zb]];
      b.quad(...q.map((p) => this.P(p[0], p[1], off)), [dir, 0, 0], col, mat, q.map((p) => [(p[0] - ym) * dir, p[1] - zm, hw, hh]), q.map((p) => this.N(p[0], p[1])));
    }
    return this;
  }
  // band between two curves: rows [[z, yLeft, yRight], ...]
  shape(rows, off, col, mat, nx = 2) {
    const { b, dir } = this;
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < nx; i++) {
      const [z0, a0, b0] = rows[r], [z1, a1, b1] = rows[r + 1], l = (a, c, t) => a + (c - a) * t;
      const q = [[l(a0, b0, i / nx), z0], [l(a0, b0, (i + 1) / nx), z0], [l(a1, b1, (i + 1) / nx), z1], [l(a1, b1, i / nx), z1]];
      b.quad(...q.map((p) => this.P(p[0], p[1], off)), [dir, 0, 0.1], col, mat, null, q.map((p) => this.N(p[0], p[1])));
    }
    return this;
  }
  mirror(fn) { fn(1); fn(-1); return this; } // same thing left and right
  digits(yLeft, z0, h, n, off, col, flag = 0) { // number text; yLeft = left end for the viewer
    const { b, dir } = this, w = h * 0.62;
    for (let i = 0; i < n; i++) {
      const ya = yLeft + dir * i * w, yb = ya + dir * w, q = [[ya, z0], [yb, z0], [yb, z0 + h], [ya, z0 + h]];
      b.quad(...q.map((p) => this.P(p[0], p[1], off)), [dir, 0, 0], col, M.NUMBER, [[i, 0, n, flag], [i + 0.9999, 0, n, flag], [i + 0.9999, 1, n, flag], [i, 1, n, flag]], q.map((p) => this.N(p[0], p[1])));
    }
    return this;
  }
}
export function sideDigits(b, side, y, xLeft, z0, h, n, col, flag = 0) { // xLeft = left end for somebody standing outside
  const w = h * 0.62, d = -side;
  for (let i = 0; i < n; i++) {
    const xa = xLeft + d * i * w, xb = xa + d * w;
    b.quad([xa, side * y, z0], [xb, side * y, z0], [xb, side * y, z0 + h], [xa, side * y, z0 + h], [0, side, 0], col, M.NUMBER, [[i, 0, n, flag], [i + 0.9999, 0, n, flag], [i + 0.9999, 1, n, flag], [i, 1, n, flag]]);
  }
}
