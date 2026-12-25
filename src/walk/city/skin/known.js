// Houses that every New Yorker knows and that the rules alone get wrong: the records say how high and how old they are, not that the Lever House is green or that Black Rock is black.
// Building number (BIN of the city) -> what is different: type, wall, trim, corn (numbers of the 48 tones), floors, bays; c, tc, cc, sash = colours of wall, trim, cornice, frames; bars: the uprights of a glass front are of the wall's stone; dusk: dark panels between the floors; deep: metres that the panes lie behind the wall; style: see style.js.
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
};
const KIND = { INT: 1, PMO: 2, GLS: 3 };
for (const [name, [base, l, span, mull, out, more]] of Object.entries(MADE)) if (!DIM[name]) { Object.defineProperty(DIM, name, { value: { ...DIM[base], curtain: { l, span, mull, out }, ...more } }); TYPES.push(name); } // not listed: DIM stays the table of what is usual in the city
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
  1036474: { type: 'PMObands', wall: 26, trim: 26, c: ['#b4b8ba', '#abb0b2', '#bcc0c2'] }, // Citigroup Center
  1024926: { type: 'PMOloft', wall: 14, trim: 14, c: ['#3e7670', '#386c67', '#46827b'], raw: true }, // the old McGraw-Hill Building, 330 W 42
  1023449: { wall: 7, trim: 14, c: ['#925c3c', '#875336', '#9c6645'] }, 1084455: { type: 'PWT', wall: 7, trim: 14, c: ['#9c6a47', '#90603f', '#a87552'] }, // Carnegie Hall and its tower
  1085969: { type: 'GLS', wall: 44, trim: 26, c: ['#17191d', '#14161a', '#1b1e22'] }, // Metropolitan Tower
  1076177: { type: 'PMOatt', wall: 13, trim: 13, bars: true }, // CitySpire
  1076203: { wall: 6, trim: 13 }, // Worldwide Plaza
  1023728: { type: 'INTterra', wall: 14, trim: 14, ...stone, c: ['#d6cbb6', '#cdc1ab', '#ded4c1'] }, // 111 W 57
  1088565: { wall: 42 }, // One57
  1090184: { type: 'PWT', wall: 13, trim: 13, clean: true }, 1087839: { type: 'PWT', wall: 13, trim: 13, clean: true }, // 220 Central Park South, 15 Central Park West
  1023759: { wall: 9, trim: 13, corn: 22 }, // Hampshire House
  1040809: { wall: 4, trim: 13 }, // Pierre
  1035389: { wall: 7, trim: 14, style: { panel: 8, band: 2 } }, // Fred F. French Building
  1016880: { wall: 13, trim: 13 }, 1016741: { wall: 31, trim: 31, c: ['#cdc8be', '#c3bdb2', '#d5d1c8'] }, // New York Life, the tower of Metropolitan Life
  1080745: { wall: 2, trim: 14, c: ['#2f2a27', '#292522', '#36302c'], tc: '#9c7a35', cc: '#9c7a35', style: { kind: 0 } }, // American Radiator Building, black and gold
  1013561: { wall: 6, trim: 13 }, 1014387: { c: ['#4b5054', '#454a4e', '#52575b'] }, // Hotel New Yorker, One Penn Plaza
  1036153: { type: 'PMOholes', wall: 26, trim: 26, bars: true, c: ['#a9adae', '#a1a5a6', '#b1b5b6'] }, // Socony-Mobil Building
  1038659: { type: 'INT', wall: 25, trim: 25, c: ['#5b4336', '#523c30', '#644b3d'] }, // Ford Foundation
  1083875: { type: 'INT', wall: 43, trim: 26, c: ['#4b6b62', '#45635b', '#52746a'] }, // Secretariat of the United Nations
  1038909: { type: 'GLS', wall: 44, trim: 25, c: ['#2a241d', '#251f19', '#302a22'] }, // Trump World Tower
  1040076: { type: 'SET', wall: 7, trim: 14, style: { panel: 6 } }, // Beekman Tower
  1091010: { type: 'GLS', wall: 44, trim: 25 }, // 270 Park
  1023391: { wall: 5, trim: 14 }, // New York City Center
  1041666: { type: 'PMOslab', wall: 40, trim: 40, floors: 15, c: ['#5a544f', '#524c48', '#625c57'] }, // 945 Madison, the old Whitney
  1031607: { wall: 6, trim: 13 }, 1079387: { type: 'PWA', wall: 13, trim: 13 }, // Eldorado, Apthorp
  1033197: { type: 'PWA', wall: 6, trim: 13 }, // Belnord
  // Chelsea, the Village, SoHo
  1012268: { type: 'PMOloft', wall: 7, trim: 16, c: ['#8d5f4a', '#825542', '#986955'] }, // Starrett-Lehigh Building
  1014130: { wall: 1, trim: 13, corn: 23 }, // Hotel Chelsea
  1012280: { type: 'GLS', wall: 41, c: ['#aab8bd', '#a1b0b5', '#b3c0c5'] }, // IAC Building
  1087825: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.6, c: ['#a99e8e', '#9f9484', '#b2a898'] }, 1083120: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.45 }, 1083119: { type: 'PMOpei', wall: 16, trim: 16, bars: true, deep: 0.45 }, // University Village, Kips Bay Towers
  1089443: { type: 'GLS', wall: 44, c: ['#171b20', '#14181c', '#1b2025'] }, 1008626: { type: 'PMOloft', wall: 1, trim: 15, c: ['#8a4436', '#7f3d30', '#954d3e'] }, // 51 Astor Place, Bobst Library
  1007576: { wall: 1, trim: 24, corn: 24 }, 1008454: { wall: 14, trim: 14, style: { panel: 10, band: 6 } }, 1007297: { wall: 18, trim: 18, corn: 18 }, 1008240: { wall: 4, trim: 14 }, // Little Singer, Bayard-Condict, 72 Greene, Cable Building
  // Downtown
  1000815: { wall: 13, trim: 13, style: { frame: 0 } }, 1000830: { wall: 13, trim: 13 }, 1001007: { wall: 4, trim: 13 }, 1001228: { wall: 6, trim: 13, style: { panel: 10 } }, // One Wall, 20 Exchange Place, 70 Pine, Barclay-Vesey
  1078988: { type: 'LIM', wall: 13, trim: 13 }, 1001004: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#9ba19a', '#929891', '#a4aaa3'] }, // 23 Wall and 15 Broad, 60 Wall
  1001068: { type: 'PMObands', wall: 26, trim: 25, c: ['#242220', '#201e1c', '#292725'] }, 1001027: { type: 'INT', wall: 44, trim: 25, c: ['#1b1b1d', '#18181a', '#1f1f21'] }, // One Liberty Plaza, 140 Broadway
  1001029: { wall: 13, trim: 13 }, 1001030: { wall: 13, trim: 13 }, 1079146: { type: 'CIV', floors: 4, wall: 31, trim: 31 }, // Trinity and United States Realty Buildings, Tweed Courthouse
  1001572: { wall: 1, trim: 14, c: ['#905644', '#854e3d', '#9b604d'], style: { panel: 8 } }, 1001389: { type: 'INTslits', wall: 13, trim: 13, ...stone, c: ['#b9ad99', '#afa38f', '#c2b7a4'] }, // 60 Hudson, 375 Pearl
  1085517: { type: 'PMOblind', wall: 15, trim: 15, floors: 78, bars: true, c: ['#a08a7c', '#968072', '#aa9587'] }, 1087485: { type: 'PMOholes', wall: 26, trim: 26, bars: true, c: ['#a7abad', '#9ea3a5', '#b0b4b6'] }, // 33 Thomas, 8 Spruce
  1000005: { type: 'PMOholes', wall: 26, trim: 25, bars: true, c: ['#8f8a83', '#87827b', '#97928b'] }, 1089428: { type: 'PWT', wall: 13, trim: 13, clean: true }, // One New York Plaza, 30 Park Place
  1000059: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#a4968a', '#9b8d81', '#ad9f93'] }, 1000058: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#a4968a', '#9b8d81', '#ad9f93'] }, 1000057: { type: 'PMOatt', wall: 15, trim: 15, bars: true, c: ['#a4968a', '#9b8d81', '#ad9f93'] }, // World Financial Center
  // Brooklyn
  3059183: { type: 'SET', wall: 6, trim: 13, style: { crest: 4, band: 2 } }, 3000370: { type: 'INTpiers', wall: 25, trim: 25, ...stone, c: ['#3b352f', '#352f2a', '#423b35'] }, // Williamsburgh Savings Bank, Brooklyn Tower
};
/** Puts right what the record of a well-known house says. */
export function amend(b) { const k = KNOWN[b.bin]; if (!k) return b; if (k.type) b.type = TYPES.indexOf(k.type); for (const f of ['wall', 'trim', 'corn', 'floors', 'bays']) if (k[f] !== undefined) b[f] = k[f]; return b; }
