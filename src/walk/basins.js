// Where the fountains of the parks and squares stand. Only numbers, so that the ground can read them without the kit that carves the stone (fountains.js).
/** at: middle of the basin in metres, r: half the width of its water; jets: which water it has. The water itself is in the city's map (public/data/map/basemap.pmtiles) and lies a little under the pavement; where the map has none, `pool` says how high it stands over the street in a basin that rises from the pavement.
 *  Lincoln Center, the two of Stuyvesant Square: outlines of the water features of the parks department (NYC Open Data 8kvz-b7tv). Bryant Park: the round terrace of the survey (52n9-sdep) and the measures of the parks department's list of monuments (6rrm-vxj9: basin 32 feet, bowl 13 feet).
 *  City Hall Park: its square with four round bays is in the map, 30 feet a side, the bowl and the post with lamps after the same list. Columbus Circle: the three pools round the island are in the map; that 99 jets stand in them and how high the monument is, is widely published. side: how far a square is turned; bay: half width of its bays; arcs: from which angle to which; fold: so far round the middle the plain blocks of the old city go; bin: the record of the survey that is this fountain, no house. */
export const FOUNTAINS = [
  { name: 'Washington Square', at: [-1471.9, -1021.6], r: 11.66, stone: '#a39c90', jets: 'plume', top: 5.2 },
  { name: 'Madison Square', at: [-654.8, 289.3], r: 7.11, stone: '#8f8a82', jets: 'low', top: 1.3 },
  { name: 'Bowling Green', at: [-2838.3, -3897.5], r: 6.75, stone: '#98938a', jets: 'plume', top: 4.2 },
  { name: 'Bethesda Terrace', at: [773.1, 3821], r: 14.12, stone: '#b3a489', jets: 'angel' },
  { name: 'Lincoln Center', at: [-286.4, 3597.3], r: 4.74, stone: '#2b2c2e', jets: 'ring', top: 5.4, pool: 0.5 },
  { name: 'Bryant Park', at: [-346.3, 1556], r: 4.46, stone: '#a5847a', jets: 'bowl', pool: 0.45, always: true, fold: 7, bin: 1091075 },
  { name: 'City Hall Park', at: [-2289.85, -3097.5], r: 7.05, half: 4.6, bay: 2.4, side: 0.558, stone: '#a2998b', jets: 'square' },
  { name: 'Columbus Circle', at: [-159.6, 3125.8], r: 22.1, inner: 14.55, fold: 9, stone: '#8d8880', jets: 'arcs', arcs: [[-0.29, 1.64], [2.02, 3.66], [4.03, 5.62]] },
  { name: 'Stuyvesant Square East', at: [-298.2, -725.3], r: 4.55, stone: '#97918a', jets: 'low', top: 1.6, pool: 0.4 },
  { name: 'Stuyvesant Square West', at: [-372.7, -683.9], r: 4.55, stone: '#97918a', jets: 'low', top: 1.6, pool: 0.4 },
];
// The shore of a pool in the map stops everybody already. Here is what else is in the way: basins that rise from the pavement, the lamps at the corners of a square one, the foot of the monument
const STONE = FOUNTAINS.flatMap((f) => { const [x, y] = f.at; if (f.pool) return [[x, y, f.r + 0.5, 0.9]]; if (f.arcs) return [[x - 0.4, y - 0.5, 3.9, 4]]; if (f.side == null) return []; const c = Math.cos(f.side) * f.half, s = Math.sin(f.side) * f.half; return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c, 0.55, 3.6]); });
/** The round things in a square of the ground that nobody walks through: [x, y, radius, height]. */
export const basins = (x, y, size) => STONE.filter((p) => p[0] + p[2] > x - 1 && p[1] + p[2] > y - 1 && p[0] - p[2] < x + size + 1 && p[1] - p[2] < y + size + 1);
/** Does a place lie in the stone or in the water of a raised basin? */
export const inBasin = (x, y, m = 0) => STONE.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + m);
