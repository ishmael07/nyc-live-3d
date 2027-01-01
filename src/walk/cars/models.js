// Every model of car the streets know: what it stands for, how big the real one is, how it drives and sounds, and what the game calls it. The names of makers and models are for us alone, nothing of them is ever shown.
// A model takes part as soon as it has a row in table.js (scripts/cars/bake.py); until then its likes take its share (likeness below, cars/mix.js).
import TABLE from './table.js';

/** cls: sedan, small and large (what has a tail gate and stands high), coupe, sports, pickup, work (nobody else looks like it). t: its number in TYPES (../cars.js). size: length, width without mirrors, height of the real car in metres. kg: with a driver. hp, top (m/s).
 *  drive: what differs from the usual car of its kind (play/car/physics.js): grip of the tyres, back: of the rear ones against the front, low: height of the weight, soft: springs, quick: steering, rear: share of the back axle, bite: how hard it can pull from a stand (g), red: highest revolutions.
 *  motor: one or several of audio/motors.js, the number of the car picks. lamp: has the lamp of a cab on its roof (only shown on cabs). rare: a small event, it gets its real shape before others. odd: a face everybody knows, a poor stand-in. fine: gets its real shape before the ordinary ones. */
const m = (t, cls, real, size, kg, hp, top, motor, word, drive = {}, o = {}) => ({ t, cls, real, size, kg, hp, top, motor: [].concat(motor), word, drive, ...o });
const EV = { gears: 1, bite: 0.7, quick: 1.1 }, LUX = { grip: 1.08, quick: 1.05, rear: 0.6 }, TALL = { grip: 0.98, low: 0.68, soft: 1.25, rear: 0.5 };
export const MODELS = {
  // ---- sedans
  civic: m(0, 'sedan', 'Honda Civic (2022)', [4.674, 1.801, 1.415], 1400, 158, 55, 'four', 'small sedan', { quick: 1.12, soft: 0.95, grip: 1.07 }),
  accord: m(0, 'sedan', 'Honda Accord (2018)', [4.882, 1.862, 1.450], 1550, 192, 56, ['four', 'hybrid'], 'sedan', {}),
  camry: m(0, 'sedan', 'Toyota Camry (2018)', [4.885, 1.839, 1.445], 1640, 208, 56, ['four', 'hybrid', 'hybrid'], 'sedan', { soft: 1.1 }, { lamp: 1 }),
  altima: m(0, 'sedan', 'Nissan Altima (2019)', [4.900, 1.852, 1.443], 1550, 188, 56, 'quiet4', 'sedan', { soft: 1.08 }),
  sonata: m(0, 'sedan', 'Hyundai Sonata (2020)', [4.900, 1.860, 1.445], 1560, 191, 56, ['four', 'quiet4'], 'sedan', {}),
  tlx: m(0, 'sedan', 'Acura TLX (2021)', [4.943, 1.910, 1.433], 1800, 272, 62, 'turbo4', 'sport sedan', { grip: 1.12, quick: 1.12, soft: 0.9, rear: 0.3 }, { fine: 1 }),
  integra: m(0, 'sedan', 'Acura Integra (2023)', [4.719, 1.829, 1.410], 1480, 200, 60, 'turbo4', 'sport liftback', { grip: 1.12, quick: 1.16, soft: 0.88 }, { fine: 1 }),
  bmw3: m(0, 'sedan', 'BMW 3 Series (2019)', [4.709, 1.827, 1.442], 1690, 255, 64, ['turbo4', 'turbo4', 'turbo6'], 'sport sedan', { grip: 1.14, quick: 1.18, soft: 0.88, rear: 1, back: 1.02 }),
  cclass: m(0, 'sedan', 'Mercedes-Benz C-Class (2022)', [4.751, 1.820, 1.438], 1760, 255, 64, ['turbo4', 'turbo4', 'turbo6'], 'luxury sedan', { grip: 1.1, quick: 1.08, soft: 1.02, rear: 1 }),
  mkz: m(0, 'sedan', 'Lincoln MKZ (2017), a sister of the Ford Fusion', [4.925, 1.864, 1.476], 1800, 245, 58, ['turbo4', 'hybrid'], 'sedan', { soft: 1.15 }, { lamp: 1 }),
  tesla: m(0, 'sedan', 'Tesla Model 3 (2018)', [4.694, 1.849, 1.443], 1840, 283, 63, 'electric', 'electric sedan', { ...EV, grip: 1.1, low: 0.45, rear: 1 }, { odd: 1 }),
  prius: m(0, 'sedan', 'Toyota Prius (2016)', [4.540, 1.760, 1.470], 1470, 121, 50, 'hybrid', 'hybrid', { grip: 1, soft: 1.08 }, { lamp: 1, odd: 1 }),
  charger: m(0, 'sedan', 'Dodge Charger (2015)', [5.040, 1.905, 1.479], 1980, 370, 69, 'eight', 'muscle sedan', { grip: 1.06, back: 0.98, rear: 1, bite: 0.55 }),
  // ---- compact SUVs
  crv: m(1, 'small', 'Honda CR-V (2023)', [4.694, 1.867, 1.681], 1660, 190, 53, ['quiet4', 'hybrid'], 'compact SUV', {}),
  rav4: m(1, 'small', 'Toyota RAV4 (2019)', [4.595, 1.855, 1.702], 1720, 203, 53, ['four', 'hybrid'], 'compact SUV', {}, { lamp: 1 }),
  rogue: m(1, 'small', 'Nissan Rogue (2021)', [4.648, 1.839, 1.689], 1640, 201, 53, 'quiet4', 'compact SUV', { soft: 1.2 }),
  forester: m(1, 'small', 'Subaru Forester (2019)', [4.625, 1.815, 1.730], 1620, 182, 53, 'flat4', 'compact SUV', { rear: 0.45, soft: 1.22 }),
  q5: m(1, 'small', 'Audi Q5 (2018)', [4.663, 1.893, 1.659], 1880, 252, 58, 'turbo4', 'luxury crossover', { ...LUX, soft: 1.02 }),
  rdx: m(1, 'small', 'Acura RDX (2022)', [4.757, 1.900, 1.669], 1830, 272, 58, 'turbo4', 'luxury crossover', { ...LUX, grip: 1.05, soft: 1.0 }, { fine: 1 }),
  suv: m(1, 'small', 'no one car: a compact crossover as from Ford, Hyundai, Mazda, Chevrolet', [4.572, 1.849, 1.693], 1720, 180, 52, ['four', 'quiet4', 'hybrid'], 'compact SUV', {}, { lamp: 1 }),
  wagon: m(12, 'small', 'no one car: a long, low crossover', [4.941, 1.902, 1.573], 1800, 230, 55, ['flat4', 'four', 'six'], 'crossover', { grip: 1.03, low: 0.58, rear: 0.4, soft: 1.08 }),
  jeep: m(13, 'small', 'Jeep Wrangler', [4.223, 1.873, 1.848], 1950, 285, 46, 'six', 'off-roader', { grip: 0.9, back: 0.97, low: 0.78, soft: 1.5, rear: 0.5, tough: 1.5 }, { odd: 1 }),
  // ---- large SUVs
  highlander: m(6, 'large', 'Toyota Highlander (2020)', [4.950, 1.930, 1.730], 2050, 295, 53, ['six', 'hybrid'], 'three-row SUV', { ...TALL, rear: 0.3 }),
  rx: m(6, 'large', 'Lexus RX 350 (2020)', [4.890, 1.895, 1.720], 2040, 295, 56, ['six', 'hybrid'], 'luxury SUV', { ...TALL, rear: 0.3, soft: 1.24 }),
  mdx: m(6, 'large', 'Acura MDX (2022)', [5.039, 2.000, 1.704], 2100, 290, 57, 'six', 'three-row SUV', { ...TALL, grip: 1.03, soft: 1.12 }),
  explorer: m(6, 'large', 'Ford Explorer (2020)', [5.050, 2.004, 1.775], 2080, 300, 57, 'turbo4', 'three-row SUV', { ...TALL, rear: 0.8 }),
  tahoe: m(6, 'large', 'Chevrolet Tahoe (2021)', [5.351, 2.058, 1.927], 2560, 355, 53, 'eight', 'full-size SUV', { grip: 0.93, low: 0.78, soft: 1.45, quick: 0.9, rear: 0.8, tough: 1.35 }),
  patrol: m(6, 'large', 'Nissan Armada (2021)', [5.306, 2.031, 1.925], 2680, 400, 55, 'eight', 'full-size SUV', { grip: 0.93, low: 0.78, soft: 1.45, quick: 0.9, rear: 0.7, tough: 1.35 }),
  x5: m(6, 'large', 'BMW X5 (2019)', [4.922, 2.004, 1.745], 2180, 335, 64, 'turbo6', 'luxury SUV', { ...LUX, low: 0.66, bite: 0.55 }),
  gle: m(6, 'large', 'Mercedes-Benz GLE (2020)', [4.924, 1.947, 1.772], 2230, 255, 60, ['turbo4', 'turbo6'], 'luxury SUV', { ...LUX, low: 0.67, soft: 1.15 }),
  rangerover: m(6, 'large', 'Land Rover Range Rover (2022)', [5.052, 2.047, 1.870], 2480, 395, 63, ['turbo6', 'biturbo8'], 'luxury SUV', { grip: 1.02, low: 0.74, soft: 1.3, rear: 0.6, bite: 0.55, tough: 1.3 }),
  gwagen: m(6, 'large', 'Mercedes-Benz G-Class (2019)', [4.825, 1.931, 1.969], 2560, 416, 58, 'biturbo8', 'boxy luxury SUV', { grip: 0.96, low: 0.84, soft: 1.25, quick: 0.92, rear: 0.6, bite: 0.6, tough: 1.5 }, { odd: 1 }),
  cayenne: m(6, 'large', 'Porsche Cayenne (2019)', [4.918, 1.983, 1.696], 2060, 335, 68, 'turbo6', 'sport SUV', { grip: 1.14, low: 0.6, quick: 1.15, soft: 0.98, rear: 0.6, bite: 0.6 }),
  urus: m(6, 'large', 'Lamborghini Urus (2018)', [5.112, 2.016, 1.638], 2270, 641, 84, 'biturbo8', 'super SUV', { grip: 1.2, low: 0.6, quick: 1.22, soft: 0.85, rear: 0.6, bite: 0.88 }, { rare: 1 }),
  // ---- coupes and sports cars
  mini: m(11, 'coupe', 'Mini Cooper (2014)', [3.821, 1.727, 1.414], 1280, 134, 56, ['four', 'turbo4'], 'hatchback', { grip: 1.1, quick: 1.28, low: 0.5, soft: 0.86, tough: 0.85 }, { odd: 1 }),
  mustang: m(15, 'coupe', 'Ford Mustang GT (2018)', [4.784, 1.916, 1.381], 1760, 460, 69, 'muscle8', 'muscle car', { grip: 1.12, back: 0.96, low: 0.5, quick: 1.12, soft: 0.95, rear: 1, bite: 0.62 }),
  m4: m(15, 'coupe', 'BMW M4 Coupe (2021)', [4.794, 1.887, 1.393], 1800, 473, 80, 'turbo6', 'sport coupe', { grip: 1.24, back: 1.04, low: 0.47, quick: 1.28, soft: 0.76, rear: 1, bite: 0.74, brake: 1.12 }),
  corvette: m(16, 'sports', 'Chevrolet Corvette Stingray (2020)', [4.630, 1.934, 1.234], 1600, 490, 86, 'muscle8', 'sports car', { grip: 1.3, back: 1.08, low: 0.42, quick: 1.34, soft: 0.7, rear: 1, bite: 0.9, brake: 1.16, lock: 0.6 }, { rare: 1 }),
  nsx: m(16, 'sports', 'Acura NSX (2017)', [4.470, 1.940, 1.215], 1800, 573, 85, 'turbo6', 'supercar', { grip: 1.32, back: 1.05, low: 0.41, quick: 1.4, soft: 0.64, rear: 0.65, bite: 0.96, brake: 1.18, lock: 0.6 }, { rare: 1 }),
  f488: m(16, 'sports', 'Ferrari 488 GTB (2015)', [4.568, 1.952, 1.213], 1550, 661, 91, 'biturbo8', 'supercar', { grip: 1.34, back: 1.08, low: 0.4, quick: 1.44, soft: 0.6, rear: 1, bite: 0.94, brake: 1.2, lock: 0.58 }, { rare: 1 }),
  p911: m(16, 'sports', 'Porsche 911 Carrera (2019)', [4.519, 1.852, 1.298], 1590, 379, 81, 'flat6', 'sports car', { grip: 1.28, back: 1.1, low: 0.44, quick: 1.35, soft: 0.7, rear: 1, bite: 0.82, brake: 1.15, lock: 0.6 }, { rare: 1 }),
  huracan: m(16, 'sports', 'Lamborghini Huracan (2014)', [4.459, 1.924, 1.165], 1560, 602, 90, 'v10', 'supercar', { grip: 1.34, back: 1.06, low: 0.4, quick: 1.42, soft: 0.6, rear: 0.65, bite: 0.98, brake: 1.2, lock: 0.58 }, { rare: 1 }),
  m720: m(16, 'sports', 'McLaren 720S (2017)', [4.543, 1.930, 1.196], 1420, 710, 94, 'biturbo8', 'supercar', { grip: 1.36, back: 1.08, low: 0.39, quick: 1.46, soft: 0.58, rear: 1, bite: 0.94, brake: 1.22, lock: 0.58 }, { rare: 1 }),
  r8: m(16, 'sports', 'Audi R8 Coupe (2019)', [4.429, 1.940, 1.236], 1670, 562, 88, 'v10', 'supercar', { grip: 1.32, back: 1.05, low: 0.41, quick: 1.4, soft: 0.66, rear: 0.65, bite: 0.95, brake: 1.18, lock: 0.6 }, { rare: 1 }),
  // ---- pickups
  f150: m(9, 'pickup', 'Ford F-150 SuperCrew (2021)', [5.885, 2.029, 1.961], 2270, 325, 50, ['turbo6', 'eight'], 'pickup truck', {}),
  pickup: m(9, 'pickup', 'no one car: a full-size pickup with four doors', [5.890, 2.029, 1.980], 2350, 330, 48, 'eight', 'pickup truck', {}),
  cybertruck: m(9, 'pickup', 'Tesla Cybertruck (2024)', [5.683, 2.032, 1.791], 3080, 600, 50, 'electric', 'electric pickup', { ...EV, bite: 0.85, grip: 1, low: 0.62, soft: 1.1, rear: 0.55, quick: 1.2, tough: 2 }, { rare: 1 }),
  // ---- the old ones
  crown: m(14, 'sedan', 'Ford Crown Victoria (1998 to 2011)', [5.385, 1.986, 1.483], 1890, 224, 50, 'old8', 'old sedan', { grip: 0.88, back: 0.9, low: 0.58, quick: 0.8, soft: 1.75, rear: 1, gears: 4, lock: 0.66, tough: 1.25 }, { lamp: 1 }),
  impala: m(14, 'sedan', 'Chevrolet Impala, an old one', [5.357, 1.917, 1.407], 1850, 210, 48, ['old8', 'six'], 'old sedan', { grip: 0.88, back: 0.9, low: 0.58, quick: 0.8, soft: 1.75, rear: 1, gears: 4, lock: 0.66, tough: 1.25 }),
  // ---- those that work: they keep the numbers of their kind
  van: m(4, 'work', 'Mercedes-Benz Sprinter', [5.915, 2.020, 2.557], 2550, 240, 41, 'van5', 'van'), truck: m(5, 'work', 'a box truck of fourteen feet', [6.764, 2.300, 3.204], 5600, 250, 33, 'diesel', 'box truck'),
  cop: m(8, 'work', 'a police car, as large as a Ford Explorer', [5.032, 2.045, 1.788], 2350, 400, 61, 'police', 'police car'), medic: m(17, 'work', 'an ambulance', [6.357, 2.231, 2.427], 5200, 250, 38, 'diesel', 'ambulance'),
};
const LOW = { sedan: 1, coupe: 1, sports: 1 }, STEP = { 'sports coupe': 0.7, 'coupe sedan': 1, 'sports sedan': 1.6, 'small large': 0.4, 'pickup large': 1.1, 'pickup small': 2 }, apart = new Map();
/** How unlike two models are: 0 the same car, about 0.3 two compact SUVs, 3 and more what nobody would take for the other. */
export function unlike(a, b) {
  if (a === b) return 0; const k = a < b ? `${a} ${b}` : `${b} ${a}`; let d = apart.get(k); if (d !== undefined) return d; const A = MODELS[a], B = MODELS[b]; if (!A || !B || A.cls === 'work' || B.cls === 'work') d = Infinity; else { const p = A.size, q = B.size; d = 0.05 + (A.cls === B.cls ? 0 : STEP[`${A.cls} ${B.cls}`] ?? STEP[`${B.cls} ${A.cls}`] ?? (LOW[A.cls] ? 3 : 4)) + Math.abs(p[0] - q[0]) + 3 * Math.abs(p[2] - q[2]) + (A.t !== B.t ? 0.25 : 0) + (A.rare !== B.rare ? 0.4 : 0) + (A.odd || B.odd ? 0.35 : 0); } apart.set(k, d); return d;
}
/** The one of `among` that comes closest to `name`, or null when none would do. */
export function likeness(name, among) { let best = null, bd = 5; for (const n of among) { const d = unlike(name, n); if (d < bd) { bd = d; best = n; } } return best; }
/** Three sorts of car look alike far away, one model draws them all there: that saves draws. '' : stands for itself. */
export const sortOf = (name) => { const c = MODELS[name]?.cls; return c === 'sedan' || c === 'coupe' || c === 'sports' ? 'low' : c === 'small' ? 'small' : c === 'large' || c === 'pickup' ? 'large' : ''; };
/** Those that have been made, by name. */
export const here = (table = TABLE) => Object.keys(MODELS).filter((n) => table[n]);
