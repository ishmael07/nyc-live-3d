// Flags on staffs that lean out from a wall, and on tall masts. They wave in the shader: see aB in kit.js.
import { surface } from './kit.js';

/** Colour, then from and to: along the staff and out into the cloth, in shares of the flag. */
export const FLAGS = {
  us: [['#e9e6dc', 0, 0, 1, 1], ...Array.from({ length: 7 }, (_, i) => ['#b32234', (i * 2) / 13, 0, (i * 2 + 1) / 13, 1]), ['#2c3560', 6 / 13, 0, 1, 0.4]],
  city: [['#e9e6dc', 0, 0, 1, 1], ['#27468f', 0, 0, 1, 1 / 3], ['#d97a2b', 0, 2 / 3, 1, 1], ['#27468f', 0.36, 0.44, 0.64, 0.56]], // blue, white and orange with the seal
  house: [['#1f4d3a', 0, 0, 1, 1], ['#c79a42', 0.3, 0.35, 0.7, 0.65]], plain: [['#e9e6dc', 0, 0, 1, 1], ['#c79a42', 0, 0, 0.1, 1], ['#c79a42', 0.9, 0, 1, 1], ['#1f4d3a', 0.3, 0.38, 0.7, 0.62]],
  blue: [['#1c3f74', 0, 0, 1, 1], ['#e9e6dc', 0.28, 0.3, 0.72, 0.7], ['#1c3f74', 0.38, 0.38, 0.62, 0.62]],
};
/** The cloth: at(t, h) = the point at the share t of the staff and h of the cloth; nx, ny: which way its front looks. */
function cloth(M, name, at, nx, ny, deep, phase) {
  FLAGS[name].forEach(([c, t0, h0, t1, h1], q) => { M.use(surface('flag ' + c, { kind: 'paint', c, rough: 0.85, flood: [0.25, 0, 90] })); for (const e of [1, -1]) { let last = -1; const m = M.low || h1 - h0 < 0.5 ? 2 : 4, o = e * (0.02 + q * 0.004); for (let i = 0; i <= m; i++) { const h = h0 + ((h1 - h0) * i) / m, A = at(t0, h), B = at(t1, h), w = -0.03 - h * 0.35, u = M.v(A[0] + nx * o, A[1] + ny * o, A[2], nx * e, ny * e, 0, h * 2, 0, w, phase); M.v(B[0] + nx * o, B[1] + ny * o, B[2], nx * e, ny * e, 0, h * 2, 1, w, phase); if (i) e > 0 ? M.i.push(last, last + 1, u + 1, last, u + 1, u) : M.i.push(last, u, u + 1, last, u + 1, last + 1); last = u; } } });
}
/** A staff of 1.41 r metres that leans out from a wall (towards -y) at x, y, z; the cloth hangs l metres down. */
export function staff(M, pole, x, y, z, name, l, { r = 3.5, phase = 0 } = {}) {
  M.use(pole).tube([[x, y, z], [x, y - r, z + r]], 0.05, M.low ? 3 : 5).turn([[0, z + r - 0.05], [0.12, z + r + 0.05], [0, z + r + 0.2]], 6, { x, y: y - r - 0.05 });
  cloth(M, name, (t, h) => [x, y - r * (0.386 + t * 0.33), z + r * (0.386 + t * 0.33) - h * l], 1, 0, l, phase);
}
/** A mast of H metres at x, y, z; the flag (w by h) streams away from it in the direction a. */
export function mast(M, pole, x, y, z, H, name, w, h, a = 0.4, phase = 0, thick = 1) {
  M.use(pole).turn([[0.0085 * H * thick, z], [0.0045 * H * thick, z + H - 0.3], [0.013 * H, z + H - 0.15], [0, z + H + 0.012 * H]], M.near && !M.low ? 8 : 4, { x, y, smooth: true }); const c = Math.cos(a), s = Math.sin(a);
  cloth(M, name, (t, k) => [x + c * k * w, y + s * k * w, z + H - 0.4 - h * (1 - t) - k * k * h * 0.22], -s, c, w, phase);
}
