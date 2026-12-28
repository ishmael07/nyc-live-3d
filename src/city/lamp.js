// The light of the street lamps, one for the whole map, before the tone of what it falls on. New York changed nearly all of them to white diodes: 4000 K where the shops are, 3000 K among homes.
// These are the two as the near view shows them, whose eye has grown used to its lamps (src/walk/lamps.js, whiteOf() in src/walk/gfx/atmo.js; test/lamps-map.test.js holds the two together). Red, green, blue in real light, the brightest 1.
/** LAMP: the middle of the two, for walls, trees, cars and side streets; WIDE: those of the avenues. */
export const LAMP = [1, 0.92, 0.79], WIDE = [1, 0.975, 0.95];
const v3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(',')})`;
export const GLSL_LAMP = v3(LAMP), GLSL_WIDE = v3(WIDE);
/** The same as numbers of the screen, for the colours of the flat map. */
export const SHOWN = LAMP.map((v) => v ** (1 / 2.2));
