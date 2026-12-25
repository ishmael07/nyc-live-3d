// Which houses are fire houses, and which companies stand in them: the list of the Fire Department at NYC Open Data (free to use), 219 houses by their building number.
//   node scripts/shops/firehouses.mjs [the list as json, fetched if none]      writes src/walk/city/front/firehouses.json, a second
import fs from 'node:fs';
const from = process.argv[2], list = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : await (await fetch('https://data.cityofnewyork.us/resource/hc8x-tcnd.json?$limit=1000')).json(), out = {};
for (const r of list) { const bin = Math.floor(+r.bin); if (!(bin % 1000000)) continue; const crew = [...String(r.facilityname || '').matchAll(/\b(Engine|Ladder|Squad|Rescue)\s+(\d+)/g)].map((m) => `${m[1]} ${m[2]}`); if (crew.length || !out[bin]) out[bin] = [out[bin], ...crew].filter(Boolean).join('  '); }
const text = `{\n${Object.entries(out).sort((a, b) => a[0] - b[0]).map(([k, v]) => `"${k}":"${v}"`).join(',\n')}\n}\n`; JSON.parse(text); fs.writeFileSync(new URL('../../src/walk/city/front/firehouses.json', import.meta.url), text); console.log(Object.keys(out).length, 'fire houses,', text.length, 'bytes');
