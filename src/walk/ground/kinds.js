// What a piece of ground is. The number stands on every corner of the ground's triangles (`kind`); the shader in glsl.js has a branch for each.
/** 0..15: the ground itself (survey.js, build.js). 16..31: what has been done to it. 32..63: paint. 64..127: iron, 64 + page - 3. 128..255: litter, 128 + page - 7 (cells.js). */
export const K = { road: 0, kerb: 1, walk: 2, quay: 3, ramp: 4, pad: 5, grate: 6, hatch: 7, pond: 8, rock: 9, patch: 16, slab: 17, tar: 18, crack: 19, hole: 20, plate: 21, rail: 22, strip: 23, tarWalk: 24, cellar: 25, lights: 26, mouth: 27, track: 28, rails: 29, paint: 32, iron: 64, litter: 128 };
/** Paint: what it is made of. From `glyph` on a mark out of the pages of marks, in the order of MARKS (cells.js). */
export const INK = { white: 0, yellow: 1, box: 2, green: 3, red: 4, hatch: 5, glyph: 8 };
export const GLYPH = { bike: 8, ahead: 9, left: 10, right: 11, bus: 12, only: 13, stop: 14, share: 15, school: 16, slow: 17, chevron: 18, twenty: 19, spray: 20 };
/** Colours of the sprayed marks, as the law has them: electricity red, gas yellow, water blue, telephone orange, surveyors pink, planned digging white. */
export const SPRAY = { red: 0, yellow: 1, blue: 2, orange: 3, pink: 4, white: 5 };
/** Order of what lies on what: the higher one is seen. */
export const LAY = { ground: 0, old: 1, crack: 2, paint: 3, young: 4, iron: 5, spray: 6, loose: 7 };
