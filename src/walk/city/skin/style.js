// The manner in which one house is built and how it has aged: which bricks stand on end over its windows, what is carved over them, how the rain has treated it. Made from its type, its material and its number, the same on every visit.
// Words 24 to 27 of the house (material.js), read by skin/glsl.js:
// 24 head of the windows (0 none 1 soldiers 2 arch of two rings 4 steel) | 4 picture on the lintels | 8 corners (1 stone 2 brick) | 10 top of the wall (1 teeth 2 saw 3 baskets 4 fields 5 net) | 13 belts (1 first floor 2 every floor 3 under the sills) | 15 panel | 20 band | 24 frieze | 27 foot (1 rows 2 blocks 3 rough)
// 25 streaks, crust under ledges, repairs, peeling | 26 rust, lime, tags, ivy | 27 storey where a later addition begins, its tone (128 = the same), kind of surface
const { floor, min, max } = Math, b8 = (v) => max(0, min(255, Math.round(v)));
/** Numbers 0..1, always the same for one house. */
const dice = (W, o) => { let h = (W[o] ^ Math.imul(W[o + 8] + 77, 0x9e3779b1) ^ Math.imul(W[o + 9] + 5, 0x85ebca6b) ^ (W[o + 6] >>> 24) * 0x01000193) >>> 0; return () => { h = (h + 0x6d2b79f5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const PANEL = { fountain: 1, chevrons: 2, flowers: 3, ziggurat: 4, lozenge: 5, gothic: 6, shield: 7, roundel: 8, iron: 9, rinceau: 10, shell: 11, festoon: 12, sunflower: 13, wreath: 14, strap: 15, field: 16 };
export const BAND = { egg: 1, key: 2, guilloche: 3, rope: 4, paterae: 5, anthemion: 6, swags: 7, flutes: 8 };
export const LINTEL = { grec: 1, swag: 2, fan: 3, leaf: 4, flat: 5, jack: 6, teeth: 7, boss: 8 };
export const FRIEZE = { swag: 1, panels: 2, scrolls: 3, reeds: 4 };
const P = PANEL, B = BAND, L = LINTEL, F = FRIEZE;
/** [chance, value, chance, value, ...]; what is left over is 0. */
const RULES = {
  FED: { lintel: [0.5, L.flat, 0.15, L.boss], mend: 0.6 },
  GRK: { lintel: [0.35, L.flat], frieze: [0.4, F.panels], mend: 0.5, ivy: 0.05 },
  ITL: { lintel: [0.25, L.leaf, 0.2, L.boss, 0.2, L.fan, 0.15, L.flat], frieze: [0.4, F.panels, 0.3, F.swag], foot: [0.3, 1, 0.2, 2], ivy: 0.05, peel: 0.5 },
  NGQ: { lintel: [0.45, L.grec, 0.15, L.boss, 0.15, L.fan, 0.1, L.leaf], frieze: [0.3, F.reeds, 0.3, F.panels, 0.2, F.scrolls], foot: [0.2, 1, 0.1, 2, 0.35, 3], head: [0.5, 2], quoin: [0.12, 1], ivy: 0.05, peel: 0.45 },
  TOL: { lintel: [0.4, L.grec, 0.2, L.boss, 0.15, L.fan, 0.15, L.teeth], frieze: [0.35, F.panels, 0.3, F.scrolls, 0.2, F.swag], band: [0.3, B.paterae, 0.3, B.rope], panel: [0.15, P.sunflower, 0.1, P.shell, 0.1, P.rinceau], head: [0.75, 2], quoin: [0.1, 1], mend: 0.6, tags: 0.35 },
  TNL: { band: [0.3, B.egg, 0.2, B.guilloche, 0.2, B.key], frieze: [0.4, F.scrolls, 0.3, F.swag, 0.2, F.reeds], head: [0.6, 2], quoin: [0.24, 1, 0.2, 2], foot: [0.5, 1], panel: [0.12, P.shield, 0.1, P.wreath], mend: 0.55, tags: 0.3 },
  LFT: { lintel: [0.3, L.teeth, 0.2, L.flat, 0.2, L.leaf], frieze: [0.4, F.reeds, 0.3, F.scrolls, 0.2, F.panels], band: [0.3, B.paterae, 0.3, B.egg, 0.2, B.key], panel: [0.7, P.iron], head: [0.6, 2], tags: 0.3, peel: 0.4 },
  LFB: { head: [0.45, 1, 0.3, 4], crest: [0.2, 1, 0.2, 3, 0.15, 4], belt: [0.15, 1, 0.1, 3], frieze: [0.5, F.panels], band: [0.3, B.key], quoin: [0.15, 2], mend: 0.6, tags: 0.35 },
  LIM: { foot: [0.55, 1, 0.3, 2], band: [0.25, B.key, 0.25, B.guilloche, 0.25, B.egg, 0.15, B.anthemion], frieze: [0.3, F.swag, 0.3, F.scrolls, 0.2, F.panels], panel: [0.2, P.festoon, 0.2, P.rinceau, 0.2, P.shield, 0.1, P.roundel], head: [0.5, 2] },
  SET: { foot: [0.35, 1], band: [0.2, B.flutes, 0.2, B.key, 0.15, B.anthemion, 0.1, B.rope], panel: [0.17, P.chevrons, 0.15, P.fountain, 0.15, P.ziggurat, 0.15, P.flowers, 0.1, P.gothic, 0.1, P.strap, 0.1, P.lozenge], head: [0.4, 4], crest: [0.25, 4] },
  PWA: { head: [0.55, 1, 0.3, 4], quoin: [0.16, 1, 0.24, 2], belt: [0.3, 1, 0.06, 2], crest: [0.12, 5, 0.18, 3, 0.1, 1], band: [0.25, B.egg, 0.2, B.guilloche, 0.15, B.rope], frieze: [0.3, F.panels, 0.25, F.scrolls, 0.15, F.swag], foot: [0.5, 1, 0.1, 2], panel: [0.08, P.shield, 0.06, P.festoon], mend: 0.45, ivy: 0.03 },
  PWT: { head: [0.45, 1, 0.4, 4], quoin: [0.22, 2, 0.08, 1], belt: [0.25, 1], crest: [0.15, 3, 0.15, 4], band: [0.2, B.key, 0.2, B.guilloche, 0.15, B.flutes], foot: [0.55, 1, 0.1, 2], panel: [0.1, P.chevrons, 0.1, P.shield], mend: 0.4 },
  WBA: { head: [0.8, 4], mend: 0.55, lime: 0.3 }, HSP: { head: [0.9, 4], belt: [0.15, 1], mend: 0.65, lime: 0.35 }, NYB: { head: [0.4, 1, 0.4, 4], belt: [0.15, 2] },
  RWB: { lintel: [0.5, L.flat], frieze: [0.5, F.panels, 0.2, F.swag], crest: [0.3, 3, 0.2, 1], foot: [0.2, 3], head: [0.4, 2], mend: 0.45, ivy: 0.03 }, BRH: { head: [0.35, 1, 0.4, 4], belt: [0.12, 1, 0.12, 3], quoin: [0.08, 2], mend: 0.3, ivy: 0.04 }, FRM: { ivy: 0.04 }, INF: { head: [0.3, 1, 0.5, 4], belt: [0.15, 1], lime: 0.4 },
  GAR: { head: [0.4, 1, 0.4, 4], crest: [0.3, 1, 0.15, 3, 0.1, 2], mend: 0.65, tags: 0.55, lime: 0.3 }, TAX: { head: [0.4, 1], crest: [0.3, 3, 0.2, 4, 0.12, 5, 0.12, 1, 0.08, 2], mend: 0.5, tags: 0.4 },
  CIV: { foot: [0.4, 1, 0.45, 2], band: [0.3, B.key, 0.3, B.guilloche, 0.2, B.egg], frieze: [0.4, F.swag, 0.3, F.reeds], panel: [0.3, P.wreath, 0.3, P.shield] }, CHU: { foot: [0.6, 3], head: [0.5, 2], quoin: [0.2, 1], ivy: 0.1 }, SCH: { head: [0.5, 1, 0.3, 2], quoin: [0.35, 1, 0.1, 2], crest: [0.25, 3, 0.15, 5], band: [0.3, B.key], foot: [0.5, 1], panel: [0.4, P.shield], mend: 0.45, ivy: 0.05 },
};
const OLD = /TOL|TNL|LFT|LFB|NGQ|GRK|FED|PWA/;
/** Kind of surface: 1 brownstone 2 pale stone 3 concrete 4 painted brick 5 painted iron 6 glazed brick, 0 anything else. */
export function surface(W, o) { const k = W[o] >>> 24, l = W[o + 1] >>> 24, r = (W[o] & 255) ** 2, g = ((W[o] >>> 8) & 255) ** 2, b = ((W[o] >>> 16) & 255) ** 2, y = (0.3 * r + 0.59 * g + 0.11 * b) / 65025; return k === 2 ? (l === 6 ? 3 : l === 3 && y < 0.24 && r > b * 1.12 ? 1 : y > 0.3 ? 2 : 0) : k === 4 ? 4 : k === 3 ? 5 : k === 1 && y > 0.5 && l === 2 ? 6 : 0; }
/** Fills words 24 to 27 of the house whose words start at o. T: { type } from relief.js; own: what is known of this very house (known.js). */
export function style(W, o, T, own = null) {
  W[o + 24] = W[o + 25] = W[o + 26] = W[o + 27] = 0; if (!T) return; const R = dice(W, o), Q = RULES[T.type] || {}, pick = (l) => { let r = R(); if (l) for (let i = 0; i < l.length; i += 2) if ((r -= l[i]) < 0) return l[i + 1]; return 0; }, kind = surface(W, o), brick = kind === 4 || kind === 6 || W[o] >>> 24 === 1, soot = (W[o + 2] >>> 24) / 255, n = W[o + 10] & 255, H = (W[o + 8] & 65535) / 50;
  // every roll of the dice happens for every house, so that a change in one place leaves the rest as it was
  const S = { lintel: pick(Q.lintel), frieze: pick(Q.frieze), band: pick(Q.band), panel: pick(Q.panel), head: pick(Q.head), quoin: pick(Q.quoin), crest: pick(Q.crest), belt: pick(Q.belt), foot: pick(Q.foot) }, r = Array.from({ length: 14 }, R), glass = W[o] >>> 24 === 7, late = OLD.test(T.type) && n > 3 && r[0] < 0.07 && brick;
  if (kind === 5 || T.iron) { S.lintel = 0; S.panel ||= P.iron; } if (kind === 6) S.head = S.head && 4;
  Object.assign(S, { streak: glass ? 0.1 : (0.35 + 0.65 * r[1]) * (0.55 + soot), crust: glass ? 0 : 0.25 + 0.75 * r[2], mend: brick ? (r[3] < (Q.mend || 0.1) ? 0.45 + 0.55 * r[4] : 0.12) : 0, peel: kind === 1 ? (r[5] < (Q.peel || 0.4) ? 0.35 + 0.65 * r[6] : 0.1) : kind === 4 ? (r[5] < 0.4 ? 0.35 + 0.6 * r[6] : 0.08) : kind === 5 ? (r[5] < 0.45 ? 0.2 + 0.45 * r[6] : 0.05) : 0,
    rust: 0.2 + 0.8 * r[7] * r[7], lime: r[8] < (Q.lime || 0.12) ? 0.4 + 0.6 * r[9] : 0, tags: r[10] < (Q.tags || 0) ? 0.35 + 0.5 * r[11] : 0, ivy: H < 24 && r[12] < (Q.ivy || 0) ? 0.3 + 0.6 * r[13] : 0, add: late ? max(2, n - 1 - (r[4] < 0.3 ? 1 : 0)) : 0, tone: r[6] < 0.5 ? 1.16 : 0.82, kind }, own || {});
  if (own?.clean) { S.streak *= 0.4; S.crust *= 0.5; S.mend = S.peel = S.lime = S.tags = 0; }
  W[o + 24] = (S.head | (S.lintel << 4) | (S.quoin << 8) | (S.crest << 10) | (S.belt << 13) | (S.panel << 15) | (S.band << 20) | (S.frieze << 24) | (S.foot << 27)) >>> 0;
  W[o + 25] = (b8(S.streak * 255) | (b8(S.crust * 255) << 8) | (b8(S.mend * 255) << 16) | (b8(S.peel * 255) << 24)) >>> 0; W[o + 26] = (b8(S.rust * 255) | (b8(S.lime * 255) << 8) | (b8(S.tags * 255) << 16) | (b8(S.ivy * 255) << 24)) >>> 0;
  W[o + 27] = (min(255, floor(S.add)) | (b8(S.tone * 128) << 8) | (S.kind << 16)) >>> 0;
}
