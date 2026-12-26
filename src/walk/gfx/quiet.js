// What a program already knows is not told to it again. three.js remembers single numbers, colours and matrices for every program, but sends whole lists (the lamps, the maps of the sun, the light of the
// street) with every material, changed or not: about 1,600 calls in a picture. Here every list keeps what was sent last, and goes to the graphics card only when a number in it is another one.
const LISTS = new Set([0x1406, 0x8b50, 0x8b51, 0x8b52, 0x8b5a, 0x8b5b, 0x8b5c, 0x1404, 0x8b53, 0x8b54, 0x8b55, 0x8b56, 0x8b57, 0x8b58, 0x8b59, 0x1405, 0x8dc6, 0x8dc7, 0x8dc8]); // numbers, vectors, matrices; no pictures: those must be bound every time
const own = new Float64Array(16);

/** Are these the numbers of last time? If not, they are noted. L: the note. v: numbers one after the other, or vectors, or matrices. n: how many of them the program has. */
export function known(L, v, n) {
  const a = v[0]; let same = true; if (typeof a === 'number' || typeof a === 'boolean' || a === undefined) { const l = v.length; if (L.length !== l) { L.length = l; same = false; } for (let i = 0; i < l; i++) if (L[i] !== v[i]) { L[i] = v[i]; same = false; } return same; }
  let k = 0; for (let j = 0; j < n; j++) {
    const q = v[j]; let e = own, l = 4; if (q.isVector4) { own[0] = q.x; own[1] = q.y; own[2] = q.z; own[3] = q.w; } else if (q.isVector3) { own[0] = q.x; own[1] = q.y; own[2] = q.z; l = 3; } else if (q.isVector2) { own[0] = q.x; own[1] = q.y; l = 2; } else if (q.isColor) { own[0] = q.r; own[1] = q.g; own[2] = q.b; l = 3; } else { e = q.elements || q.toArray(own); l = e === own ? 4 : e.length; }
    for (let i = 0; i < l; i++, k++) if (L[k] !== e[i]) { L[k] = e[i]; same = false; }
  }
  if (L.length !== k) { L.length = k; same = false; } return same;
}
/** One program: its lists go quiet. three makes a program's list of uniforms once and keeps it. */
export function hush(program) {
  let n = 0; for (const u of program.getUniforms().seq) { if (!(u.size > 0) || !u.cache || !LISTS.has(u.type) || u.quiet) continue; const send = u.setValue, L = u.cache; u.quiet = true; n++; u.setValue = function (gl, v, textures) { if (!known(L, v, this.size)) send.call(this, gl, v, textures); }; } return n;
}
/** Once per picture: takes one program that is finished and was not looked at yet. One only, as asking a program for its uniforms the first time takes a moment. */
export function createQuiet() { const seen = new WeakSet(); return (r) => { for (const p of r.info.programs) if (!seen.has(p) && p.isReady()) { seen.add(p); const gl = r.getContext(); if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) hush(p); /* who could not be built is left alone: gfx/warm.js tells about it */ return p; } return null; }; }
/** Only the first n of a herd go up: its matrices and colours. There is room for many more than are there. */
export function firstOf(o, n) { for (const a of [o.instanceMatrix, o.instanceColor]) if (a && n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
