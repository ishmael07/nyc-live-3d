// What a program already knows is not told to it again. three.js remembers single numbers, colours and matrices for every program, but sends whole lists (the lamps, the maps of the sun, the light of the
// street) with every material, changed or not: about 1,600 calls in a picture. Here every list keeps what was sent last, and goes to the graphics card only when a number in it is another one.
const LISTS = new Set([0x1406, 0x8b50, 0x8b51, 0x8b52, 0x8b5a, 0x8b5b, 0x8b5c, 0x1404, 0x8b53, 0x8b54, 0x8b55, 0x8b56, 0x8b57, 0x8b58, 0x8b59, 0x1405, 0x8dc6, 0x8dc7, 0x8dc8]); // numbers, vectors, matrices; no pictures: those must be bound every time
// one small loop for each kind of list: they run 1,600 times in a picture over 29,000 numbers, and must not make anything
const four = (L, v, n) => { let same = true; for (let j = 0, k = 0; j < n; j++, k += 4) { const q = v[j], x = q.x, y = q.y, z = q.z, w = q.w; if (L[k] !== x || L[k + 1] !== y || L[k + 2] !== z || L[k + 3] !== w) { L[k] = x; L[k + 1] = y; L[k + 2] = z; L[k + 3] = w; same = false; } } return same; };
const three = (L, v, n) => { let same = true; for (let j = 0, k = 0; j < n; j++, k += 3) { const q = v[j], x = q.x, y = q.y, z = q.z; if (L[k] !== x || L[k + 1] !== y || L[k + 2] !== z) { L[k] = x; L[k + 1] = y; L[k + 2] = z; same = false; } } return same; };
const two = (L, v, n) => { let same = true; for (let j = 0, k = 0; j < n; j++, k += 2) { const q = v[j], x = q.x, y = q.y; if (L[k] !== x || L[k + 1] !== y) { L[k] = x; L[k + 1] = y; same = false; } } return same; };
const row = (L, v, n) => { let same = true; for (let i = 0; i < n; i++) if (L[i] !== v[i]) { L[i] = v[i]; same = false; } return same; };
const each = (L, v, n) => { let same = true, k = 0; for (let j = 0; j < n; j++) { const e = v[j].elements || v[j].toArray(); for (let i = 0; i < e.length; i++, k++) if (L[k] !== e[i]) { L[k] = e[i]; same = false; } } return same; };
const note = (n) => new Float64Array(n).fill(NaN);

/** Are these the numbers of last time? If not, they are noted. M: { L } the note. v: numbers one after the other, or vectors, or matrices. n: how many of them the program has. */
export function known(M, v, n) {
  const a = v[0]; if (typeof a !== 'object') { const l = v.length; if (M.L?.length !== l) { M.L = note(l); if (!l) return false; } return row(M.L, v, l); }
  const s = a.elements ? a.elements.length : a.isVector3 || a.isColor ? 3 : a.isVector2 ? 2 : 4; if (M.L?.length !== n * s) M.L = note(n * s); return a.isVector4 ? four(M.L, v, n) : a.isVector3 ? three(M.L, v, n) : a.isVector2 ? two(M.L, v, n) : each(M.L, v, n);
}
/** One program: its lists go quiet. three makes a program's list of uniforms once and keeps it. */
export function hush(program) {
  let n = 0; for (const u of program.getUniforms().seq) { if (!(u.size > 0) || !u.cache || !LISTS.has(u.type) || u.quiet) continue; const send = u.setValue, M = { L: null }; u.quiet = true; n++; u.setValue = function (gl, v, textures) { if (!known(M, v, this.size)) send.call(this, gl, v, textures); }; } return n;
}
/** Once per picture: takes one program that is finished and was not looked at yet. One only, as asking a program for its uniforms the first time takes a moment. */
export function createQuiet() { const seen = new WeakSet(); return (r) => { for (const p of r.info.programs) if (!seen.has(p) && p.isReady()) { seen.add(p); const gl = r.getContext(); if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) hush(p); /* who could not be built is left alone: gfx/warm.js tells about it */ return p; } return null; }; }
/** Only the first n of a herd go up: its matrices and colours. There is room for many more than are there. */
export function firstOf(o, n) { for (const a of [o.instanceMatrix, o.instanceColor]) if (a && n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
