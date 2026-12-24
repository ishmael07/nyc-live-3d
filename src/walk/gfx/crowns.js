// The lit tops of the skyline: which towers floodlight their crowns at night, from what height, and in which colour.
// Place, height of the roof and colour of the usual night dress from public knowledge of the city; on feast days many of them change.
import * as THREE from 'three';
import { toLocal } from '../../geo.js';

const COOL = [0.80, 0.90, 1.0], WHITE = [1.0, 0.95, 0.86], WARM = [1.0, 0.82, 0.55], GOLD = [1.0, 0.74, 0.40];
/** name, lng, lat, height of the top, lit from (metres), colour, strength */
export const CROWNS = [
  ['One World Trade Center', -74.01339, 40.71274, 417, 386, COOL, 1.0], ['200 Vesey', -74.01491, 40.71339, 225, 200, [0.92, 1.0, 0.93], 0.5], ['Woolworth Building', -74.00818, 40.71238, 241, 172, WARM, 0.8],
  ['70 Pine', -74.00766, 40.70645, 290, 228, WARM, 0.8], ['40 Wall', -74.00966, 40.70693, 283, 218, [0.90, 1.0, 0.88], 0.7], ['20 Exchange', -74.00923, 40.70543, 226, 186, WHITE, 0.5], ['Municipal Building', -74.00385, 40.71293, 177, 122, WARM, 0.7],
  ['1 Hanson Place', -73.97769, 40.68568, 156, 112, WARM, 0.8], ['Brooklyn Tower', -73.98187, 40.69026, 325, 286, GOLD, 0.6], ['Con Edison tower', -73.98836, 40.73417, 145, 112, WARM, 0.8], ['Metropolitan Life Tower', -73.98744, 40.74122, 213, 158, WHITE, 0.8],
  ['New York Life', -73.98545, 40.74281, 187, 146, GOLD, 0.9], ['Empire State Building', -73.98566, 40.74844, 443, 298, WHITE, 1.0], ['30 Hudson Yards', -74.00073, 40.75389, 387, 366, COOL, 0.7], ['Bank of America Tower', -73.98424, 40.75553, 366, 262, COOL, 0.8],
  ['One Vanderbilt', -73.97863, 40.75291, 427, 362, WHITE, 0.8], ['Chrysler Building', -73.97534, 40.75166, 319, 238, WHITE, 1.1], ['MetLife Building', -73.9767, 40.75335, 246, 236, COOL, 0.5], ['General Electric Building', -73.97239, 40.75722, 195, 160, GOLD, 0.7],
  ['Waldorf Astoria', -73.97417, 40.7564, 191, 166, WARM, 0.6], ['Citigroup Center', -73.97031, 40.75848, 279, 240, COOL, 0.6], ['30 Rockefeller Plaza', -73.97913, 40.75897, 260, 196, WHITE, 0.6], ['Bloomberg Tower', -73.96807, 40.76174, 246, 226, WHITE, 0.6],
  ['432 Park', -73.97182, 40.76165, 426, 412, WHITE, 0.4], ['111 West 57th', -73.97777, 40.76482, 435, 392, WARM, 0.7], ['Worldwide Plaza', -73.98712, 40.76243, 237, 206, GOLD, 0.8], ['Paramount Building', -73.9866, 40.75725, 139, 112, WHITE, 0.7],
  ['The San Remo', -73.97464, 40.77832, 122, 100, WARM, 0.7],
];
const N = CROWNS.length, A = CROWNS.map(([, lng, lat, , z]) => { const [x, y] = toLocal(lng, lat); return new THREE.Vector4(x, y, 46, z); }), B = CROWNS.map(([, , , h, , c, k]) => new THREE.Vector4(...c.map((v) => v * v * k), h));
export const CROWN = { uCrownA: { value: A }, uCrownB: { value: B } };
/** For the vertex shader: vCrown = colour of the light on this house, and the height it begins at (1e5: none). Asked for tall houses at night only. */
export const GLSL_CROWN = `uniform vec4 uCrownA[${N}], uCrownB[${N}]; flat varying vec4 vCrown;
void crown(vec2 p, float top){ vCrown=vec4(0.,0.,0.,1e5); if(top<100.) return; for(int i=0;i<${N};i++){ vec4 a=uCrownA[i], b=uCrownB[i]; if(top>a.w+4.&&top<b.w*1.06+8.&&distance(p,a.xy)<a.z) vCrown=vec4(b.rgb,a.w); } }`;
