// MapLibre style for the 2D ground of the city. Colours come from env (see ../env.js): day, golden hour, night.
import { tileProtocol } from './source.js';
import { MERC_PER_M } from '../geo.js';
import { SHOWN } from './lamp.js';
import { year } from '../year.js';

export const ATTRIBUTION = '<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a>, <a href="https://overturemaps.org" target="_blank">Overture Maps Foundation</a>, <a href="https://opendata.cityofnewyork.us" target="_blank">NYC Open Data</a>, roofs: <a href="https://coast.noaa.gov/digitalcoast/" target="_blank">NYC lidar 2017, NOAA Digital Coast</a>';
let registered = false;
/** Call once with the maplibre-gl module before creating the map. */
export function registerProtocol(maplibregl) { if (!registered) { maplibregl.addProtocol('pmtiles', tileProtocol()); registered = true; } }

// ------------------------------------------------------------------ colour
const P = {
  suburb: '#979a86',   ground: '#c3beb3', campus: '#c0beac', industrial: '#b3aea5', park: '#86a064', cemetery: '#90a576', golf: '#8cad62', wood: '#5f7f49', wetland: '#8b986c', scrub: '#7d9159', grass: '#8ea968', garden: '#87a162', sand: '#d9cda8', dirt: '#b3a184', rock: '#a7a196', yard: '#94a273',
  playground: '#a7907f', pitch: '#79a25a', court: '#5c8a80', ballfield: '#8ca663', track: '#a8644f', plaza: '#cdc7bb', parking: '#918f8c', pier: '#b0a593',
  water: '#48697c', fresh: '#5a7d85', pool: '#5fb6c6', sidewalk: '#cbc6bc', shovelled: '#a19d95', rags: '#77777a', path: '#d6d0c3', bike: '#7fa07a', asphalt: '#77777a', minor: '#7d7d7f', highway: '#87868a', service: '#8c8a88', bridge: '#a8a49c', bridgeroad: '#7a7a7d',
  mark: '#e8e6df', yellow: '#dcb64c', rail: '#5b5650', railbed: '#9b9288', runway: '#6f7073', apron: '#a3a19c',
};
const NIGHT = { water: '#0c1a28', fresh: '#101f2a', pool: '#1f6f7f' }, LAMPLIT = { asphalt: 1, minor: 0.8, highway: 1, bridgeroad: 1, service: 0.25, sidewalk: 0.5, shovelled: 0.5, mark: 0.9, yellow: 0.9, plaza: 0.6, parking: 0.5, bike: 0.4, path: 0.25, bridge: 0.6, apron: 0.5, runway: 0.3 };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// New York lawns go straw-coloured in winter; 0 = summer, 1 = deep winter. What lies on the ground: white = snow, wet = rain. city/today.js tells both from the day that the city shows
const GREEN = new Set(['park', 'cemetery', 'golf', 'wood', 'wetland', 'scrub', 'grass', 'garden', 'yard', 'ballfield']);
/** How much of the snow stays. On sidewalks and plazas it lies as on foot, white, and what the shovels took away of it is a line of its own (shovelled). On the roadways the hours decide, as on foot: white and trodden while it falls, rags after the plough (fromAbove() in walk/ground/snow.js, told by today.js). */
const SNOW = { water: 0, fresh: 0.25, pool: 0.2, asphalt: 0, highway: 0, bridgeroad: 0, minor: 0, service: 0.5, mark: 0.2, yellow: 0.2, runway: 0.15, apron: 0.3, sidewalk: 0.88, shovelled: 0, path: 0.6, bike: 0.3, plaza: 0.88, rail: 0.35, railbed: 0.8, bridge: 0.3 }, HARD = new Set(['asphalt', 'highway', 'bridgeroad', 'minor', 'service', 'sidewalk', 'shovelled', 'path', 'plaza', 'parking', 'apron', 'runway', 'pier', 'court', 'playground', 'campus', 'industrial', 'ground', 'bridge']);
const CLEARED = new Set(['asphalt', 'highway', 'bridgeroad', 'minor']), NONE = { way: 0, rags: 0, soak: 0, bloom: 0, ridge: 0, tone: [0.5, 0.5, 0.5], path: { way: [0.55, 0.56, 0.58], share: 0.72 } }; // wet and salted: at night they are the darkest thing in a white city, as on foot
let winter = (() => { const d = year.date, y = d.getMonth() + d.getDate() / 31, s = (a, b) => Math.max(0, Math.min(1, (y - a) / (b - a))); return Math.max(s(10.3, 11.6), 1 - s(2.8, 3.9)); })(), white = 0, wet = 0, lies = NONE;
export function setGroundSeason(w) { winter = w === 'summer' ? 0 : w === 'winter' ? 1 : +w; }
export function setGroundCover(snow, rain, streets = { ...NONE, way: snow } /* no word about the hours: cleared long ago */) { white = snow; wet = rain; lies = streets; }
const toLin = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4, toCss = (v) => (1.055 * v ** (1 / 2.4) - 0.055) * 255, over = (c, tone, k) => c.map((v, i) => toCss(toLin(v) + (tone[i] - toLin(v)) * k)); // light mixes in linear numbers
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')},${+a.toFixed(3)})`;
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function tint(k, env, a) {
  let c = hex(P[k]); if (winter && GREEN.has(k)) c = lerp(c, k === 'wood' || k === 'scrub' ? [128, 116, 92] : [158, 150, 108], 0.5 * winter); const g = (env.golden || 0) * (1 - env.night);
  if (wet && HARD.has(k)) c = c.map((v) => v * (1 - 0.3 * wet)); if (white) c = lerp(HARD.has(k) ? c.map((v) => v * (1 - 0.18 * white)) : c, [229, 229, 228], (SNOW[k] ?? 0.9) * white); // cleared asphalt is wet and dark
  if (CLEARED.has(k)) { c = c.map((v) => v * (1 - 0.42 * white)); if (lies.bloom) c = over(c, [0.2, 0.2, 0.197], lies.bloom); if (lies.rags) c = over(c, lies.tone, lies.rags * 0.7); /* the rest are the rags themselves, a layer of its own */ } else if (k === 'shovelled' && white) c = over(c.map((v) => v * (1 - 0.24 * white)), lies.path.way, lies.path.share); else if (k === 'rags' && white) c = over(c, lies.tone, 1);
  c = lerp(c, [c[0] * 0.90, c[1] * 0.80, c[2] * 0.80], g); // a sun three degrees high gives level ground little: snow in it 197, 173, 168 of 255 (gfx/atmo.js and film.js)
  const lamp = (LAMPLIT[k] || 0) * (k === 'sidewalk' || k === 'shovelled' || k === 'plaza' ? 1 + white : 1) /* snow under the lamps: on foot two bright bands along every street */, dark = CLEARED.has(k) ? 1 : 1 + 0.14 * white, air = CLEARED.has(k) ? 1 - 0.42 * white : 1, n = NIGHT[k] ? hex(NIGHT[k]) : [(c[0] * (0.19 + 0.16 * lamp) + 11 * air) * dark, (c[1] * (0.19 + 0.16 * SHOWN[1] * lamp) + 10.5 * air) * dark, (c[2] * (0.19 + 0.16 * SHOWN[2] * lamp) + 10 * air) * dark]; // under the glow of the city no yard is black, and on the streets lies the light of the lamps
  return css(lerp(c, n, env.night), a);
}
/** How bright the roadways and the sidewalks of the map are painted now, 0 to 1 in linear numbers (near/ground.js). */
export const groundTone = (env) => ['asphalt', 'sidewalk'].map((k) => { const c = tint(k, env).match(/\d+/g).map((v) => toLin(+v)); return c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; });
const lin = (c) => { const o = {}; c.getRGB(o, 'srgb'); return [o.r * 255, o.g * 255, o.b * 255]; };

// ------------------------------------------------------------------ expressions
const PX = (z) => (512 * 2 ** z * MERC_PER_M); // css pixels per metre
const mpp = (z) => 1 / PX(z);
/** true width in metres (expression or number) with a minimum pixel width per zoom */
const metres = (w, min = { 8: 0.5, 11: 0.7, 13: 1, 15: 1.2 }) => {
  const at = (z, m) => ['max', m, ['*', w, PX(z)]]; const s = Object.entries(min).flatMap(([z, m]) => [+z, at(+z, m)]);
  return ['interpolate', ['exponential', 2], ['zoom'], ...s, 22, ['*', w, PX(22)]];
};
const W = ['get', 'w'], is = (p, ...v) => (v.length > 1 ? ['in', ['get', p], ['literal', v]] : ['==', ['get', p], v[0]]), all = (...a) => ['all', ...a], not = (a) => ['!', a];
const MAJOR = is('c', 'primary', 'secondary', 'tertiary', 'trunk', 'motorway'), HWY = is('c', 'motorway', 'trunk'), SERVICE = is('c', 'service', 'unknown', 'track');
const STREET = is('c', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street');
const TUN = is('s', 't'), BR = is('s', 'b'), SURF = not(['has', 's']), TOP = ['>=', ['coalesce', ['get', 'l'], 0], 0];
const HIGH = all(BR, is('k', 'unknown'), ['within', { type: 'Polygon', coordinates: [[[-74.0063, 40.7517], [-74.0007, 40.7517], [-74.0007, 40.7567], [-74.0063, 40.7567], [-74.0063, 40.7517]]] }]); // the High Line around the yards stands on its posts (live/structure.js): not a second time flat in the street
const LAND = ['yard', 'park', 'cemetery', 'golf', 'wood', 'wetland', 'scrub', 'grass', 'garden', 'sand', 'dirt', 'rock', 'playground', 'track', 'plaza', 'parking', 'campus', 'industrial', 'pier'];
const landColor = (e) => ['case', is('s', 'court'), tint('court', e), is('s', 'ballfield'), tint('ballfield', e), ['match', ['get', 'k'], ...LAND.flatMap((k) => [k, tint(k, e)]), 'pitch', tint('pitch', e), tint('ground', e)]];
const roadColor = (e) => ['case', HWY, tint('highway', e), MAJOR, tint('asphalt', e), SERVICE, tint('service', e), is('c', 'pedestrian'), tint('plaza', e), tint('minor', e)];

// every environment dependent paint property lives here, so buildStyle and applyEnv cannot drift apart
const label = (e, a = 1) => css(lerp([255, 255, 255], [226, 230, 240], e.night), a);
const halo = (e, a = 0.75) => css(lerp([44, 48, 54], [6, 9, 16], e.night), a);
const glow = (e, a) => css(SHOWN.map((v) => v * 255), a * e.night);
const PAINT = {
  background: (e) => ({ 'background-color': ['interpolate', ['linear'], ['zoom'], 11, tint('suburb', e), 13.5, tint('ground', e)] }),
  land: (e) => ({ 'fill-color': landColor(e) }), pier: (e) => ({ 'fill-color': tint('pier', e) }),
  water: (e) => ({ 'fill-color': ['match', ['get', 'k'], 'salt', tint('water', e), 'pool', tint('pool', e), tint('fresh', e)] }),
  'water-edge': (e) => ({ 'line-color': css(lerp([52, 62, 66], [4, 8, 14], e.night), 0.5) }), stream: (e) => ({ 'line-color': tint('fresh', e) }),
  aeroway: (e) => ({ 'fill-color': ['match', ['get', 'k'], 'apron_a', tint('apron', e), tint('runway', e)] }), 'aeroway-line': (e) => ({ 'line-color': tint('runway', e) }),
  'far-water': (e) => ({ 'fill-color': tint('water', e) }),
  // synthetic aerial view (every roof, yard and tree), cross-faded with the 3D city; at night dimmed and covered with the lights
  aerial: (e) => ({ 'raster-brightness-min': +(0.62 * white * (1 - 0.82 * e.night)).toFixed(3), 'raster-brightness-max': +(1 - 0.76 * e.night - 0.1 * e.golden * (1 - e.night) - 0.12 * wet * (1 - e.night)).toFixed(3), 'raster-saturation': +Math.max(-1, 0.06 - 0.4 * e.night - (0.34 * winter + 0.5 * white) * (1 - e.night)).toFixed(3), 'raster-contrast': +(0.06 * (1 - e.night)).toFixed(3) }),
  lights: (e) => ({ 'raster-saturation': -0.5, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, +(0.85 * e.night).toFixed(3), 14.9, 0] }),
  tunnel: (e) => ({ 'line-color': tint('minor', e, 0.22) }),
  sidewalk: (e) => ({ 'line-color': tint('sidewalk', e) }), 'sidewalk-path': (e) => ({ 'line-color': tint('sidewalk', e) }), shovelled: (e) => ({ 'line-color': tint('shovelled', e), 'line-opacity': +(0.9 * lies.way).toFixed(3) }), rags: (e) => ({ 'line-color': tint('rags', e), 'line-opacity': +Math.min(0.85, lies.rags * 5).toFixed(3) }), path: (e) => ({ 'line-color': tint('path', e) }), bike: (e) => ({ 'line-color': tint('bike', e) }),
  isle: (e) => ({ 'fill-color': ['case', ['has', 'g'], tint('grass', e), tint('sidewalk', e)] }),
  'road-service': (e) => ({ 'line-color': roadColor(e) }), 'road-kerb': (e) => ({ 'line-color': css(lerp(lerp([92, 90, 88], [205, 206, 208], lies.ridge), lerp([16, 16, 20], [70, 64, 58], lies.ridge), e.night), 0.55 + 0.25 * lies.ridge) }), road: (e) => ({ 'line-color': roadColor(e) }), 'road-major': (e) => ({ 'line-color': roadColor(e) }),
  railbed: (e) => ({ 'line-color': tint('railbed', e) }), rail: (e) => ({ 'line-color': tint('rail', e) }),
  'bridge-area': (e) => ({ 'fill-color': tint('bridge', e) }), 'bridge-shade': (e) => ({ 'line-color': css([18, 24, 32], 0.34 * (1 - e.night * 0.5)) }), 'bridge-deck': (e) => ({ 'line-color': tint('bridge', e) }), 'bridge-road': (e) => ({ 'line-color': tint('bridgeroad', e) }), 'bridge-rail': (e) => ({ 'line-color': tint('rail', e) }),
  crosswalk: (e) => ({ 'line-color': tint('mark', e) }), 'mark-center': (e) => ({ 'line-color': tint('yellow', e) }), 'mark-center2': (e) => ({ 'line-color': tint('yellow', e) }), 'mark-lane': (e) => ({ 'line-color': tint('mark', e, 0.85) }), 'runway-mark': (e) => ({ 'line-color': tint('mark', e, 0.8) }),
  'glow-wide': (e) => ({ 'line-color': glow(e, 0.13) }), 'glow-core': (e) => ({ 'line-color': glow(e, 0.3) }),
  'label-street': (e) => ({ 'text-color': label(e), 'text-halo-color': halo(e, 0.8) }), 'label-water': (e) => ({ 'text-color': css(lerp([226, 238, 244], [120, 150, 176], e.night)), 'text-halo-color': halo(e, 0.35) }), 'label-waterline': (e) => ({ 'text-color': css(lerp([226, 238, 244], [120, 150, 176], e.night)), 'text-halo-color': halo(e, 0.35) }),
  'label-park': (e) => ({ 'text-color': css(lerp([232, 246, 214], [150, 184, 140], e.night)), 'text-halo-color': halo(e, 0.7) }), 'label-poi': (e) => ({ 'text-color': css(lerp([255, 250, 238], [236, 226, 206], e.night)), 'text-halo-color': halo(e, 0.8) }),
  'label-ref': (e) => ({ 'text-color': label(e), 'text-halo-color': css(lerp([42, 74, 130], [28, 48, 92], e.night), 1) }),
  'label-hood': (e) => ({ 'text-color': label(e), 'text-halo-color': halo(e, 0.7) }), 'label-town': (e) => ({ 'text-color': label(e, 0.85), 'text-halo-color': halo(e, 0.6) }), 'label-boro': (e) => ({ 'text-color': label(e), 'text-halo-color': halo(e, 0.65) }),
};
const sky = (e) => { const f = lin(e.fogColor), s = lerp(lerp([112, 164, 214], [128, 150, 188], e.golden * 0.8), [7, 11, 26], e.night); return { 'sky-color': css(s), 'horizon-color': css(f), 'fog-color': css(f), 'sky-horizon-blend': 0.65, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 1, 'atmosphere-blend': 0 }; };

/** opts: { baseUrl } folder that holds data/ and fonts/ (default: the page). */
export function buildStyle(env, opts = {}) {
  const root = new URL(opts.baseUrl || './', document.baseURI).href;
  const L = (id, type, layer, o = {}) => ({ id, type, source: 'city', 'source-layer': layer, ...(o.filter && { filter: o.filter }), ...(o.min && { minzoom: o.min }), ...(o.max && { maxzoom: o.max }), layout: o.layout || {}, paint: { ...(o.paint || {}), ...PAINT[id](env) } });
  const round = { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['+', ['*', 10, ['coalesce', ['get', 'l'], 0]], ['coalesce', ['get', 'w'], 0]] }, butt = { 'line-cap': 'butt', 'line-join': 'round' };
  const text = (field, size, font, more = {}) => ({ 'text-field': field, 'text-size': size, 'text-font': [font], ...more }), up = ['upcase', ['get', 'name']], nm = ['get', 'name'];
  const point = (id, k, layout, o = {}) => L(id, 'symbol', 'label', { filter: is('k', k), layout: { 'symbol-sort-key': ['coalesce', ['get', 'r'], 50], 'text-padding': 6, ...layout }, paint: { 'text-halo-width': 1.3, 'text-halo-blur': 0.6, ...(o.paint || {}) }, ...o, });
  return {
    version: 8, name: 'NYC', glyphs: root + 'fonts/{fontstack}/{range}.pbf', center: [-73.985, 40.748], zoom: 14, sky: sky(env),
    sources: {
      city: { type: 'vector', url: 'pmtiles://' + root + 'data/map/basemap.pmtiles', attribution: ATTRIBUTION },
      aerial: { type: 'raster', url: 'pmtiles://' + root + 'data/map/aerial.pmtiles', tileSize: 512 }, lights: { type: 'raster', url: 'pmtiles://' + root + 'data/map/lights.pmtiles', tileSize: 512 },
      far: { type: 'geojson', data: root + 'data/map/far.json', maxzoom: 10 },
    },
    layers: [
      { id: 'background', type: 'background', paint: PAINT.background(env) },
      { id: 'aerial', type: 'raster', source: 'aerial', maxzoom: 16.8, paint: { 'raster-fade-duration': 200, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 15, 1, 16.7, 0], ...PAINT.aerial(env) } },
      { id: 'far-water', type: 'fill', source: 'far', paint: PAINT['far-water'](env) }, // before all that comes from the city's own file: MapLibre draws a mask of every tile each time the file changes from one layer to the next, and between two of its layers that was two fifths of all masks
      L('land', 'fill', 'land', { filter: not(is('k', 'pier')), layout: { 'fill-sort-key': ['coalesce', ['get', 'o'], 0] }, paint: { 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 14.6, 1] } }),
      L('water', 'fill', 'water'),
      L('water-edge', 'line', 'water', { min: 12, filter: is('k', 'salt', 'fresh'), paint: { 'line-width': metres(3, { 12: 0.5, 15: 0.8 }), 'line-blur': 1 } }),
      L('stream', 'line', 'waterline', { filter: is('k', 'stream'), min: 13, paint: { 'line-width': metres(4) } }),
      { id: 'water-anchor', type: 'background', layout: { visibility: 'none' }, paint: { 'background-opacity': 0 } },
      L('pier', 'fill', 'land', { filter: is('k', 'pier') }),
      L('aeroway', 'fill', 'aeroway', { filter: is('k', 'apron_a', 'runway_a', 'taxiway_a', 'helipad_a') }),
      L('aeroway-line', 'line', 'aeroway', { filter: is('k', 'runway', 'taxiway'), layout: butt, paint: { 'line-width': metres(['match', ['get', 'k'], 'runway', 50, 21]) } }),
      L('runway-mark', 'line', 'aeroway', { filter: is('k', 'runway'), min: 13, layout: butt, paint: { 'line-width': metres(1.4), 'line-dasharray': [24, 18] } }),
      L('tunnel', 'line', 'road', { filter: all(TUN, MAJOR), min: 13, layout: butt, paint: { 'line-width': metres(W), 'line-dasharray': [1.2, 0.5] } }),
      L('sidewalk', 'line', 'road', { filter: all(STREET, SURF, not(is('link', true))), min: 13.5, layout: round, paint: { 'line-width': metres(['+', W, 8.4]), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, 1] } }),
      L('sidewalk-path', 'line', 'path', { filter: is('k', 'sidewalk', 'steps'), min: 15, layout: round, paint: { 'line-width': metres(3.4) } }),
      L('shovelled', 'line', 'road', { filter: all(STREET, SURF, not(is('link', true))), min: 15.5, layout: butt, paint: { 'line-width': metres(2.7, { 15: 0.4 }), 'line-gap-width': metres(['+', W, 2.3]), 'line-blur': metres(0.4, { 15: 0 }) } }), // the way that the shovels cleared: from a metre behind the kerb to the houses, whole and trodden grey as on foot (src/walk/ground/snow.js); nothing of it before they come and where no snow lies
      L('path', 'line', 'path', { filter: is('k', 'path'), min: 14, layout: round, paint: { 'line-width': metres(2.6, { 14: 0.5, 16: 1 }) } }),
      L('bike', 'line', 'path', { filter: is('k', 'bike'), min: 13, layout: round, paint: { 'line-width': metres(3) } }),
      L('road-service', 'line', 'road', { filter: all(any2(SERVICE, is('c', 'pedestrian')), SURF), min: 14, layout: round, paint: { 'line-width': metres(W, { 14: 0.6, 16: 1 }) } }),
      L('road-kerb', 'line', 'road', { filter: all(not(SERVICE), not(is('c', 'pedestrian')), SURF), min: 15, layout: round, paint: { 'line-width': metres(['+', W, 0.7]) } }),
      L('road', 'line', 'road', { filter: all(not(SERVICE), not(is('c', 'pedestrian')), not(MAJOR), SURF), min: 12.8, layout: round, paint: { 'line-width': metres(W, { 12: 0.4, 14: 0.9 }), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.8, 0, 14.2, 1] } }),
      L('road-major', 'line', 'road', { filter: all(MAJOR, SURF), layout: round, paint: { 'line-width': metres(W, { 8: 0.5, 11: 0.8, 13: 1.6 }), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, ['case', HWY, 0.55, 0], 12.4, ['case', HWY, 0.7, 0.12], 13.8, 1] } }),
      L('rags', 'line', 'road', { filter: all(STREET, SURF, not(is('link', true))), min: 16, layout: butt, paint: { 'line-width': metres(0.95), 'line-gap-width': metres(['*', W, 0.42]), 'line-dasharray': [3, 2.2, 1.1, 3.4, 5, 1.6, 0.8, 4], 'line-blur': metres(0.55) } }), // the rags of snow that wheels and ploughs leave between the tracks; drawn only while there are any
      L('isle', 'fill', 'isle', { min: 15, paint: { 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0, 15.3, 1] } }), // medians and islands as the city has surveyed them (scripts/25_map_medians.mjs): the trees there stand on ground, not in the roadway
      L('mark-lane', 'line', 'road', { filter: all(['>=', ['coalesce', ['get', 'ln'], 0], 2], not(is('link', true)), any2(is('one', true), HWY), not(TUN)), min: 16.3, layout: butt, paint: { 'line-width': metres(0.16, { 16: 0.5 }), 'line-dasharray': [18, 42] } }),
      L('mark-center', 'line', 'road', { filter: all(['>=', ['coalesce', W, 0], 9.4], not(['has', 'one']), not(HWY), not(is('link', true)), SURF, STREET), min: 16.3, layout: butt, paint: { 'line-width': metres(0.14, { 16: 0.45 }), 'line-offset': metres(0.16, { 16: 0.3 }) } }),
      L('mark-center2', 'line', 'road', { filter: all(['>=', ['coalesce', W, 0], 9.4], not(['has', 'one']), not(HWY), not(is('link', true)), SURF, STREET), min: 17, layout: butt, paint: { 'line-width': metres(0.14, { 16: 0.45 }), 'line-offset': metres(-0.16, { 16: -0.3 }) } }),
      L('crosswalk', 'line', 'path', { filter: is('k', 'crosswalk'), min: 16.3, layout: butt, paint: { 'line-width': metres(2.9), 'line-dasharray': [0.19, 0.23], 'line-opacity': 0.85 } }),
      L('railbed', 'line', 'rail', { filter: all(not(TUN), TOP, not(HIGH)), min: 13, layout: butt, paint: { 'line-width': metres(4.4) } }),
      L('rail', 'line', 'rail', { filter: all(not(TUN), not(BR), TOP), min: 12, layout: butt, paint: { 'line-width': metres(2.4, { 12: 0.4, 15: 1 }), 'line-dasharray': [0.35, 0.3] } }),
      L('bridge-area', 'fill', 'bridge', { min: 13 }),
      L('bridge-shade', 'line', 'road', { filter: BR, min: 13, layout: butt, paint: { 'line-width': metres(['+', W, 7]), 'line-blur': metres(4), 'line-translate': [2, 3], 'line-translate-anchor': 'map' } }),
      L('bridge-deck', 'line', 'road', { filter: BR, min: 11, layout: butt, paint: { 'line-width': metres(['+', W, 2.4], { 11: 1.2, 13: 2 }) } }),
      L('bridge-road', 'line', 'road', { filter: BR, min: 11, layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-width': metres(W, { 11: 0.8, 13: 1.4 }) } }),
      L('bridge-rail', 'line', 'rail', { filter: all(BR, not(HIGH)), min: 12, layout: butt, paint: { 'line-width': metres(2.4, { 12: 0.4, 15: 1 }), 'line-dasharray': [0.35, 0.3] } }),
      L('glow-wide', 'line', 'road', { filter: all(not(SERVICE), not(TUN)), min: 13, layout: round, paint: { 'line-width': metres(['*', W, 2.6], { 9: 2, 13: 4 }), 'line-blur': metres(['*', W, 1.6], { 9: 1.5, 13: 3 }) } }),
      L('glow-core', 'line', 'road', { filter: all(MAJOR, not(TUN)), min: 12.5, layout: round, paint: { 'line-width': metres(['*', W, 0.8], { 9: 0.7, 13: 1.6 }), 'line-blur': metres(['*', W, 0.6], { 9: 0.4, 13: 1 }) } }),
      { id: 'lights', type: 'raster', source: 'lights', maxzoom: 15, layout: { visibility: env.night > 0.02 ? 'visible' : 'none' }, paint: { 'raster-fade-duration': 200, ...PAINT.lights(env) } },
      // street names lie on the asphalt: below the 3D layer, so buildings and trains cover them
      L('label-street', 'symbol', 'road', { filter: all(['has', 'name'], not(HWY), not(SERVICE), not(is('link', true))), min: 15.1, max: 19.8, layout: text(nm, ['interpolate', ['linear'], ['zoom'], 14, 9.5, 17, 12.5, 19, 16], 'Inter Medium', { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-max-angle': 32, 'text-padding': 4, 'text-letter-spacing': 0.02, 'symbol-sort-key': ['match', ['get', 'c'], 'primary', 0, 'secondary', 1, 'tertiary', 2, 3] }), paint: { 'text-halo-width': 1.2, 'text-halo-blur': 0.4, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 19.2, 1, 19.7, 0] } }), // no names smeared over the asphalt in the ride views
      { id: 'labels-anchor', type: 'background', layout: { visibility: 'none' }, paint: { 'background-opacity': 0 } },
      L('label-ref', 'symbol', 'road', { filter: all(HWY, ['has', 'ref']), min: 11, layout: text(['get', 'ref'], 9.5, 'Inter Bold', { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-rotation-alignment': 'viewport', 'text-pitch-alignment': 'viewport' }), paint: { 'text-halo-width': 2.4 } }),
      L('label-waterline', 'symbol', 'waterline', { filter: all(['has', 'name'], is('k', 'name')), min: 12, layout: text(nm, 12, 'Inter Italic', { 'symbol-placement': 'line', 'symbol-spacing': 500, 'text-letter-spacing': 0.08 }), paint: { 'text-halo-width': 0.8 } }),
      point('label-poi', 'poi', text(nm, ['interpolate', ['linear'], ['zoom'], 14, 10, 17, 12], 'Inter Medium', { 'text-max-width': 8, 'text-padding': 16 }), { min: 14.8, max: 18.5 }),
      point('label-park', 'park', text(nm, ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 12.5], 'Inter Medium', { 'text-max-width': 8 })),
      point('label-water', 'water', text(nm, ['interpolate', ['linear'], ['zoom'], 9, 11, 14, 14], 'Inter Italic', { 'text-letter-spacing': 0.1, 'text-max-width': 7 }), { paint: { 'text-halo-width': 0.8 } }),
      point('label-town', 'town', text(nm, ['interpolate', ['linear'], ['zoom'], 9, 10.5, 14, 14], 'Inter Medium'), { max: 15 }),
      point('label-hood', 'hood', text(up, ['interpolate', ['linear'], ['zoom'], 12, 9.5, 15, 12.5], 'Inter Bold', { 'text-letter-spacing': 0.12, 'text-max-width': 8 }), { min: 12, max: 16.2 }),
      point('label-boro', 'boro', text(up, ['interpolate', ['linear'], ['zoom'], 9, 12, 12.5, 20], 'Inter Bold', { 'text-letter-spacing': 0.22 }), { max: 13 }),
    ],
  };
  function any2(...a) { return ['any', ...a]; }
}

let lastKey = '';
/** Re-tint the map for the current env. Cheap to call often: it does nothing while the light has not visibly changed. */
export function applyEnv(map, env, force = false) {
  const key = [env.night, env.golden, white, wet, winter, lies.way, lies.rags, lies.bloom, lies.ridge].map((v) => v.toFixed(2)).join() + env.fogColor.getHexString();
  if (!force && key === lastKey && map.__cityEnv === key) return;
  lastKey = map.__cityEnv = key;
  for (const id in PAINT) { if (!map.getLayer(id)) continue; const p = PAINT[id](env); for (const k in p) map.setPaintProperty(id, k, p[k], { validate: false }); }
  const lit = env.night > 0.02 ? 'visible' : 'none'; // hidden by day so that its tiles are not downloaded
  if (map.getLayer('lights') && map.getLayoutProperty('lights', 'visibility') !== lit) map.setLayoutProperty('lights', 'visibility', lit);
  map.setSky(sky(env));
}
