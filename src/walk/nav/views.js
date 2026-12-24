// Where one gets out at a famous place: a spot from which it can be seen, and what to look at. Without it a cab stops at the nearest curb, with the nose at a wall.
import { toLocal } from '../../geo.js';
const V = [ // the place as in public/data/places.json; where to stand; what to look at; how far up
  [-73.9855, 40.7580, -73.98495, 40.75880, -73.98640, 40.75640, 0.14], // Times Square: from the steps down to the tower with the ball
  [-73.9857, 40.7484, -73.98590, 40.74655, -73.98565, 40.74840, 0.34], // Empire State Building: from Fifth Avenue, three streets down
  [-74.0134, 40.7127, -74.01330, 40.71115, -74.01325, 40.71295, 0.30], // One World Trade Center: across the pool
  [-74.0445, 40.6892, -74.04375, 40.68860, -74.04450, 40.68920, 0.30], // Statue of Liberty: from the water's side
  [-73.9787, 40.7587, -73.97760, 40.75820, -73.97930, 40.75900, 0.22], // Rockefeller Center: from Fifth Avenue through the gardens
  [-73.9934, 40.7505, -73.99530, 40.75160, -73.99340, 40.75050, 0.06], // Madison Square Garden: from the steps of the post office
  [-73.9935, 40.7506, -73.99105, 40.74965, -73.99290, 40.75030, 0.06], // Penn Station: from the other side of Seventh Avenue
  [-73.9772, 40.7527, -73.97835, 40.75210, -73.97745, 40.75245, 0.14], // Grand Central: from the south side of 42nd Street
  [-73.9262, 40.8296, -73.92600, 40.82760, -73.92620, 40.82960, 0.06], // Yankee Stadium: from 161st Street
  [-73.8458, 40.7571, -73.84600, 40.75480, -73.84580, 40.75710, 0.06], // Citi Field: from Roosevelt Avenue
  [-73.9752, 40.6827, -73.97690, 40.68390, -73.97520, 40.68270, 0.06], // Barclays Center: from the corner of Flatbush and Atlantic Avenue
];
/** The view for somebody who wants to go to x, y (local metres), if a famous place is not farther than r from there. */
export function viewOf(x, y, r = 30) {
  let b = null, bd = r; for (const v of V) { const [a, c] = toLocal(v[0], v[1]), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = v; } } if (!b) return null;
  const [px, py] = toLocal(b[2], b[3]), look = toLocal(b[4], b[5]); return { x: px, y: py, heading: Math.atan2(look[1] - py, look[0] - px), look, up: b[6], stay: false };
}
