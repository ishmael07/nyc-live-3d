// The picture before this one, on the hills. The picture counts its heights from the ground under the player (hills.js), so when he goes uphill the same roof is a smaller number than a picture ago.
/** The view that belongs to the picture before, told for heights counted from a ground that lies `by` metres higher now than then: m times a step of `by` upwards, in place. */
export function risen(m, by) { if (by) { const e = m.elements; for (let i = 0; i < 4; i++) e[12 + i] += by * e[8 + i]; } return m; }
