// Map pipeline, step 11: which shops stand in which house. Joins the city's storefront register, the restaurant inspections, the premises licences, the state's lists of food stores and liquor licences
// and the places of Overture Maps to the house records, and writes public/data/walk/shops.pmtiles: per square and house the names with their trades, how many fronts there are, how many are empty,
// what kind of shopping street it is, and how deep the sidewalk is before the door.
//   python3 scripts/shops/fetch.py && node scripts/11_shops.mjs [folders with the lists, .cache/nyc if none]      about 15 minutes, most of it for the depth of the sidewalks (kept in shops-depth.json per square, as long as its houses stay the same)
import fs from 'node:fs'; import zlib from 'node:zlib'; import readline from 'node:readline';
import { PMTiles, zxyToTileId } from 'pmtiles';
import { toLocal } from '../src/geo.js';
import { decodeTile, tileAt, SIZE, N as WORLD } from '../src/walk/tile.js';
import { tileField, sampler } from '../src/walk/build.js';
import { readSurvey } from '../src/walk/survey.js';
import { readSolids, centre } from '../src/walk/city/solids.js';
import { inside } from '../src/walk/city/lots.js';
import { plan } from '../src/walk/city/walls.js';
import { TYPES } from '../src/walk/city/grammar.js';
import { QUARTERS, KIND_ID } from '../src/walk/city/trades.js';
import { sumOf, writeNames } from '../src/walk/city/names.js';
import { sign, kindOf, same, key, person, byWords, ADULT, INSIDE, RARE } from './shops/trade.mjs';

const HERE = new URL('../', import.meta.url).pathname, FROM = process.argv.slice(2).length ? process.argv.slice(2) : [`${HERE}.cache/nyc`], OUT = process.env.OUT || `${HERE}public/data/walk/shops.pmtiles`, { max, min, round, floor, hypot } = Math, t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const open = (f) => { const fd = fs.openSync(`${HERE}public/data/map/${f}`); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => { const b = Buffer.alloc(l), n = fs.readSync(fd, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + n) }; } }, undefined, async (b, c) => { if (c < 2) return b; const u = zlib.gunzipSync(Buffer.from(b)); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }); };
const path = (f) => FROM.map((d) => `${d}/${f}`).find((p) => fs.existsSync(p)); async function* rows(f) { const p = path(`${f}.jsonl.gz`); if (!p) throw new Error(`${f}.jsonl.gz is not in ${FROM}`); for await (const l of readline.createInterface({ input: fs.createReadStream(p).pipe(zlib.createGunzip()) })) if (l) yield JSON.parse(l); }

// ---------------------------------------------------------------- addresses: one spelling for a street, as in scripts/solids/fetch.py
const SHORT = { WEST: 'W', EAST: 'E', NORTH: 'N', SOUTH: 'S', STREET: 'ST', AVENUE: 'AVE', AV: 'AVE', PLACE: 'PL', PLCE: 'PL', ROAD: 'RD', BOULEVARD: 'BLVD', DRIVE: 'DR', LANE: 'LN', SQUARE: 'SQ', PARKWAY: 'PKWY', TERRACE: 'TER', COURT: 'CT', HIGHWAY: 'HWY', EXPRESSWAY: 'EXPY', TURNPIKE: 'TPKE', PLAZA: 'PLZ', SAINT: 'ST', FORT: 'FT', MOUNT: 'MT', ALLEY: 'ALY', HEIGHTS: 'HTS', FIRST: '1', SECOND: '2', THIRD: '3', FOURTH: '4', FIFTH: '5', SIXTH: '6', SEVENTH: '7', EIGHTH: '8', NINTH: '9', TENTH: '10', ELEVENTH: '11', TWELFTH: '12' };
const SAME = { 'AVE OF THE AMERICAS': '6 AVE', 'AVE OF AMERICAS': '6 AVE', '7 AVE S': '7 AVE', 'ADAM CLAYTON POWELL JR BLVD': '7 AVE', 'FREDERICK DOUGLASS BLVD': '8 AVE', 'PARK AVE S': 'PARK AVE', 'MALCOLM X BLVD': 'LENOX AVE' };
const UNIT = /[,\s]+(?:#|(?:STE|SUITE|FL|FLOOR|FLR|RM|ROOM|APT|UNIT|FRNT|FRONT|STORE|GROUND|GRND|BSMT|BASEMENT|LBBY|LOBBY|PH|MEZZ|LOWR|UPPR|SPC|BLDG|KIOSK|CONCOURSE|(?:\d+)(?:ST|ND|RD|TH) (?:FL|FLOOR|FLR))\b).*$/;
function address(a) { // "210-12 W 35th St Fl 5" -> number, street, what comes after
  let s = (a || '').toUpperCase().replace(/[.']/g, '').replace(/\s+/g, ' ').trim(); const u = s.match(UNIT), unit = u ? u[0].replace(/^[,\s]+/, '') : ''; if (u) s = s.slice(0, u.index); s = s.replace(/,.*$/, ''); const m = s.match(/^(\d+)(?:-(\d+))?[A-Z]?(?:\s*(?:&|-|\/)\s*\d+)?\s+(?:1\/2\s+)?(.+)$/); if (!m) return null;
  const st = m[3].split(' ').map((q) => { const w = SHORT[q] ?? q; return w.replace(/^(\d+)(ST|ND|RD|TH)$/, '$1'); }).join(' '), n = +m[1]; return { no: m[2] && m[2].length === 2 && n < 1000 ? 100000 + n * 100 + +m[2] : n, street: SAME[st] || st, unit };
}
/** Which floor the rest of an address speaks of: 1 the street, 0 no word about it, -1 upstairs or below. */
const floorOf = (u) => (!u ? 0 : /FRNT|FRONT|STORE|GROUND|GRND|(FL|FLOOR|FLR) ?1\b|1ST FL|RETAIL/.test(u) ? 1 : /^(STE|SUITE|UNIT|#) ?([A-D]|1|1?[A-D]|10[0-9]|S\d*|R\d*)$/.test(u) ? 0 : /CONCOURSE|SPC|KIOSK/.test(u) ? -0.5 : -1);

// ---------------------------------------------------------------- the houses
const files = JSON.parse(fs.readFileSync(`${HERE}public/data/map/solids.json`)).files.map((f) => open(f.url)), bytes = async (tx, ty) => { for (const f of files) { const r = await f.getZxy(15, tx, ty); if (r) { let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = zlib.gunzipSync(u); return u; } } return null; };
const tiles = [], byBin = new Map(), grid = new Map(), CELL = 60, put = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); }; const seen = new Set();
for (const f of files) { const h = await f.getHeader(), y = (la) => floor(((1 - Math.log(Math.tan(Math.PI / 4 + (la * Math.PI) / 360)) / Math.PI) / 2) * WORLD), x = (lo) => floor(((lo + 180) / 360) * WORLD); for (let tx = x(h.minLon); tx <= x(h.maxLon); tx++) for (let ty = y(h.maxLat); ty <= y(h.minLat); ty++) { const k = `${tx}/${ty}`, u = seen.has(k) ? null : await bytes(tx, ty); if (!u) continue; seen.add(k);
  const { list } = readSolids(u, SIZE), [x0, y0] = [tx * SIZE - 0, 0], T = { tx, ty, n: list.length, sum: sumOf(list), house: [] }, [ox, oy] = origin(tx, ty); void x0; void y0; tiles.push(T);
  list.forEach((b, i) => { if (b.flags & 0xc000 || !b.rings.length) return; const [cx, cy] = centre(b.rings[0]), shop = b.shops > 0 || (b.flags & 1) > 0, big = b.rings[0].length > 40 || b.H > 40, H = { T, i, bin: b.bin, x: ox + cx, y: oy + cy, shop, shops: b.shops, use: b.use, type: TYPES[b.type], floors: b.floors, no: b.num, food: b.names, area: 0, cand: [], reg: null }; H.area = areaOf(b.rings[0]); void big; T.house.push(H); put(byBin, b.bin, H); }); } }
function origin(tx, ty) { const g = tileOrigin(tx, ty); return [g[0], g[1]]; }
function tileOrigin(tx, ty) { const [ax, ay] = toLocal((tx / WORLD) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / WORLD))) * 180) / Math.PI); return [ax, ay]; }
function areaOf(r) { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a / 2); }
say('houses', byBin.size, 'squares', tiles.length);

// ---------------------------------------------------------------- address book
const book = new Map(), streetOf = new Map(), know = (a, bin, w = 1) => { if (!a || !byBin.has(bin)) return; const k = `${a.no}|${a.street}`, l = book.get(k); if (!l) book.set(k, [bin]); else if (!l.includes(bin)) l.push(bin); const s = streetOf.get(bin) || {}; s[a.street] = (s[a.street] || 0) + w; streetOf.set(bin, s); };
const nta = new Map(), near2 = new Map(); for await (const r of rows('grade')) { const bin = floor(+r.bin); if (r.address) know(address(r.address), bin, 0.5); if (r.ntaname) { nta.set(bin, r.ntaname); near2.set(`${r.borough}${r.ntaname}`, 1); } }
const REG = new Map(); for await (const r of rows('shops')) { const bin = +r.bin; if (!bin) continue; const a = address(`${r.property_number || ''} ${r.property_street || ''}`), y = +(r.reporting_year || '').slice(-4); if (a) know(a, bin); if (y < 2023) continue; const m = REG.get(bin) || {}, u = (m[y] ||= new Map()); u.set(`${r.property_number}|${r.property_street}|${r.unit || u.size}`, r.vacant_on_12_31 === 'YES'); REG.set(bin, m); }
for (const [bin, y] of REG) { const q = y[2025] || y[2024] || y[2023]; if (q) for (const h of byBin.get(bin) || []) h.reg = { n: q.size, vacant: [...q.values()].filter(Boolean).length }; }
say('addresses', book.size, 'houses in the storefront register', REG.size);

// ---------------------------------------------------------------- everything the lists know, one entry per place
const all = [], add = (e) => { if (e.text) all.push(e); }; let dropped = 0;
for await (const r of rows('places')) { if (r.o === 'permanently_closed' || r.o === 'temporarily_closed') { dropped++; continue; } const k = kindOf(r.k, r.t); if (!k || !r.n) continue; const src = r.s.length, a = address(r.a), up = a ? floorOf(a.unit) : 0; if (up < -0.6 || ADULT.test(r.n)) continue; const text = k.plain || sign(r.n, false, !!r.b); if (!text) continue; const [x, y] = toLocal(r.x, r.y);
  if (!k.plain && person(text) && !r.b && src < 2 && !/fashion|gallery|jewelry/.test(k.kind)) continue; add({ text, plain: !!k.plain, kind: k.kind, x, y, a, up, w: r.c + (src > 1 ? 0.12 : 0) + (r.b ? 0.2 : 0) + up * 0.15 - (r.o === 'open' ? 0 : 0.12), brand: !!r.b, src: ['places'], big: r.k === 'department_store' || r.t === 'warehouse_club_store' }); }
say('places', all.length, 'closed', dropped); const n1 = all.length;
{ const last = new Map(); for await (const r of rows('food')) last.set(`${r.camis}`, r); for (const r of last.values()) { if (!r.dba || INSIDE.test(r.dba)) continue; const text = sign(r.dba, true), [x, y] = +r.latitude ? toLocal(+r.longitude, +r.latitude) : [NaN, NaN]; add({ text, kind: byWords(r.dba, r.cuisine_description || ' '), x, y, bin: +r.bin, a: address(`${r.building} ${r.street}`), up: 0, w: 0.82, src: ['food'] }); } }
for await (const r of rows('stores')) { const p = r.georeference?.coordinates; if (!p) continue; const [x, y] = toLocal(...p); add({ text: sign((r.dba_name || '').replace(/[/#].*$/, ''), true), kind: byWords(r.dba_name || ''), x, y, a: address(`${r.street_number} ${(r.street_name || '').replace(/#+/g, '')}`), up: 0, w: 0.78, src: ['stores'] }); }
for await (const r of rows('liquor')) { const p = r.georeference?.coordinates, d = r.description || '', shop = /Liquor Store|Wine Store/.test(d); if (!p || !r.dba || !(shop || /^(Restaurant|Grocery Store|Food & Beverage Business)$/.test(d))) continue; const [x, y] = toLocal(...p); add({ text: sign(r.dba, true), kind: shop ? 'wine' : /Grocery/.test(d) ? byWords(r.dba) : byWords(r.dba, ' '), x, y, a: address(r.actualaddressofpremises), up: 0, w: shop ? 0.85 : 0.72, src: ['liquor'] }); }
const LIC = { 'Tobacco Retail Dealer': 'deli', 'Electronic Cigarette Dealer': 'smoke', 'Electronics Store': 'phone', Electronics: 'phone', Pawnbroker: 'pawn', 'Garage & Parking Lot': 'garage', Hotel: 'hotel', 'Secondhand Dealer - General': 'thrift' };
for await (const r of rows('licences')) { const kind = LIC[r.business_category], n = r.dba_trade_name || r.business_name || ''; if (!kind || !+r.latitude) continue; const [x, y] = toLocal(+r.longitude, +r.latitude); let text = sign(n, true); if (kind === 'garage') text = 'Park'; if (person(text)) continue; add({ text, kind: kind === 'thrift' && /JEWEL|DIAMOND|GOLD|WATCH/i.test(n) ? 'jewelry' : kind === 'thrift' && /WIRELESS|PHONE|CELL|ELECTR|MOBILE|GAMESTOP/i.test(n) ? 'phone' : kind, x, y, bin: +r.bin, a: address(`${r.address_building || ''} ${r.address_street_name || ''}`), up: 0, w: 0.55, src: ['licences'], legal: !r.dba_trade_name }); }
say('entries', all.length, 'of them places', n1);

// ---------------------------------------------------------------- each to its house: by number, by address, else by where it lies
for (const T of tiles) for (const h of T.house) put(grid, `${floor(h.x / CELL)},${floor(h.y / CELL)}`, h);
const how = { bin: 0, address: 0, place: 0, lost: 0 }, wait = new Map(); const tileOf = new Map(tiles.map((T) => [`${T.tx}/${T.ty}`, T]));
const best = (l, e) => { let b = null, d = 1e9; for (const h of l) { const q = hypot(h.x - e.x, h.y - e.y) - (h.shop ? 30 : 0) - Math.sqrt(h.area) * 0.5; if (q < d) { d = q; b = h; } } return [b, d]; };
for (const e of all) {
  let l = e.bin && e.bin % 1000000 && byBin.get(e.bin); if (l) { e.house = best(l, e)[0]; how.bin++; } else if (e.a && (l = book.get(`${e.a.no}|${e.a.street}`))) { const [h, d] = best(l.flatMap((b) => byBin.get(b)), e); if (d < 160 || Number.isNaN(e.x)) { e.house = h; how.address++; } }
  if (e.house) { e.house.cand.push(e); continue; } if (Number.isNaN(e.x)) { how.lost++; continue; } const k = tileAt(e.x, e.y).join('/'); if (tileOf.has(k)) put(wait, k, e); else how.lost++;
}
const plans = async (T) => { const { list } = readSolids(await bytes(T.tx, T.ty), SIZE), [ox, oy] = origin(T.tx, T.ty); return { list, ox, oy }; };
const reach = (r, x, y) => { if (inside(r, x, y)) return 0; let d = 1e9; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, ax = r[i], ay = r[i + 1], dx = r[j] - ax, dy = r[j + 1] - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); d = min(d, hypot(ax + dx * t - x, ay + dy * t - y)); } return d; };
for (const [k, l] of wait) { const T = tileOf.get(k), { list, ox, oy } = await plans(T); for (const e of l) { let b = null, d = 16; for (const h of T.house) { if (Math.abs(h.x - e.x) > 130 || Math.abs(h.y - e.y) > 130) continue; const q = reach(list[h.i].rings[0], e.x - ox, e.y - oy) + (h.shop ? 0 : 7); if (q < d) { d = q; b = h; } } if (b) { e.house = b; e.loose = true; e.w -= 0.1; b.cand.push(e); how.place++; } else how.lost++; } }
say('joined', JSON.stringify(how));

// the great stores have the whole house, whatever is sold on their floors
for (const [no, street, lng, lat, text] of [[611, '5 AVE', -73.9770, 40.7580, 'Saks Fifth Avenue'], [151, 'W 34 ST', -73.9890, 40.7508, "Macy's"], [1000, '3 AVE', -73.9669, 40.7620, "Bloomingdale's"], [754, '5 AVE', -73.9742, 40.7634, 'Bergdorf Goodman'], [745, '5 AVE', -73.9735, 40.7631, 'Bergdorf Goodman'], [225, 'W 57 ST', -73.9811, 40.7663, 'Nordstrom'], [727, '5 AVE', -73.9739, 40.7625, 'Tiffany & Co.'], [22, 'CORTLANDT ST', -74.0105, 40.7107, 'Century 21'], [422, 'FULTON ST', -73.9861, 40.6904, "Macy's"]]) {
  const [x, y] = toLocal(lng, lat), l = (book.get(`${no}|${street}`) || []).flatMap((b) => byBin.get(b) || []), big = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const h of grid.get(`${floor(x / CELL) + a},${floor(y / CELL) + b}`) || []) if (h.area > 1500) big.push(h); const h = [best(l, { x, y })[0], best(big, { x, y })[0]].find((h) => h && hypot(h.x - x, h.y - y) < 110); if (h) h.whole = text; else say('not found', text); }

// ---------------------------------------------------------------- what kind of street it is
const PARTS = [['downtown', /Financial District|Battery/], ['soho', /SoHo|Tribeca/], ['village', /Greenwich Village|West Village|East Village|Lower East Side|^Williamsburg|Greenpoint|East Williamsburg|Bushwick \(West\)|Ridgewood|Chelsea/], ['midtown', /Midtown|Hell's Kitchen|Murray Hill-Kips|Gramercy/], ['brownstone', /Park Slope|Prospect Heights|Fort Greene|Clinton Hill|Carroll|Brooklyn Heights|DUMBO|Crown Heights \(North\)|Bedford-Stuyvesant \(West\)|Windsor|Upper West Side|Upper East Side|Harlem \(South\)|Long Island City|Astoria \(Central\)|Old Astoria/]];
const at = (lng, lat) => toLocal(lng, lat), LUX = [ // streets of the great names: a line and how far from it
  [at(-73.9772, 40.7578), at(-73.9724, 40.7644), 48], [at(-73.9714, 40.7622), at(-73.9612, 40.7762), 42], [at(-73.9763, 40.7637), at(-73.9700, 40.7611), 40], [at(-74.0079, 40.7403), at(-74.0060, 40.7393), 70]], SOHO = [[at(-74.0003, 40.7253), at(-74.0036, 40.7203), 95]];
const GRAND = [[at(-73.9846, 40.7485), at(-73.9724, 40.7644), 48]]; // 5 Av from 34 St to 60 St: no cloth, no flower boxes, no window units
const off = ([a, b], x, y) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
const structure = JSON.parse(fs.readFileSync(`${HERE}public/data/structure.json`)), piers = new Map(); for (let i = 0; i < structure.columns.length; i++) { const c = structure.columns[i]; if (Array.isArray(c)) for (let k = 0; k < c.length; k += 2) put(piers, `${floor(c[k] / 40)},${floor(c[k + 1] / 40)}`, [c[k], c[k + 1]]); }
if (!piers.size) for (let k = 0; k < structure.columns.length; k += 2) put(piers, `${floor(structure.columns[k] / 40)},${floor(structure.columns[k + 1] / 40)}`, [structure.columns[k], structure.columns[k + 1]]);
const under = (h) => { const r = 16 + Math.sqrt(h.area) / 2, i = floor(h.x / 40), j = floor(h.y / 40); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of piers.get(`${i + a},${j + b}`) || []) if (hypot(p[0] - h.x, p[1] - h.y) < r) return true; return false; };
const place = new Map(); for (const T of tiles) for (const h of T.house) { const n = nta.get(h.bin); if (n) { const k = `${floor(h.x / 400)},${floor(h.y / 400)}`, m = place.get(k) || {}; m[n] = (m[n] || 0) + 1; place.set(k, m); } }
const town = (h) => { let n = nta.get(h.bin); if (!n) { const m = place.get(`${floor(h.x / 400)},${floor(h.y / 400)}`) || {}; n = Object.keys(m).sort((a, b) => m[b] - m[a])[0] || ''; } return n; };
function quarter(h) {
  if (LUX.some((l) => off(l, h.x, h.y) < l[2])) return 'luxury'; const n = town(h), p = PARTS.find((q) => q[1].test(n))?.[0]; if (under(h) && p !== 'midtown' && p !== 'luxury') return 'el'; if (p === 'soho' && /SoHo/.test(n) && !SOHO.some((l) => off(l, h.x, h.y) < l[2] + 160)) return 'village'; if (p) return p; if (!h.shop) return 'main';
  let k = 0; const i = floor(h.x / CELL), j = floor(h.y / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get(`${i + a},${j + b}`) || []) if (q.shop && hypot(q.x - h.x, q.y - h.y) < 75) k++; return k < 4 ? 'corner' : 'main';
}

// ---------------------------------------------------------------- how deep the sidewalk is: from the middle of the front to the kerb
const cache = `${process.env.DEPTH || FROM.at(-1)}/shops-depth.json`; let kept = {}, depths; try { kept = JSON.parse(fs.readFileSync(cache)); } catch { /* first time */ }
{ const A = open('basemap.pmtiles'), B = open('streets.pmtiles'); depths = new Uint8Array(tiles.reduce((a, T) => a + T.n, 0)); let o = 0, k = 0; for (const T of tiles) {
  const id = `${T.tx}/${T.ty}`, ok = kept[id]; if (ok && ok[0] === T.sum) { depths.set(Buffer.from(ok[1], 'base64'), o); o += T.n; continue; }
  const d = await A.getZxy(15, T.tx, T.ty), s = await B.getZxy(15, T.tx, T.ty), sv = s ? readSurvey(new Uint8Array(s.data)) : null; if (d && sv) { const F = tileField(decodeTile(d.data, T.tx, T.ty), sv), road = sampler(F.road), { list } = await plans(T); for (const h of T.house) { const b = list[h.i]; if (!(h.shop || b.rise > 0.25) || b.H < 1.6 || b.rings[0].length < 6) continue; const w = plan(b, 0, 0, 24).walls.find((q) => q.main); if (!w) continue; let least = 25.5; for (const f of [0.2, 0.5, 0.8]) { const x = w.ax + w.tx * w.L * f, y = w.ay + w.ty * w.L * f; for (let z = 0.3; z < 25; z += 0.2) { const px = x + w.ty * z, py = y - w.tx * z; if (px < 0 || py < 0 || px > SIZE || py > SIZE) break; if (road(px, py) <= 0) { least = min(least, z); break; } } } if (least < 25) depths[o + h.i] = round(least * 10); } }
  kept[id] = [T.sum, Buffer.from(depths.subarray(o, o + T.n)).toString('base64')]; o += T.n; if (++k % 50 === 0) { say('sidewalks', k); try { fs.writeFileSync(cache, JSON.stringify(kept)); } catch { /* only a cache */ } } } try { fs.writeFileSync(cache, JSON.stringify(kept)); } catch { /* only a cache */ } }

// ---------------------------------------------------------------- one list of names per house
// the lists put one shop into two houses side by side now and then: it stays where the better word for it is
{ const by = new Map(); let n = 0; for (const T of tiles) for (const h of T.house) for (const e of h.cand) if (!e.plain) put(by, key(e.text) || e.text.toUpperCase().replace(/[^A-Z0-9]/g, ''), [h, e]); for (const L of by.values()) { if (L.length < 2 || L.every((q) => q[0] === L[0][0])) continue; L.sort((a, b) => b[1].w - a[1].w); const stay = []; for (const [h, e] of L) { const o = stay.find(([g, q]) => g !== h && (q.kind === e.kind || q.text.toUpperCase() === e.text.toUpperCase()) && Math.hypot(g.x - h.x, g.y - h.y) < 70); if (!o) { stay.push([h, e]); continue; } e.out = true; n++; if (o[1].src[0] !== e.src[0]) o[1].w += 0.2; } } for (const T of tiles) for (const h of T.house) h.cand = h.cand.filter((e) => !e.out); say('twice in houses side by side', n); }
const SURE = new Set(['food', 'stores', 'liquor']), stat = { houses: 0, names: 0, vacant: 0, fronts: 0, added: 0, kinds: {}, quarters: {} }, out = []; let from = 0;
for (const T of tiles) {
  const Q = new Uint8Array(T.n), D = depths.subarray(from, from + T.n), S = []; from += T.n; let box = null;
  for (const h of T.house) {
    const q = quarter(h); Q[h.i] = QUARTERS.indexOf(q) | (GRAND.some((l) => off(l, h.x, h.y) < l[2]) ? 128 : 0); if (h.whole) { S.push([h.i, { fronts: 12, vacant: 0, names: [{ text: h.whole, kind: h.whole[0] === 'T' ? 'jewelry' : 'luxury', all: true, x: 0.5, y: 0.5 }] }]); continue; } if (!h.cand.length && !h.reg) continue; const L = []; h.cand.sort((a, b) => b.w - a.w);
    for (const e of h.cand) { const o = L.find((v) => same(v.text, e.text) || v.plain && e.plain && v.text === e.text); if (o) { if (!o.src.includes(e.src[0]) && !o.plain) { o.w += 0.3; o.src.push(e.src[0]); if (o.src[0] !== 'places' && e.src[0] === 'places') { o.text = e.text; o.kind = e.kind; o.brand = e.brand; o.x = e.x; o.y = e.y; } } else o.w += 0.03; continue; } L.push({ ...e, src: [...e.src] }); }
    for (const e of L) { e.w *= RARE[e.kind] ?? 1; if (e.legal && e.src.length < 2) e.w -= 0.25; }
    const sure = L.filter((e) => e.src.some((s) => SURE.has(s)) && e.w > 0.7 || e.w > 1.02), use = h.shop || !!h.reg; // a house without shops in its record gets one only when an inspector has been there or the lists agree
    if (!use && (/HSP|SCH|CHU|FRM/.test(h.type) && !sure.some((e) => e.w > 1) || !sure.length || h.use === 1 && !sure.some((e) => e.src.length > 1))) continue;
    const room = max(1, floor((Math.sqrt(h.area) * 1.7) / 4)), reg = h.reg?.n || 0, base = use ? max(1, reg || h.shops) : 0, fed = L.filter((e) => e.src.includes('food') && e.w > 0.7), good = L.filter((e) => e.w > (use ? 0.5 : 0.85)).sort((a, b) => fed.includes(b) - fed.includes(a) || b.w - a.w), fronts = min(40, max(base, min(room, use ? sure.length : min(3, sure.length)), min(fed.length, room + 2))) /* whoever was inspected has a front of its own */, names = good.slice(0, fronts); if (!use && !names.length) continue;
    if (!h.shop) stat.added++; const gone = min(h.reg?.vacant || 0, max(0, fronts - names.length)), only = names.length && names[0].big && names.length <= 3; box ||= (await plans(T)); const r = box.list[h.i].rings[0], b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < r.length; i += 2) { b[0] = min(b[0], r[i]); b[1] = min(b[1], r[i + 1]); b[2] = max(b[2], r[i]); b[3] = max(b[3], r[i + 1]); }
    const pos = (v, o, a, z) => max(0, min(1, (v - o - a) / (z - a || 1))); S.push([h.i, { fronts: only ? max(1, min(fronts, 12)) : fronts, vacant: only ? 0 : gone, names: (only ? names.slice(0, 1) : names).map((e, i) => ({ text: e.text, kind: e.kind, all: only && !i, x: Number.isNaN(e.x) ? 0.5 : pos(e.x, box.ox, b[0], b[2]), y: Number.isNaN(e.y) ? 0.5 : pos(e.y, box.oy, b[1], b[3]) })) }]);
    stat.houses++; stat.names += names.length; stat.vacant += gone; stat.fronts += fronts; stat.quarters[q] = (stat.quarters[q] || 0) + fronts; for (const e of names) { stat.kinds[e.kind] = (stat.kinds[e.kind] || 0) + 1; if (!(e.kind in KIND_ID)) throw new Error(e.kind); }
    if (process.env.SHOW) { const s = Object.entries(streetOf.get(h.bin) || {}).sort((a, c) => c[1] - a[1])[0]?.[0] || ''; if (new RegExp(process.env.SHOW).test(s)) (globalThis.shown ||= []).push([s, h.no, `${fronts}/${gone} ${q} ${h.type} ${(D[h.i] / 10).toFixed(1)}m`, names.map((e) => `${e.text} (${e.kind} ${e.w.toFixed(2)})`).join(', ')]); }
  }
  const u = zlib.gzipSync(writeNames({ sum: T.sum, quarter: Q, depth: D, shops: S.sort((a, b) => a[0] - b[0]) }), { level: 9 }); out.push([zxyToTileId(15, T.tx, T.ty), u]);
}
say(JSON.stringify(stat)); for (const l of (globalThis.shown || []).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1])) console.log(l.join(' | ')); archive(OUT, out); say('written', OUT, fs.statSync(OUT).size);

/** A small tile archive (PMTiles, version 3): head, one list of tiles, a word about it, the tiles. */
function archive(file, tiles) {
  tiles.sort((a, b) => a[0] - b[0]); const vi = (o, v) => { while (v > 127) { o.push((v % 128) | 128); v = floor(v / 128); } o.push(v); }, d = []; vi(d, tiles.length); let last = 0, at = 0; for (const [id] of tiles) { vi(d, id - last); last = id; } for (const _ of tiles) vi(d, 1); for (const [, u] of tiles) vi(d, u.length); tiles.forEach((_, i) => vi(d, i ? 0 : 1));
  const root = zlib.gzipSync(Buffer.from(d)), meta = zlib.gzipSync(Buffer.from(JSON.stringify({ name: 'shops', attribution: 'NYC Open Data, New York State, Overture Maps Foundation (CDLA-Permissive-2.0), Foursquare OS Places (Apache 2.0)' }))), leaf = zlib.gzipSync(Buffer.alloc(0)), data = Buffer.concat(tiles.map((t) => t[1])), h = Buffer.alloc(127), u64 = (o, v) => h.writeBigUInt64LE(BigInt(v), o); h.write('PMTiles'); h[7] = 3; at = 127; u64(8, at); u64(16, root.length); at += root.length; u64(24, at); u64(32, meta.length); at += meta.length; u64(40, at); u64(48, 0); void leaf; u64(56, at); u64(64, data.length); u64(72, tiles.length); u64(80, tiles.length); u64(88, tiles.length); h[96] = 1; h[97] = 2; h[98] = 2; h[99] = 0; h[100] = 15; h[101] = 15;
  [-74.26, 40.49, -73.69, 40.92].forEach((v, i) => h.writeInt32LE(round(v * 1e7), 102 + i * 4)); h[118] = 15; h.writeInt32LE(round(-73.98 * 1e7), 119); h.writeInt32LE(round(40.74 * 1e7), 123); if (root.length > 16257) throw new Error('too many tiles for one list'); fs.writeFileSync(file, Buffer.concat([h, root, meta, data]));
}
