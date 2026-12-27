// The same lots every time: crowds, noise and traffic in the tests draw them with Math.random, and a test that fails once in two hundred runs by bad luck would keep a good version off the site. LOTS=<number> draws others, LOTS=any new ones each time.
const own = Math.random, s = process.env.LOTS || '1'; let z = s === 'any' ? Math.floor(own() * 4294967296) : Number(s) >>> 0;
Math.random = () => { z = (z + 0x6d2b79f5) >>> 0; let t = Math.imul(z ^ (z >>> 15), z | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
