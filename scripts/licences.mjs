// The text that has to travel with the published site: where the data comes from, the notices inside our own sources (every /*! comment) and those of the
// libraries in the built files. The build drops all comments, so this becomes licences.txt next to index.html (see vite.config.js); the phone's settings link to it.
import fs from 'node:fs'; import path from 'node:path';
const DATA = `NYC Transit Live 3D: sources and licences

DATA
Map: (c) OpenStreetMap contributors, Open Database License 1.0, https://www.openstreetmap.org/copyright
Map and buildings: Overture Maps Foundation, https://overturemaps.org, ODbL 1.0 and CDLA Permissive 2.0
Streets, trees, street furniture, building records: NYC Open Data, https://opendata.cityofnewyork.us, modified
Traffic lights, stop signs, speed humps, plazas, tables outside, rain gardens, courts, house numbers, houses finished since 2017 (DCP Housing Database): NYC Open Data, modified. Bike share stations: OpenStreetMap by way of Overture Maps (base), ODbL 1.0
Speed limits and the usual speeds of streets: NYC Open Data, Department of Transportation (5mad-ntua) and Taxi and Limousine Commission trip records (irx2-vgm4, u253-aew4), modified
Shops: Overture Maps Places, https://docs.overturemaps.org/attribution, CDLA Permissive 2.0, with places from Foursquare OS Places, (c) Foursquare Labs, Inc., Apache License 2.0, AllThePlaces, CC0 1.0, and Microsoft; NYC Open Data and data.ny.gov (storefront register, inspections, licences, food stores), modified
Weather of the past days: Global Historical Climatology Network Daily, NOAA National Centers for Environmental Information, public domain, modified
Weather of today: National Weather Service, public domain
Roof shapes: 2017 NYC topobathymetric lidar, City of New York and NOAA Digital Coast, modified
Ground heights: 1 foot digital elevation model from the lidar flight of 2010, building grades, spot heights, retaining walls and step streets, City of New York (NYC Open Data), modified; round the city Terrain Tiles, https://registry.opendata.aws/terrain-tiles/, made from the 3D Elevation Program of the U.S. Geological Survey (public domain), modified
Trains, buses, stations: Metropolitan Transportation Authority real-time and static feeds, https://new.mta.info/developers; data.ny.gov. Not affiliated with the MTA
Platform layouts, columns and tile colours: read from the station articles of the English Wikipedia, CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
Tile colours of the IND stations: after the list "IND Station Tile Colors" on nycsubway.org
Surfaces: made from scans by Poly Haven and ambientCG, CC0 1.0
Cars: CARLA vehicle models (c) CARLA Team, Computer Vision Center (CVC), Universitat Autonoma de Barcelona (UAB), https://carla.org and https://github.com/carla-simulator/carla, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/; changed: levels of detail, badges removed, repainted. The people in them: Microsoft Rocketbox avatars, (c) Microsoft Corporation, MIT License, https://github.com/microsoft/Microsoft-Rocketbox; changed: seated, few triangles, recoloured
People on foot: bodies, faces, clothes and movements made from Microsoft Rocketbox, (c) 2020 Microsoft, https://github.com/microsoft/Microsoft-Rocketbox, MIT License (text below), modified
Voices: made with Kokoro 82M, Apache License 2.0
Map lettering: made from Inter, (c) The Inter Project Authors, https://github.com/rsms/inter, SIL Open Font License 1.1 (text below, under Overpass)
Decoders: Draco (c) Google LLC and Basis Universal (c) Binomial LLC, both Apache License 2.0 (text below, under 3d-tiles-renderer)`;
const BSD3 = `Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.
THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const MODELS = [`Microsoft Rocketbox (the people on foot: bodies, faces, clothes, movements)\n\nMIT License\n\nCopyright (c) 2020 Microsoft\n\n${MIT}`]; // models whose licence wants its text along
const BARE = { pmtiles: `Copyright 2021 Protomaps LLC\n\n${BSD3}` }; // packages that name their licence but bring no text
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : /\.js$/.test(f.name) ? [`${d}/${f.name}`] : []));
export function licences(root = process.cwd()) {
  const own = walk(path.join(root, 'src')).sort().flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/\/\*!([\s\S]*?)\*\//g)].map((m) => `${path.relative(root, f)}, with this notice:\n\n${m[1].trim()}`));
  const mods = path.join(root, 'node_modules'), seen = new Map(), find = (name, from) => { for (let d = from; d.length >= root.length; d = path.dirname(d)) { const p = path.join(d, 'node_modules', name); if (fs.existsSync(`${p}/package.json`)) return p; } return path.join(mods, name); };
  const add = (name, from) => { if (/^@types\//.test(name)) return; const dir = fs.existsSync(find(name, from)) ? find(name, from) : null; if (!dir || seen.has(dir)) return; const p = JSON.parse(fs.readFileSync(`${dir}/package.json`)), f = fs.readdirSync(dir).find((q) => /^(licen[cs]e|copying)/i.test(q)); seen.set(dir, { name: p.name, version: p.version, licence: p.license || '', text: (f ? fs.readFileSync(`${dir}/${f}`, 'utf8') : BARE[p.name] || '').trim() }); for (const k in p.dependencies || {}) add(k, dir); };
  for (const k in JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).dependencies) add(k, root);
  const by = new Map(); for (const q of [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))) { const t = q.text || `${q.licence}, see https://www.npmjs.com/package/${q.name}`; by.set(t, [...(by.get(t) || []), `${q.name} ${q.version} (${q.licence})`]); }
  const line = '-'.repeat(80); return [DATA, ...MODELS, 'SOFTWARE', ...own, ...[...by].map(([t, n]) => `${n.join('\n')}\n\n${t}`)].join(`\n\n${line}\n\n`) + '\n';
}
