// Fleet tables: which subway car class / bus model is really used where, as of December 2026.
//
// Read through web search summaries (page bodies were not reachable from the build machine), so numbers are as good
// as those community-kept pages. Sources:
//   [RS]  https://en.wikipedia.org/wiki/New_York_City_Subway_rolling_stock   (class -> services)
//   [R211] https://en.wikipedia.org/wiki/R211_(New_York_City_Subway_car)  and  https://www.wikiwand.com/en/R211_(New_York_City_Subway_car)
//   [C]   https://en.wikipedia.org/wiki/C_(New_York_City_Subway_service)     (8-car R179 / 10-car R211, about even)
//   [N][Q][W] https://en.wikipedia.org/wiki/N_(New_York_City_Subway_service)  ... (R46 R68 R68A)
//   [G]   https://www.railway.supply/g-train-gets-full-fleet-upgrade-with-modern-r211-subway-cars/ (13 trains, 4 of them R211T)
//   [SIR] https://www.trains.com/pro/mechanical/passenger-cars/staten-island-railway-now-has-full-fleet-of-new-railcars/
//   [R62A] https://en.wikipedia.org/wiki/R62A_(New_York_City_Subway_car)     (1, 6 in 5-car sets, 42 St Shuttle 6 cars)
//   [CP]  https://cptdb.ca/wiki/index.php/MTA_New_York_City_Subway
//   [NF]  https://www.nyctransitforums.com/topic/48303-r211-discussion-thread/page/107/ ("B, D mostly R211, some R68s")
//   [BF]  https://en.wikipedia.org/wiki/MTA_Regional_Bus_Operations_bus_fleet (+ wikiwand / wiki2 copies)
//   [CB]  https://cptdb.ca/wiki/index.php/Metropolitan_Transportation_Authority
//   [FP]  https://sites.google.com/view/newyorkcitytransitfanpage/new-york-city-bus/all-active-bus-fleet
// The "mtamaster edition" fandom pages are a fantasy fleet and were NOT used.
// "?" after a share = my estimate; nobody publishes per-line percentages and they change every day.

const FT = 0.3048;
// len = coupled length per car (space the cars by this), body = steel body, w/h in metres, h above the rail
const A = { div: 'A', len: 51.33 * FT, body: 15.36, w: 2.62, h: 3.62, floor: 1.12, doors: 3, doorW: 1.27 };
const B60 = { div: 'B', len: 60.5 * FT, body: 18.08, w: 2.98, h: 3.70, floor: 1.15, doors: 4, doorW: 1.27 };
const B75 = { div: 'B', len: 75.5 * FT, body: 22.62, w: 2.98, h: 3.70, floor: 1.15, doors: 4, doorW: 1.27 };
// sets: coupling pattern, A = car with a cab, B = car without
export const CAR_CLASSES = {
  R62: { ...A, name: 'R62', set: 'ABBBA', built: '1983–1985', builder: 'Kawasaki', numbers: [1301, 1625],
    desc: 'The first stainless steel trains of the numbered lines, still with printed roll signs.' },
  R62A: { ...A, name: 'R62A', set: 'ABBBA', built: '1984–1987', builder: 'Bombardier', numbers: [1651, 2475],
    desc: 'Bombardier’s version of the R62: steel body, roll signs and orange and yellow seats.' },
  R142: { ...A, name: 'R142', set: 'ABBBA', doorW: 1.37, built: '1999–2003', builder: 'Bombardier', numbers: [6301, 7180],
    desc: 'First “New Technology Train” of the numbered lines, with LED signs and recorded announcements.' },
  R142A: { ...A, name: 'R142A', set: 'ABBBA', doorW: 1.37, built: '1999–2005', builder: 'Kawasaki', numbers: [7591, 7810],
    desc: 'Kawasaki’s twin of the R142. The ones left all run on the 4.' },
  R188: { ...A, name: 'R188', set: 'ABBBBA', set2: 'ABBBA', doorW: 1.37, built: '2011–2016', builder: 'Kawasaki', numbers: [7811, 7936],
    desc: 'The 7 train: R142A cars rebuilt, plus new ones, for computer-controlled signalling. Runs as 11 cars.' },
  R143: { ...B60, name: 'R143', set: 'ABBA', built: '2001–2003', builder: 'Kawasaki', numbers: [8101, 8312],
    desc: 'Built for the L, the first line with computer-controlled trains.' },
  R160: { ...B60, name: 'R160', set: 'ABBBA', set8: 'ABBA', built: '2005–2010', builder: 'Alstom / Kawasaki', numbers: [8653, 9942], numbers8: [8313, 8652],
    desc: 'The most common subway car in New York: 1,662 of them, with the changing electronic line map inside.' },
  R179: { ...B60, name: 'R179', set: 'ABBBA', set8: 'ABBA', built: '2016–2019', builder: 'Bombardier', numbers: [3010, 3049], numbers8: [3050, 3237],
    desc: 'Bombardier’s last New York order, a little boxier than the R160.' },
  R211A: { ...B60, name: 'R211A', set: 'ABBBA', doorW: 58 * 0.0254, built: '2021–', builder: 'Kawasaki', numbers: [4060, 5000],
    desc: 'The newest trains: blue and gold front, doors 58 inches wide and screens in every car.' },
  R211T: { ...B60, name: 'R211T', set: 'ABBBA', doorW: 58 * 0.0254, gangway: true, built: '2021–2023', builder: 'Kawasaki', numbers: [4040, 4059],
    desc: 'The open-gangway R211: you can walk from one end of the train to the other.' },
  R211S: { ...B60, name: 'R211S', set: 'ABBBA', doorW: 58 * 0.0254, built: '2022–2025', builder: 'Kawasaki', numbers: [100, 174],
    desc: 'R211 built for the Staten Island Railway, which had used the R44 since 1973.' }, // numbers uncertain
  R46: { ...B75, name: 'R46', set: 'ABBA', built: '1975–1978', builder: 'Pullman Standard', numbers: [5482, 6207],
    desc: 'The oldest trains still running. 75-foot cars from the 1970s, nearly all replaced by the R211.' },
  R68: { ...B75, name: 'R68', set: 'ABBA', built: '1986–1988', builder: 'Westinghouse–Amrail', numbers: [2500, 2915],
    desc: 'Heavy 75-foot cars with roll signs and seats facing both ways.' },
  R68A: { ...B75, name: 'R68A', set: 'ABBA', built: '1988–1989', builder: 'Kawasaki', numbers: [5001, 5200],
    desc: 'Kawasaki’s version of the R68, with side windows in one pane.' },
  R44: { ...B75, name: 'R44', set: 'ABBA', built: '1971–1973', builder: 'St. Louis Car', numbers: [388, 466],
    desc: 'The former Staten Island Railway fleet, kept only as a reserve since 2025.' },
};
const alias = { R160A: 'R160', R160B: 'R160', R211: 'R211A' };
export const carClass = (id) => CAR_CLASSES[id] ?? CAR_CLASSES[alias[id]] ?? CAR_CLASSES.R160;

// conf: 'high' = sources agree on the class list, 'medium' = class list sure, shares estimated, 'low' = estimate
export const LINE_FLEET = {
  1: { conf: 'high', mix: [{ cls: 'R62A', share: 1, cars: 10 }] },
  2: { conf: 'high', mix: [{ cls: 'R142', share: 1, cars: 10 }] },
  3: { conf: 'high', mix: [{ cls: 'R62', share: 1, cars: 10 }] },
  4: { conf: 'medium', mix: [{ cls: 'R142A', share: 0.5, cars: 10 }, { cls: 'R142', share: 0.5, cars: 10 }] }, // 220 R142A = 22 trains
  5: { conf: 'high', mix: [{ cls: 'R142', share: 1, cars: 10 }] },
  6: { conf: 'high', mix: [{ cls: 'R62A', share: 1, cars: 10 }] },
  '6X': { conf: 'high', mix: [{ cls: 'R62A', share: 1, cars: 10 }] },
  7: { conf: 'high', mix: [{ cls: 'R188', share: 1, cars: 11 }] },
  '7X': { conf: 'high', mix: [{ cls: 'R188', share: 1, cars: 11 }] },
  GS: { conf: 'high', mix: [{ cls: 'R62A', share: 1, cars: 6 }] },
  FS: { conf: 'high', mix: [{ cls: 'R68', share: 1, cars: 2 }] }, // single cars 2916-2924, two coupled per train
  H: { conf: 'high', mix: [{ cls: 'R211A', share: 1, cars: 5 }] }, // R46 gone by June 2026 [R211]
  A: { conf: 'medium', mix: [{ cls: 'R211A', share: 0.8, cars: 10 }, { cls: 'R179', share: 0.2, cars: 10 }] },
  B: { conf: 'low', mix: [{ cls: 'R211A', share: 0.65, cars: 10 }, { cls: 'R68A', share: 0.35, cars: 8 }] },
  C: { conf: 'medium', mix: [{ cls: 'R179', share: 0.5, cars: 8 }, { cls: 'R211A', share: 0.5, cars: 10 }] },
  D: { conf: 'low', mix: [{ cls: 'R211A', share: 0.55, cars: 10 }, { cls: 'R68', share: 0.45, cars: 8 }] }, // R211 since July 2026
  E: { conf: 'high', mix: [{ cls: 'R160', share: 1, cars: 10 }] },
  F: { conf: 'high', mix: [{ cls: 'R160', share: 1, cars: 10 }] },
  FX: { conf: 'high', mix: [{ cls: 'R160', share: 1, cars: 10 }] },
  R: { conf: 'high', mix: [{ cls: 'R160', share: 1, cars: 10 }] },
  G: { conf: 'high', mix: [{ cls: 'R211A', share: 0.7, cars: 5 }, { cls: 'R211T', share: 0.3, cars: 5 }] },
  J: { conf: 'medium', mix: [{ cls: 'R179', share: 0.55, cars: 8 }, { cls: 'R160', share: 0.45, cars: 8 }] },
  Z: { conf: 'medium', mix: [{ cls: 'R179', share: 0.55, cars: 8 }, { cls: 'R160', share: 0.45, cars: 8 }] },
  L: { conf: 'medium', mix: [{ cls: 'R143', share: 0.8, cars: 8 }, { cls: 'R160', share: 0.2, cars: 8 }] },
  M: { conf: 'medium', mix: [{ cls: 'R160', share: 0.9, cars: 8 }, { cls: 'R179', share: 0.1, cars: 8 }] },
  N: { conf: 'medium', mix: [{ cls: 'R68', share: 0.5, cars: 8 }, { cls: 'R68A', share: 0.35, cars: 8 }, { cls: 'R46', share: 0.15, cars: 8 }] },
  Q: { conf: 'medium', mix: [{ cls: 'R68', share: 0.5, cars: 8 }, { cls: 'R68A', share: 0.35, cars: 8 }, { cls: 'R46', share: 0.15, cars: 8 }] },
  W: { conf: 'medium', mix: [{ cls: 'R68', share: 0.45, cars: 8 }, { cls: 'R68A', share: 0.4, cars: 8 }, { cls: 'R46', share: 0.15, cars: 8 }] },
  SI: { conf: 'high', mix: [{ cls: 'R211S', share: 1, cars: 5 }] },
};
LINE_FLEET.S = LINE_FLEET.GS; LINE_FLEET.SIR = LINE_FLEET.SI;

export function hash(s) {
  let h = 2166136261; s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}
// The live feed does not say which cars a train has: this is the line's typical equipment, always the same for one trip.
// typical:true tells the UI to word it as "usually".
export function pickClass(routeId, tripKey) {
  const lf = LINE_FLEET[routeId] ?? LINE_FLEET.E;
  let r = hash(routeId + '|' + tripKey) / 4294967296;
  let m = lf.mix[lf.mix.length - 1];
  for (const x of lf.mix) { if (r < x.share) { m = x; break; } r -= x.share; }
  return { cls: m.cls, cars: m.cars, share: m.share, conf: lf.conf, typical: true };
}
// Pattern of cab / no-cab cars for a train: [{cab, flip}] ; flip = car stands the other way round (cab at its rear)
const consists = new Map();
export function consist(cls, cars) {
  const key = cls + cars;
  let out = consists.get(key);
  if (out) return out;
  const c = carClass(cls);
  let pat = '';
  if (cars === 11 && c.set2) pat = c.set + c.set2; // 7 train: 6 + 5
  else if (cars === 2) pat = 'AA';
  else { const s = cars % 5 && c.set8 ? c.set8 : c.set; while (pat.length < cars) pat += s; pat = pat.slice(0, cars); }
  out = [];
  for (let i = 0; i < cars; i++) {
    const cab = pat[i] === 'A' || i === 0 || i === cars - 1;
    out.push({ cab, flip: cab && (i === cars - 1 || (i > 0 && pat[i - 1] !== 'A')) });
  }
  consists.set(key, out);
  return out;
}

// ---------------------------------------------------------------- buses
// shape = which 3D body is used. livery: 'new' (2016 blue/light blue/yellow), 'old' (white, blue stripe)
export const BUS_MODELS = {
  XD40: { shape: 'xcelsior', name: 'New Flyer XD40 Xcelsior', maker: 'New Flyer', len: 12.5, power: 'Diesel' },
  XDE40: { shape: 'xcelsior', name: 'New Flyer XDE40 Xcelsior', maker: 'New Flyer', len: 12.5, power: 'Hybrid', roof: 'battery' },
  XE40: { shape: 'xcelsior', name: 'New Flyer XE40 Xcelsior CHARGE', maker: 'New Flyer', len: 12.5, power: 'Electric', roof: 'electric' },
  XN40: { shape: 'xcelsior', name: 'New Flyer XN40 Xcelsior', maker: 'New Flyer', len: 12.5, power: 'Natural gas', roof: 'cng' },
  C40LF: { shape: 'c40lf', name: 'New Flyer C40LF', maker: 'New Flyer', len: 12.4, power: 'Natural gas', roof: 'cng' },
  LFS: { shape: 'lfs', name: 'Nova Bus LFS', maker: 'Nova Bus', len: 12.2, power: 'Diesel' },
  LFSH: { shape: 'lfs', name: 'Nova Bus LFS HEV', maker: 'Nova Bus', len: 12.2, power: 'Hybrid', roof: 'battery' },
  LFSE: { shape: 'lfs', name: 'Nova Bus LFSe+', maker: 'Nova Bus', len: 12.2, power: 'Electric', roof: 'electric' },
  O7H: { shape: 'orion', name: 'Orion VII NG hybrid', maker: 'Orion', len: 12.5, power: 'Hybrid', roof: 'battery' },
  O7D: { shape: 'orion', name: 'Orion VII EPA10', maker: 'Orion', len: 12.5, power: 'Diesel' },
  XD60: { shape: 'xcelsior', artic: true, name: 'New Flyer XD60 Xcelsior', maker: 'New Flyer', len: 18.6, power: 'Diesel' },
  XE60: { shape: 'xcelsior', artic: true, name: 'New Flyer XE60 Xcelsior CHARGE', maker: 'New Flyer', len: 18.6, power: 'Electric', roof: 'electric' },
  LFSA: { shape: 'lfs', artic: true, name: 'Nova Bus LFS Articulated', maker: 'Nova Bus', len: 18.9, power: 'Diesel' },
  X345: { shape: 'coach', name: 'Prevost X3-45', maker: 'Prevost', len: 13.9, power: 'Diesel' },
  D4500: { shape: 'mci', name: 'MCI D4500CT', maker: 'MCI', len: 13.9, power: 'Diesel' },
};
for (const [k, m] of Object.entries(BUS_MODELS)) m.id = k;
export const busModel = (id) => BUS_MODELS[id] ?? BUS_MODELS.XD40;

// [first, last, model, year, livery, certainty] ; certainty 1 = two sources agree, 0 = one source or an estimate
const OLD = 'old', NEW = 'new';
export const BUS_RANGES = [
  [185, 673, 'C40LF', '2011–2013', OLD, 1],      // [FP] scattered numbers 185-672
  [674, 810, 'XN40', '2016–2017', NEW, 1],       // [FP]
  [1200, 1289, 'LFSA', '2009–2010', OLD, 1],     // retiring
  [1300, 1629, 'X345', '2020–2022', NEW, 1],     // 1300-1556 MTA Bus, 1557-1629 NYCT
  [1630, 2020, 'X345', '2025–2026', NEW, 1],     // [CB]; deliveries running
  [2195, 2250, 'D4500', '2008', OLD, 1], [2251, 2304, 'D4500', '2012–2013', OLD, 1],
  [2400, 2489, 'X345', '2011–2012', OLD, 1], [2490, 2789, 'X345', '2014–2016', OLD, 1],
  [3125, 3474, 'D4500', '2005–2007', OLD, 0],    // D4500CL, almost all retired
  [3533, 3632, 'LFS', '2026', NEW, 0],           // first arrivals autumn 2026
  [3800, 3893, 'O7H', '2008', OLD, 0],           // retired 2024; numbers above are being reused
  [3894, 3978, 'XDE40', '2026', NEW, 0],         // ordered, first arrivals from October 2026
  [3979, 4278, 'O7H', '2009', OLD, 1], [4279, 4329, 'O7H', '2009', OLD, 0], [4330, 4702, 'O7H', '2009–2010', OLD, 1],
  [4710, 4799, 'XD60', '2012–2013', OLD, 1],
  [4950, 4964, 'XE60', '2019', NEW, 1], [4965, 5024, 'XE40', '2024', NEW, 1],
  [5025, 5029, 'LFSE', '2025–2026', NEW, 0], [5030, 5216, 'XE40', '2026', NEW, 0],
  [5252, 5363, 'LFSA', '2010–2011', OLD, 1], [5364, 5438, 'XD60', '2015–2016', OLD, 1],
  [5439, 5602, 'LFSA', '2016–2018', NEW, 1], [5603, 5620, 'XE60', '2025–2026', NEW, 0],
  [5770, 5986, 'LFSA', '2011–2013', OLD, 1], [5987, 6125, 'XD60', '2016–2017', NEW, 1],
  [6126, 6286, 'XD60', '2019–2020', NEW, 1], [6287, 6956, 'XD60', '2025–2027', NEW, 1],
  [7000, 7089, 'O7D', '2011', OLD, 1],
  [7090, 7483, 'XD40', '2014–2015', OLD, 1], [7484, 7850, 'XD40', '2017–2019', NEW, 1], [7851, 7989, 'XD40', '2021–2022', NEW, 1],
  [8000, 8089, 'LFS', '2011', OLD, 1], [8090, 8503, 'LFS', '2014–2016', OLD, 1], [8504, 8754, 'LFS', '2018–2019', NEW, 1],
  [8755, 8963, 'LFS', '2021–2022', NEW, 1], [8964, 9271, 'LFS', '2023', NEW, 1],
  [9272, 9387, 'XD40', '2023–2024', NEW, 1],
  [9416, 9499, 'XDE40', '2021–2022', NEW, 1], [9500, 9509, 'XDE40', '2018', NEW, 1], [9510, 9619, 'XDE40', '2020–2021', NEW, 1],
  [9620, 9912, 'LFSH', '2020–2023', NEW, 1],
];
const SBS = new Set(['M15+', 'M23+', 'M34+', 'M34A+', 'M60+', 'M79+', 'M86+', 'M14A+', 'M14D+', 'BX5+', 'BX6+', 'BX12+', 'BX41+', 'B44+', 'B46+', 'B82+',
  'Q44+', 'Q52+', 'Q53+', 'Q70+', 'S79+']);
export function isSbs(routeId) {
  const r = String(routeId ?? '').toUpperCase().replace(/^.*_/, '').replace(/[- ]?SBS$/, '+');
  return SBS.has(r) || r.endsWith('+');
}
// Routes with a bike rack on the front of the bus: S53, S93, Q50, Bx23 (MTA press release on bicycle access ahead of the congestion zone),
// Q44, M60 and S79 SBS (amNY "Ask the MTA", April 2024; MTA "Extending Transit's Reach"). Routes added since then are not in here.
const RACKS = new Set(['S53', 'S93', 'Q50', 'BX23', 'Q44+', 'M60+', 'S79+']);
export const hasBikeRack = (routeId) => RACKS.has(String(routeId ?? '').toUpperCase().replace(/^.*_/, '').replace(/[- ]?SBS$/, '+'));
export const isExpress = (routeId) => /^(SIM|X\d|BXM|QM|BM)/i.test(String(routeId ?? '').replace(/^.*_/, ''));

// "MTA NYCT_4785", "MTABC_8123", 4785 -> { id, model, year, livery, number, company, exact }
export function busModelFor(vehicleId, routeId) {
  const n = +(String(vehicleId ?? '').match(/(\d+)\s*$/)?.[1] ?? NaN);
  const company = /MTABC/i.test(String(vehicleId)) ? 'MTA Bus Company' : 'MTA New York City Bus';
  let id, year = null, livery = NEW, exact = false;
  for (const r of BUS_RANGES) if (n >= r[0] && n <= r[1]) { id = r[2]; year = r[3]; livery = r[4]; exact = r[5] === 1; break; }
  if (!id) {
    const h = hash(vehicleId ?? routeId);
    if (isExpress(routeId)) id = 'X345';
    else if (isSbs(routeId)) id = h & 1 ? 'XD60' : 'LFSA';
    else id = ['XD40', 'LFS', 'XD40', 'LFSH'][h & 3];
  }
  return { id, model: BUS_MODELS[id], year, livery, number: Number.isFinite(n) ? n : null, company, exact };
}
