// The picture before this one, on the hills. The picture counts its heights from the ground under the player (hills.js), so when he goes uphill the same roof is a smaller number than a picture ago.
import * as THREE from 'three';

/** The view that belongs to the picture before, told for heights counted from a ground that lies `by` metres higher now than then: m times a step of `by` upwards, in place. */
export function risen(m, by) { if (by) { const e = m.elements; for (let i = 0; i < 4; i++) e[12 + i] += by * e[8 + i]; } return m; }
const back = new THREE.Matrix4();
/** Trains and buses bring a camera of their own: the one of the map, moved to the eye (own = map * T). In the near view the city has other planes before and behind than the map, so the same bus would lie before every house: they get the camera of this picture (now) with their own way to the eye. */
export const rehung = (out, now, map, own) => out.multiplyMatrices(now, back.copy(map).invert().multiply(own));
