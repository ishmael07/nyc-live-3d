// Houses that every New Yorker knows and that the rules alone get wrong: the records say how high and how old they are, not that the Lever House is green or that Black Rock is black.
// Building number (BIN of the city) -> what is different: type, wall, trim, corn (numbers of the 48 tones), floors, bays; c, tc, cc, sash = colours of wall, trim, cornice, frames; bars: the uprights of a glass front are of the wall's stone; dusk: dark panels between the floors; deep: metres that the panes lie behind the wall; style: see style.js.
// The shape as well, where the survey from the air is not enough: H: height in metres to which the whole house is stretched; steps: levels from below, each [top in metres, [share of the front's length, of the depth, shift along, shift into the depth], ...] of the outline; cut: metres above which the survey's steps go, for what stands there in `top`; top: crowns, front: great fronts (tops.js); two, split: the tone of the wall up to so many metres; roof: number of its cover.
// Heights, storeys and materials were read in the article on the house in Wikipedia; how wide a step, a column or a doorway is was judged by eye. What only looked likely was left out.
// The other famous ones (Empire State, Chrysler, Woolworth ...) have models of their own in src/walk/icons.
import { DIM, TYPES } from '../grammar.js';
/** Fronts that only one or two houses have. [type it is made from, metres from upright to upright, height of the panel between the floors, width of an upright, how far it stands out, more] */
export const MADE = {
  PMOgrid: ['PMO', 4.72, 1.67, 1.67, 0.02, { t: 4.72 }], // a cage of white concrete with one square pane in each field
  PMOpei: ['PMO', 2.35, 0.75, 0.45, 0.02, { t: 2.75, g: 3.6 }], // bare concrete, panes deep behind it
  PMOgrace: ['PMO', 1.55, 1.05, 0.5, 0.26], // travertine uprights and belts, dark panes
  PMOatt: ['PMO', 1.62, 1.5, 0.78, 0.3], // rose granite, narrow panes between strong piers
  PMOholes: ['PMO', 2.4, 1.5, 0.95, 0.03], // metal panels with one window each
  PMObands: ['PMO', 1.5, 1.9, 0.04, 0.02], // smooth bands of metal and glass around the house
  PMOloft: ['PMO', 1.55, 1.7, 0.09, 0.03, { t: 3.9 }], // ribbons of steel windows, brick between them
  PMOblind: ['PMO', 6, 2.55, 1.6, 0.9, { t: 2.2, g: 5 }], // no window at all, only shafts
  PMOslab: ['PMO', 3, 2.55, 0.03, 0.01, { t: 2.4, g: 4 }], // no window, plain slabs of granite
  INTrock: ['INT', 3.05, 1.3, 1.5, 0.55], // piers of dark granite as wide as the panes between them
  INTpiers: ['INT', 1.75, 1.3, 0.74, 0.42], // stripes of limestone from the street to the sky
  INTmarble: ['INT', 2.95, 1.4, 1.05, 0.5], // white marble piers with bays of dark glass
  INTslits: ['INT', 2.9, 1.5, 1.75, 0.3], // a windowless tower that got slits
  INTterra: ['INT', 1.5, 0.85, 0.55, 0.4, { t: 4.2 }], // slender piers of glazed terracotta with bronze between them
  PMOrods: ['PMO', 1.5, 2.5, 0.05, 0.05, { t: 4.2 }], // a screen of pale rods before the glass, open at the height of the eyes
  PMOmesh: ['PMO', 1.2, 2.55, 0.03, 0.01, { t: 2.6, g: 5 }], // blank boxes behind a mesh of aluminium (its name says blind to the test: no window)
};
const KIND = { INT: 1, PMO: 2, GLS: 3 };
for (const [name, [base, l, span, mull, out, more]] of Object.entries(MADE)) if (!DIM[name]) { Object.defineProperty(DIM, name, { value: { ...DIM[base], curtain: { l, span, mull, out }, ...more } }); TYPES.push(name); } // not listed: DIM stays the table of what is usual in the city
/** Glass towers are not all alike: strips of glass between dark panels until the eighties, panes above a low sill until about 2008, then glass from floor to floor. [first year, metres from upright to upright, height of the panel between the floors] */
export const GRIDS = [[0, 1.525, 1.3], [1986, 1.4, 0.8], [2009, 1.7, 0.36]].map(([from, l, span]) => ({ from, curtain: { ...DIM.GLS.curtain, l, span } })), SHAPE = new Map();
/** The measures A of a house of plain glass with the grid of its years. One and the same copy for equal houses. */
export function gridOf(b, A) { if (TYPES[b.type] !== 'GLS' || !b.year || !A.curtain) return A; const g = GRIDS.findLast((q) => b.year >= q.from); let m = SHAPE.get(A); if (!m) SHAPE.set(A, (m = new Map())); let c = m.get(g); if (!c) m.set(g, (c = { ...A, curtain: g.curtain })); return c; }
/** Number of the glass front that a type is made from: 1 bars and panels, 2 bands of wall, 3 all glass, 0 none of them. */
export const frontOf = (type) => KIND[MADE[type]?.[0]] || KIND[type] || 0;
const stone = { bars: true, dusk: true };
export const KNOWN = {
  // Midtown
  1034196: { type: 'PMOgrace', wall: 31, trim: 31, bars: true, c: ['#cfc8bb', '#c2baac', '#d8d2c6'] }, // Grace Building
  1035732: { type: 'INT', wall: 43, trim: 26, c: ['#3f6d68', '#3a645f', '#46766f'] }, // Lever House
  1035071: { type: 'GLS', wall: 44, trim: 31, c: ['#1d1c1b', '#191817', '#22201f'] }, // Solow Building
  1036082: { type: 'INTmarble', wall: 31, trim: 31, ...stone, c: ['#d3cfc7', '#c9c4bb', '#dbd8d1'] }, // General Motors Building
  1035787: { type: 'PMOgrid', wall: 16, trim: 26, bars: true, deep: 0.6, c: ['#cbc8c0', '#c4c0b8', '#d2cfc8'] }, 1088817: { type: 'PMOgrid', wall: 16, trim: 26, bars: true, deep: 0.6, c: ['#cbc8c0', '#c4c0b8', '#d2cfc8'] }, // 432 Park Avenue
  1081406: { type: 'INTrock', wall: 40, trim: 40, ...stone, c: ['#333335', '#2e2e30', '#39393b'] }, // Black Rock, 51 W 52
  1035769: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#b0988b', '#a68d80', '#b9a397'] }, // 550 Madison
  1022678: { type: 'INTpiers', wall: 13, trim: 13, ...stone }, 1022706: { type: 'INTpiers', wall: 13, trim: 13, ...stone }, 1022693: { type: 'INTpiers', wall: 15, trim: 15, ...stone, c: ['#8f6e61', '#866558', '#99786a'] }, // 1211, 1251 and 1221 Sixth
  1022709: { type: 'INT', wall: 41, trim: 13 }, // Time & Life Building
  1036460: { type: 'INTpiers', wall: 13, trim: 13, ...stone, c: ['#bdb3a2', '#b3a896', '#c6bdad'] }, // 345 Park
  1036084: { type: 'INT', wall: 43, trim: 26, c: ['#56706b', '#4e6762', '#5e7a74'] }, // 500 Park
  1036061: { wall: 13, trim: 40 }, // Fuller Building
  1036079: { wall: 4, trim: 40, style: { panel: 2 } }, // 745 Fifth
  1084771: { type: 'SET', wall: 13, trim: 13, c: ['#b5ab98', '#aaa08d', '#bfb6a4'] }, // Waldorf Astoria
  1038549: { type: 'PMObands', wall: 15, trim: 26, c: ['#7d4a42', '#74433b', '#87534a'] }, // the Lipstick
  1036474: { type: 'PMObands', wall: 26, trim: 26, cut: 230, top: [['slant', { h: 49, low: 209 }]], c: ['#b4b8ba', '#abb0b2', '#bcc0c2'] }, // Citigroup Center
  1024926: { type: 'PMOloft', wall: 14, trim: 14, c: ['#3e7670', '#386c67', '#46827b'], raw: true }, // the old McGraw-Hill Building, 330 W 42
  1023449: { wall: 7, trim: 14, c: ['#925c3c', '#875336', '#9c6645'] }, 1084455: { type: 'PWT', wall: 7, trim: 14, c: ['#9c6a47', '#90603f', '#a87552'] }, // Carnegie Hall and its tower
  1085969: { type: 'GLS', wall: 44, trim: 26, c: ['#17191d', '#14161a', '#1b1e22'] }, // Metropolitan Tower
  1076177: { type: 'PMOatt', wall: 13, trim: 13, bars: true, corn: 22, cut: 233, top: [['dome', { h: 9, drum: 3, n: 8 }]] }, // CitySpire
  1076203: { wall: 6, trim: 13, corn: 22, cut: 190, top: [['pyramid', { h: 38, to: 0.1, lamp: 5 }]] }, // Worldwide Plaza
  1023728: { type: 'INTterra', wall: 14, trim: 14, ...stone, c: ['#d6cbb6', '#cdc1ab', '#ded4c1'] }, // 111 W 57
  1088565: { wall: 42 }, // One57
  1090184: { type: 'PWT', wall: 13, trim: 13, clean: true }, 1087839: { type: 'PWT', wall: 13, trim: 13, clean: true }, 1087510: { type: 'PWT', wall: 13, trim: 13, clean: true }, // 220 Central Park South, 15 Central Park West: the house and the tower
  1023759: { wall: 9, trim: 13, corn: 22 }, // Hampshire House
  1040809: { wall: 4, trim: 13, corn: 22, cut: 146, top: [['mansard', { h: 13, in: 4, dorm: 6 }]] }, // Pierre
  1035389: { wall: 7, trim: 14, style: { panel: 8, band: 2 } }, // Fred F. French Building
  1016880: { wall: 13, trim: 13, cc: '#a8842f', H: 160.6, cut: 160, top: [['pyramid', { h: 26.8, s: 0.96, n: 8 }]] }, 1016741: { wall: 31, trim: 31, cut: 178, top: [['pyramid', { h: 20, to: 0.3, lamp: 7, slot: 'trim' }]], c: ['#cdc8be', '#c3bdb2', '#d5d1c8'] }, // New York Life, the tower of Metropolitan Life
  1080745: { wall: 2, trim: 40, c: ['#2f2a27', '#292522', '#36302c'], cc: '#9c7a35', two: 40, split: 14, style: { kind: 0 }, steps: [[16, [1, 1]], [48, [0.94, 0.8]], [67, [0.84, 0.72]], [86, [0.7, 0.62]], [90, [0.56, 0.5]]], top: [['stepped', { h: 13, s: 0.9, to: 0.3, n: 4, slot: 'corn' }], ['pyramid', { h: 1.5, s: 0.95, to: 0.5, pins: 8, pinSlot: 'corn' }]] }, // American Radiator Building, black and gold
  1013561: { wall: 6, trim: 13 }, 1014387: { c: ['#4b5054', '#454a4e', '#52575b'] }, // Hotel New Yorker, One Penn Plaza
  1036153: { type: 'PMOholes', wall: 26, trim: 26, bars: true, c: ['#a9adae', '#a1a5a6', '#b1b5b6'] }, // Socony-Mobil Building
  1038659: { type: 'INT', wall: 25, trim: 25, c: ['#5b4336', '#523c30', '#644b3d'] }, // Ford Foundation
  1083875: { type: 'INT', wall: 43, trim: 26, c: ['#4b6b62', '#45635b', '#52746a'] }, // Secretariat of the United Nations
  1038909: { type: 'GLS', wall: 44, trim: 25, c: ['#2a241d', '#251f19', '#302a22'] }, // Trump World Tower
  1040076: { type: 'SET', wall: 7, trim: 14, style: { panel: 6 } }, // Beekman Tower
  1091010: { type: 'GLS', wall: 44, trim: 25 }, // 270 Park
  1023391: { wall: 5, trim: 14 }, // New York City Center
  1041666: { type: 'PMOslab', wall: 40, trim: 40, floors: 15, c: ['#5a544f', '#524c48', '#625c57'] }, // 945 Madison, the old Whitney
  1031607: { wall: 6, trim: 13, cut: 111, top: [['pyramid', { each: 2, h: 8, slot: 'trim', n: 8 }]] }, 1079387: { type: 'PWA', wall: 13, trim: 13 }, // Eldorado, Apthorp
  1033197: { type: 'PWA', wall: 6, trim: 13 }, // Belnord
  // Chelsea, the Village, SoHo
  1012268: { type: 'PMOloft', wall: 7, trim: 16, c: ['#8d5f4a', '#825542', '#986955'] }, // Starrett-Lehigh Building
  1014130: { wall: 1, trim: 13, corn: 23 }, // Hotel Chelsea
  1012280: { type: 'GLS', wall: 41, c: ['#aab8bd', '#a1b0b5', '#b3c0c5'] }, // IAC Building
  1087825: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.6, c: ['#a99e8e', '#9f9484', '#b2a898'] }, 1083120: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.45 }, 1083119: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.45 }, // University Village, Kips Bay Towers
  1089443: { type: 'GLS', wall: 44, c: ['#171b20', '#14181c', '#1b2025'] }, 1008626: { type: 'PMOloft', wall: 1, trim: 15, c: ['#8a4436', '#7f3d30', '#954d3e'] }, // 51 Astor Place, Bobst Library
  1007576: { wall: 1, trim: 24, corn: 24 }, 1008454: { wall: 14, trim: 14, style: { panel: 10, band: 6 } }, 1007297: { wall: 18, trim: 18, corn: 18 }, 1008240: { wall: 4, trim: 14 }, // Little Singer, Bayard-Condict, 72 Greene, Cable Building
  // Downtown
  1000815: { wall: 13, trim: 13, style: { frame: 0 } }, 1000830: { wall: 13, trim: 13 }, 1001007: { wall: 4, trim: 13, cut: 252, top: [['lantern', { s: 0.8, h: 8, cap: 4, roof: 'metal', tip: 27, r: 0.7 }]] }, 1001228: { wall: 6, trim: 13, style: { panel: 10 } }, // One Wall, 20 Exchange Place, 70 Pine, Barclay-Vesey
  1078988: { type: 'LIM', wall: 13, trim: 13 }, 1001004: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#9ba19a', '#929891', '#a4aaa3'] }, // 23 Wall and 15 Broad, 60 Wall
  1001068: { type: 'PMObands', wall: 26, trim: 25, c: ['#242220', '#201e1c', '#292725'] }, 1001027: { type: 'INT', wall: 44, trim: 25, c: ['#1b1b1d', '#18181a', '#1f1f21'] }, // One Liberty Plaza, 140 Broadway
  1001029: { wall: 13, trim: 13 }, 1001030: { wall: 13, trim: 13 }, 1079146: { type: 'CIV', floors: 4, wall: 31, trim: 31 }, // Trinity and United States Realty Buildings, Tweed Courthouse
  1001572: { wall: 1, trim: 14, c: ['#905644', '#854e3d', '#9b604d'], style: { panel: 8 } }, 1001389: { type: 'INTslits', wall: 13, trim: 13, ...stone, c: ['#b9ad99', '#afa38f', '#c2b7a4'] }, // 60 Hudson, 375 Pearl
  1085517: { type: 'PMOblind', wall: 15, trim: 15, floors: 78, bars: true, c: ['#a08a7c', '#968072', '#aa9587'] }, 1087485: { type: 'PMOholes', wall: 26, trim: 26, bars: true, c: ['#a7abad', '#9ea3a5', '#b0b4b6'] }, // 33 Thomas, 8 Spruce
  1000005: { type: 'PMOholes', wall: 26, trim: 25, bars: true, c: ['#8f8a83', '#87827b', '#97928b'] }, 1089428: { type: 'PWT', wall: 13, trim: 13, clean: true }, // One New York Plaza, 30 Park Place
  1000059: { type: 'PMOatt', wall: 15, trim: 15, bars: true, cut: 196, top: [['pyramid', { h: 29, s: 0.94, slot: 'metal' }]], c: ['#a4968a', '#9b8d81', '#ad9f93'] }, 1000058: { type: 'PMOatt', wall: 15, trim: 15, bars: true, cut: 174, top: [['dome', { h: 21, drum: 1.6, s: 0.86, slot: 'metal' }]], c: ['#a4968a', '#9b8d81', '#ad9f93'] }, 1000057: { type: 'PMOatt', wall: 15, trim: 15, bars: true, cut: 154, top: [['pyramid', { h: 22, s: 0.94, to: 0.45, slot: 'metal' }]], c: ['#a4968a', '#9b8d81', '#ad9f93'] }, 1000060: { type: 'PMOatt', wall: 15, trim: 15, bars: true, cut: 132, top: [['stepped', { h: 20, n: 5, s: 0.95, to: 0.35, slot: 'metal' }]], c: ['#a4968a', '#9b8d81', '#ad9f93'] }, // World Financial Center: a pyramid, a dome, a pyramid without its tip, a ziggurat
  // Brooklyn
  3059183: { type: 'SET', wall: 6, trim: 13, style: { crest: 4, band: 2 }, cut: 140, top: [['dome', { h: 9, drum: 4, s: 0.85, lamp: 3 }]] }, 3000370: { type: 'INTpiers', wall: 25, trim: 25, ...stone, c: ['#3b352f', '#352f2a', '#423b35'] }, // Williamsburgh Savings Bank, Brooklyn Tower
  // Churches, museums, theatres
  1081022: { type: 'INTpiers', wall: 31, trim: 31, ...stone, c: ['#cdc8c0', '#c5c0b7', '#d5d1ca'], front: [['arcade', { face: 119, n: 5, h: 29, out: 1.6, pier: 0.05 }]] }, // Metropolitan Opera: five arches 29 m high, fins on the other sides
  1028831: { type: 'INT', wall: 41, trim: 31, corn: 31, floors: 5, front: [['colonnade', { face: 29, w: 57, n: 8, pair: true, r: 0.62, y0: 4.5, y1: 18.5, out: 3.2, beam: 3.2 }]] }, 1035792: { wall: 13, trim: 15 }, // Koch Theater (its paired columns as the photograph shows them), Tiffany
  1083846: { wall: 15, trim: 15, front: [['colonnade', { face: 119, w: 30, n: 4, y0: 3, y1: 17, beam: 5, steps: true, rise: 3 }]] }, 1015219: { wall: 13, trim: 13 }, 1081145: { wall: 13, trim: 15 }, 1041904: { trim: 40 }, 1089239: { type: 'PMOslab', wall: 26, trim: 26, c: ['#c3c8ca', '#bcc1c3', '#cacfd1'] }, // Natural History, Macy's, Saks, Bloomingdale's, Whitney
  1082706: { wall: 15, trim: 13, front: [['cathedral', { face: 299, rose: 6.1, y: 25, doors: 5, dw: 4, dh: 10, gap: 9 }]] }, 1081792: { wall: 13, trim: 13, front: [['cathedral', { face: 299, rose: 3.4, y: 17, dw: 4.4, dh: 8 }]] }, // St. John the Divine, Riverside Church
  1036450: { wall: 7, trim: 13, front: [['cathedral', { face: 299, rose: 3.2, y: 15, doors: 3, dw: 3.4, dh: 7, gap: 7, round: true }]], cut: 24, top: [['dome', { s: 0.3, drum: 4, h: 8, n: 8 }]] }, 1034531: { wall: 13, trim: 13, front: [['cathedral', { face: 119, nth: 1, rose: 3.8, y: 18, dw: 4.6, dh: 10 }]] }, // St. Bartholomew, St. Thomas
  1036488: { wall: 11, trim: 13, corn: 22, front: [['cathedral', { face: 119, rose: 2.6, y: 12.5, doors: 3, dw: 2.2, dh: 5, gap: 4.4, round: true }], ['towers', { face: 119, r: 2.7, h: 27, cap: 8 }]] }, 1001231: { wall: 10, trim: 11, front: [['colonnade', { face: 119, w: 15, n: 4, y0: 0.6, y1: 9.5, out: 2.4, gable: 3.4 }]], top: [['pyramid', { high: true, wide: 3, base: 8, h: 18, n: 8 }]] }, 1008997: { wall: 31, trim: 31, front: [['cathedral', { face: 299, rose: 2.4, y: 12, dw: 2.6, dh: 6 }]], top: [['pyramid', { high: true, wide: 3.6, base: 20, h: 33, n: 8, slot: 'trim' }]] }, // Central Synagogue, St. Paul's, Grace
  3029667: { wall: 13, trim: 13, steps: [[29, [1, 1]], [37, [0.36, 0.3, 0, -0.2]]], front: [['colonnade', { face: 0, w: 30, n: 6, y0: 8, y1: 21, gable: 5, out: 2 }]], top: [['dome', { h: 6, s: 0.95, drum: 3 }]] }, 3029665: { type: 'PMOslab', wall: 13, trim: 25, floors: 5 }, 1005709: { type: 'PMOmesh', wall: 26, trim: 26, c: ['#b3b6b6', '#abaeae', '#bbbebe'] }, // Brooklyn Museum, Brooklyn's library, New Museum
  1081128: { trim: 23, wall: 31 }, 1090954: { type: 'PMOslab', wall: 31, trim: 31, c: ['#c4b7a2', '#b9ab95', '#cec2af'], clean: true }, 1084472: { type: 'CIV', wall: 13, trim: 13, cut: 31, front: [['colonnade', { face: 209, w: 34, n: 10, y0: 3, y1: 15, out: 3, beam: 4, steps: true, rise: 3 }]], top: [['dome', { h: 9, drum: 2.5, s: 0.9, slot: 'trim' }]] }, // MoMA, Perelman Center, Low Library
  // Courts, stations, city halls
  1001020: { wall: 31, trim: 31, front: [['colonnade', { face: 200, n: 8, y0: 3, y1: 12.5, out: 3, gable: 4, steps: true, rise: 3 }]] }, 1085748: { front: [['colonnade', { face: 299, w: 43, n: 10, y0: 5, y1: 19, out: 3, gable: 7, steps: true, rise: 5 }]] }, 1001670: { wall: 15, trim: 15, cut: 41, top: [['mansard', { h: 9, in: 3.4, dorm: 6 }]] }, // Federal Hall, County Courthouse, Surrogate's Courthouse
  1001677: { wall: 15, trim: 15, cc: '#a8842f', cut: 141, front: [['colonnade', { face: 324, w: 46, n: 10, y0: 3.5, y1: 20, out: 2.6, beam: 4, steps: true, rise: 3.5 }]], top: [['pyramid', { h: 30, to: 0.13, lamp: 4 }]] }, 1001394: { type: 'CIV', wall: 15, trim: 14, floors: 40, cut: 129, front: [['colonnade', { face: 299, y0: 1, y1: 15, r: 0.85, beam: 3 }]], top: [['lantern', { s: 0.62, base: 5, h: 22, n: 12, cap: 10, roof: 'trim', tip: 9, r: 0.8 }]] }, // Marshall Courthouse, Municipal Building
  1000042: { wall: 15, trim: 13, roof: 5, cut: 33, front: [['colonnade', { faces: [20, 110, 200, 290], y0: 6, y1: 21, r: 0.8, out: 1.1, beam: 2.5 }]], top: [['mansard', { h: 7, in: 5, dorm: 9, slot: 'roof' }]] }, 1084820: { wall: 15, trim: 15, front: [['colonnade', { face: 119, w: 120, n: 20, y0: 4.5, y1: 18, out: 3, beam: 3.5, steps: true, rise: 4.5 }]] }, // Custom House, Farley Building
  3000256: { wall: 31, trim: 31, corn: 22, steps: [[19, [1, 1]]], top: [['lantern', { s: 0.2, base: 4, h: 9, cap: 5, tip: 4 }]] }, 1082668: { wall: 1, trim: 13, steps: [[18, [1, 1]], [44, [0.2, 0.2, 0.3, 0]]], top: [['pyramid', { h: 10 }]] }, 1083268: { type: 'PMOslab', wall: 26, trim: 23, c: ['#8f9190', '#878988', '#979998'], front: [['braces', { all: true, min: 40, l: 9, h: 19, t: 0.8, out: 0.7 }]] }, 1067973: { type: 'GLS', wall: 41, trim: 26 }, // Borough Hall, Jefferson Market, Port Authority, Javits
  // Dwellings and hotels
  1030544: { type: 'PWA', wall: 8, trim: 13, corn: 20, cut: 51, top: [['mansard', { h: 11, in: 3.4, dorm: 5 }]] }, 1028714: { wall: 4, trim: 13, two: 13, split: 11, steps: [[64, [1, 1]], [106, [0.27, 0.33, -0.33, -0.27], [0.27, 0.33, 0.33, -0.27]]], top: [['twins', { each: 2, s: 0.7, h: 10, cap: 5 }]] }, 1031141: { wall: 4, trim: 13, two: 13, split: 11 }, // Ansonia, San Remo, Beresford
  1028618: { wall: 5, trim: 13, two: 16, split: 11 }, 1076225: { wall: 6, trim: 13, two: 13, split: 7 }, 1029873: { wall: 1, trim: 13, corn: 22, two: 13, split: 11, cut: 40, top: [['mansard', { h: 9, in: 3, dorm: 5 }]] }, 1036903: { type: 'SET', wall: 6, trim: 13, corn: 22, cut: 142, top: [['pyramid', { h: 14, to: 0.2, lamp: 5, pins: 6 }]] }, // Majestic, Century, Dorilton, Ritz Tower
  1041797: { wall: 4, trim: 13, two: 13, split: 12, steps: [[50, [1, 1]], [130, [0.5, 0.56, 0, 0]]] }, 1035762: { type: 'LIM', wall: 13, trim: 13, corn: 22, cut: 79, top: [['mansard', { h: 8, in: 2.6, dorm: 5 }]] }, 1034801: { wall: 13, trim: 13 }, 1043902: { type: 'PWT', wall: 7, trim: 13 }, 1083710: { type: 'WBA', wall: 3, trim: 3 }, 1038660: { wall: 3, trim: 14 }, 1043871: { trim: 15 }, // Carlyle, St. Regis, Peninsula, Trump Palace, Waterside, Tudor City, Manhattan House
  1089709: { type: 'GLS', wall: 26, trim: 26, floors: 34, steps: [[12, [1, 1]]], top: [['slant', { h: 130, up: 45, over: 'metal' }]] }, 1089237: { type: 'GLS', wall: 44, trim: 22, c: ['#7a4a33', '#70432e', '#855239'] }, 1083247: { wall: 1, trim: 13, cut: 89, top: [['pyramid', { each: 4, h: 11, slot: 'metal' }]] }, 1015191: { type: 'TAX', wall: 13, trim: 13, floors: 1, steps: [[5, [1, 1]]] }, // Via 57 West, the Copper, Zeckendorf Towers; Hotel Pennsylvania: the city's permit M00553790 leaves one floor of it
  // Towers of stone and brick
  1036459: { wall: 7, trim: 14, two: 15, split: 6, cut: 182, top: [['lantern', { s: 0.98, h: 11, cap: 2, n: 12, roof: 'trim' }]] }, 1036185: { wall: 4, trim: 13, cc: '#8f7d45', cut: 131, top: [['pyramid', { h: 26, to: 0.28, n: 8, lamp: 8 }]] }, 1036152: { two: 13, split: 16 }, 1000811: { type: 'SET', wall: 13, trim: 13, floors: 31, cut: 125, top: [['stepped', { h: 24, n: 9, to: 0.2, tip: 6 }]] }, // General Electric, Helmsley, Chanin, 26 Broadway
  1001026: { wall: 8, trim: 15, two: 15, split: 18 }, 1001249: { wall: 8, trim: 13, corn: 22, two: 13, split: 21, cut: 110, top: [['dome', { each: 2, s: 0.95, drum: 2, h: 6, n: 8, lamp: 2.5 }]] }, 1001018: { wall: 4, trim: 13, two: 13, split: 26, corn: 22, cut: 230, top: [['pyramid', { h: 36, to: 0.08, tip: 17, r: 0.9 }]] }, // Equitable, Park Row, 40 Wall Street
  1035053: { type: 'SET', wall: 4, trim: 13, two: 13, split: 38, cc: '#94803f', cut: 103, top: [['pyramid', { h: 18, to: 0.2, n: 8, lamp: 4 }]] }, 1084936: { type: 'SET', wall: 13, trim: 13, corn: 25, cut: 103, front: [['colonnade', { face: 209, y0: 1, y1: 14, r: 0.7 }]], top: [['lantern', { s: 0.8, h: 21, cap: 12, n: 12, tip: 10, round: false }]] }, 1088910: { type: 'SET', wall: 13, trim: 13 }, // Crown Building, Consolidated Edison, Metropolitan Life North
  1001025: { type: 'SET', wall: 15, trim: 15, cut: 135, top: [['stepped', { h: 27, n: 7, to: 0.2 }]] }, 1001064: { wall: 14, trim: 15, corn: 22, steps: [[86, [1, 1]]], top: [['mansard', { h: 13, in: 4.2, dorm: 5 }]] }, 1022577: { type: 'SET', wall: 4, trim: 13, steps: [[40, [1, 1]], [97, [0.48, 0.45, -0.26, -0.277]], [132, [0.4, 0.37, -0.26, -0.277]]] }, 1013043: { wall: 4, trim: 13, two: 13, split: 9 }, 1024838: { wall: 3, trim: 14 }, 3335796: { type: 'LFT', wall: 2, trim: 2, top: [['mansard', { h: 11, in: 9, slot: 'metal' }]] }, 1077363: { type: 'PMOgrid', wall: 13, trim: 31, bars: true, deep: 0.3 }, // 14 Wall, 90 West, Bush Tower, 111 Eighth, Ed Sullivan, Domino, 712 Fifth
  // Towers of glass and concrete
  1001021: { type: 'INT', wall: 41, trim: 26, bars: true, c: ['#aeb1b1', '#a6a9a9', '#b6b9b9'] }, 1083346: { type: 'INTpiers', wall: 16, trim: 16, ...stone }, 1087239: { wall: 41 }, 1088797: { wall: 41, trim: 26, front: [['braces', { faces: [119, 299], kind: 'K', l: 26, h: 34, t: 1.1 }]] }, 1001957: { trim: 16, steps: [[44, [1, 1]], [150, [0.96, 0.9]], [182, [0.9, 0.8, 0.02, 0.03]], [194, [1.02, 0.7, 0, -0.06]], [204, [0.8, 0.86, -0.08, 0]], [213, [0.98, 0.66, 0.05, 0.1]], [222, [0.74, 0.84, 0.12, -0.05]], [232, [0.94, 0.62, -0.04, 0.08]], [241, [0.7, 0.78, -0.1, 0]], [250, [0.6, 0.6, 0.06, 0.05]]] }, // 28 Liberty, 55 Water, 200 West, 3 World Trade Center, 56 Leonard
  1089323: { wall: 41, H: 268 }, 1089694: { trim: 16, steps: [[55, [1, 1]], [118, [0.9, 0.8]], [201, [0.74, 0.62]]], top: [['fins', { h: 61, n: 3 }]] }, 1090274: { type: 'INTmarble', wall: 31, trim: 31, ...stone, c: ['#cfcdc6', '#c7c5be', '#d6d4ce'], steps: [[100, [1, 1]], [205, [0.88, 0.88]], [308, [0.76, 0.76]]] }, 1090122: { steps: [[40, [1, 1]], [92, [0.95, 0.93]], [140, [0.9, 0.86]], [188, [0.84, 0.79]], [234, [0.78, 0.72]], [278, [0.72, 0.65]], [314, [0.66, 0.58]]] }, 1089972: { wall: 41, H: 304 }, // 10 Hudson Yards, 425 Park, 50 Hudson Yards, the Spiral, One Manhattan West
  1090777: { trim: 23, steps: [[70, [1, 1]], [140, [1, 0.86]], [205, [0.97, 0.7]], [262, [0.85, 0.52]], [320, [0.42, 0.24]]], front: [['braces', { all: true, l: 13, h: 24, t: 0.9 }]] }, 4307108: { type: 'GLS', wall: 43, trim: 43 }, 1035481: { trim: 23 }, 1035794: { wall: 44, c: ['#40321f', '#3a2d1b', '#473823'] }, 1027191: { type: 'GLS', wall: 44, trim: 25 }, // 53 W 53, One Court Square, Olympic Tower, Trump Tower, Trump International
  1087186: { type: 'PMOrods', wall: 41, trim: 26, c: ['#a3a7a8', '#9b9fa0', '#abafb0'], cut: 227, top: [['screen', { h: 26, s: 0.93, gap: 0.05 }], ['spire', { h: 92, r: 1.1 }]] }, 1086069: { wall: 42, front: [['braces', { all: true, l: 28, h: 62, t: 0.9, y0: 25 }]] }, 1085682: { wall: 43, trim: 15, cut: 224, top: [['screen', { h: 22, up: 4, gap: 0.12 }], ['spire', { h: 117, r: 1.4 }]] }, // New York Times, Times Square Tower, 4 Times Square
  1024714: { type: 'INT', wall: 44, trim: 13, cut: 214, top: [['pyramid', { corners: 0.08, h: 13, base: 1, slot: 'trim' }]] }, 1024727: { type: 'INTpiers', wall: 16, trim: 16, ...stone }, 1023157: { type: 'PMOatt', wall: 13, trim: 15, bars: true }, 1076193: { wall: 43 }, 1023163: { wall: 42 }, 1012203: { wall: 41, trim: 16 }, 1087746: { trim: 23 }, 4005166: { wall: 42, H: 237 }, 1087119: { wall: 43, H: 192 }, // One Astor Plaza, Marriott Marquis, Axa, 1585 Broadway, Hilton, the Standard, 100 Eleventh, Skyline Tower, 1095 Sixth
};
const spin = (x, y, c, s) => [x * c + y * s, y * c - x * s];
/** Levels made from the outline: each is the outline drawn in to a share of its size, or pieces of that kind. */
function built(b, steps) {
  const r = b.rings[0], n = r.length / 2, i = Math.max(0, b.front) % n, j = (i + 1) % n, ang = Math.atan2(r[j * 2 + 1] - r[i * 2 + 1], r[j * 2] - r[i * 2]), c = Math.cos(ang), s = Math.sin(ang), P = Array.from({ length: n }, (_, k) => spin(r[k * 2] - r[0], r[k * 2 + 1] - r[1], c, s)), lo = [0, 1].map((k) => Math.min(...P.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...P.map((p) => p[k])));
  const tiers = steps.slice(1).map(([z, ...parts], k) => ({ dz: z - steps[k][0], parapet: 0.9, polys: parts.map(([u, v, dx = 0, dy = 0]) => { const m = [0, 1].map((q) => (lo[q] + hi[q]) / 2), d = [dx * (hi[0] - lo[0]), dy * (hi[1] - lo[1])], whole = u === 1 && v === 1; return [{ pts: Float64Array.from(parts.length > 1 || u < 0.5 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [m[0] + d[0] + (x * u * (hi[0] - lo[0])) / 2, m[1] + d[1] + (y * v * (hi[1] - lo[1])) / 2]) : P.flatMap((p) => [m[0] + (p[0] - m[0]) * u + d[0], m[1] + (p[1] - m[1]) * v + d[1]])), on: Array.from({ length: parts.length > 1 || u < 0.5 ? 4 : n }, (_, q) => (whole ? q : -1)) }]; }) }));
  b.H = steps[0][0]; b.solid = { ang, parapet: 0.9, tiers, wings: [], objects: [] };
}
/** Puts right what the record of a well-known house says. */
export function amend(b) {
  const k = KNOWN[b.bin]; if (!k) return b; if (k.type) b.type = TYPES.indexOf(k.type); for (const f of ['wall', 'trim', 'corn', 'floors', 'bays', 'two', 'split', 'roof']) if (k[f] !== undefined) b[f] = k[f]; if (k.wall !== undefined && k.two === undefined && b.two && b.two === b.wall) b.two = b.split = 0;
  const S = b.solid; if (k.top || k.front) b.crown = { top: k.top, front: k.front }; if (k.steps) built(b, k.steps); else if (k.H) { const f = k.H / (b.H + (S ? S.tiers.reduce((a, t) => a + t.dz, 0) : 0)); b.H *= f; if (S) { b.solid = { ...S, tiers: S.tiers.map((t) => ({ ...t, dz: t.dz * f })), objects: S.objects.map((o) => ({ ...o, z0: o.z0 * f, top: o.top * f })) }; } }
  if (k.cut && b.solid) { const { tiers, wings, objects } = b.solid, keep = []; let z = b.H; for (const t of tiers) { if (z >= k.cut - 0.6) break; const dz = Math.min(t.dz, k.cut - z); keep.push({ ...t, dz }); z += dz; } b.H = Math.min(b.H, k.cut); b.solid = { ...b.solid, tiers: keep, wings: wings.filter((w) => w.eave < k.cut - 3), objects: objects.filter((o) => o.top < k.cut + 0.5) }; }
  return b;
}
