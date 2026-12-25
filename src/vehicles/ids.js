// Numbers shared by the model builders (which also run in a worker, so nothing here may need three.js) and the shaders.
export const M = {
  PAINT: 0, STEEL: 1, FLUTE: 2, GLASS: 3, HEAD: 4, TAIL: 5, BULLET: 6, SIDESIGN: 7, RPAINT: 8, BUS: 9, DECAL: 10, NUMBER: 11, BAKED: 12, ARCH: 13,
  DEST: 14, DOORLED: 15, AMBER: 16, BELLOWS: 17, GRILLE: 18, ROOF: 19, RSTEEL: 20, WINDSHIELD: 21, SBSTEXT: 22, FRONT: 23, RDISC: 24, POSTER: 25,
};
// close-up materials
export const H = {
  PLASTIC: 30, GLOSS: 31, CAST: 32, TREAD: 33, SEAT: 34, FLOOR: 35, LINER: 36, LAMPIN: 37, POLE: 38, PERSON: 39, FACE: 40, LENS: 41, LENSR: 42, LENSA: 43, ADS: 44, SPRING: 45,
  TYRE: 46, RIM: 47, LEDMAP: 48, SCREEN: 49, RUBBER: 50, WOOD: 51, MIRROR: 52, OPGLASS: 54, SKIN: 55, FOLD: 56, STEP: 58, DOOR: 59, PARTITION: 60, DIALS: 57, DISC: 61, DUCT: 53, GLOW: 62, STRIPE: 63, CARPET: 64,
};
/** Is place i of a car or bus taken? The same answer for the people of the walk mode (walk/people/riders.js) and for what the windows mirror. */
export const taken = (key, i) => { const s = `${key}.${i}`; let h = 2166136261; for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619); return ((h >>> 0) % 100003) / 100003 <= 0.6; };
export const KIND = { NONE: 0, LEAF: 1, WHEEL: 2, PERSON: 3, SWING: 4, FOLD: 5, DRIVER: 6, STEER: 7, RACK: 8 };

const C = { ace: '#0039a6', bdfm: '#ff6319', g: '#6cbe45', jz: '#996633', l: '#a7a9ac', nqrw: '#fccc0a', 123: '#ee352e', 456: '#00933c', 7: '#b933ad', s: '#808183', si: '#0039a6' };
// route id in the feed -> [letter, colour, text colour, diamond]
export const ROUTES = {
  1: ['1', C[123]], 2: ['2', C[123]], 3: ['3', C[123]], 4: ['4', C[456]], 5: ['5', C[456]], '5X': ['5', C[456], '#fff', 1], 6: ['6', C[456]], '6X': ['6', C[456], '#fff', 1],
  7: ['7', C[7]], '7X': ['7', C[7], '#fff', 1], GS: ['S', C.s], FS: ['S', C.s], H: ['S', C.s], S: ['S', C.s],
  A: ['A', C.ace], C: ['C', C.ace], E: ['E', C.ace], B: ['B', C.bdfm], D: ['D', C.bdfm], F: ['F', C.bdfm], FX: ['F', C.bdfm, '#fff', 1], M: ['M', C.bdfm],
  G: ['G', C.g], J: ['J', C.jz], Z: ['Z', C.jz], L: ['L', C.l], N: ['N', C.nqrw, '#000'], Q: ['Q', C.nqrw, '#000'], R: ['R', C.nqrw, '#000'], W: ['W', C.nqrw, '#000'],
  SI: ['SIR', C.si], SIR: ['SIR', C.si],
};
// what the side signs say when no destination is given
export const LINE_NAME = {
  1: '7 AV LOCAL', 2: '7 AV EXPRESS', 3: '7 AV EXPRESS', 4: 'LEXINGTON AV EXP', 5: 'LEXINGTON AV EXP', '5X': 'LEXINGTON AV EXP', 6: 'LEXINGTON AV LCL', '6X': 'PELHAM EXPRESS', 7: 'FLUSHING LOCAL', '7X': 'FLUSHING EXPRESS',
  GS: '42 ST SHUTTLE', S: '42 ST SHUTTLE', FS: 'FRANKLIN AV SHUTTLE', H: 'ROCKAWAY PARK SHUTTLE', A: '8 AV EXPRESS', C: '8 AV LOCAL', E: '8 AV LOCAL', B: '6 AV EXPRESS', D: '6 AV EXPRESS',
  F: '6 AV LOCAL', FX: '6 AV LOCAL', M: '6 AV LOCAL', G: 'BKLYN-QUEENS CROSSTOWN', J: 'NASSAU ST LOCAL', Z: 'NASSAU ST EXPRESS', L: '14 ST-CANARSIE LCL', N: 'BROADWAY EXPRESS', Q: 'BROADWAY EXPRESS',
  R: 'BROADWAY LOCAL', W: 'BROADWAY LOCAL', SI: 'STATEN ISLAND RAILWAY', SIR: 'STATEN ISLAND RAILWAY',
};
const keys = Object.keys(ROUTES);
const EXTRA = ['blank', 'mta', 'flag', 'chair', 'sbs', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'];
/** Words on the flanks of the buses and into how many layers each is cut, from left to right: word + number of the piece. */
export const WORDS = { clean: 4, hybrid: 3, electric: 3, city: 2, sun: 2 };
for (const [w, n] of Object.entries(WORDS)) for (let i = 0; i < n; i++) EXTRA.push(w + i);
export const index = new Map([...keys, ...EXTRA].map((k, i) => [k, i]));
export const BLANK = index.get('blank'), DIGIT0 = index.get('d0');
export const layerOf = (k) => index.get(String(k)) ?? BLANK;
export const routeLayer = (route) => index.get(String(route)) ?? BLANK;
