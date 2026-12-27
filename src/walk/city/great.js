// Great flights of steps before houses that reach out to where the city's list has trees: the list is only roughly right, and six trees stood in the steps of the Museum of Natural History. The other houses with such steps (skin/known.js) have none.
/** Middle x, y (metres of the city), direction along the wall, length, depth, as holds.js has them. test/holds.test.js compares. */
export const GREAT = [[603.1, 4547.5, 1.07, 29.4, 12]];
/** Is a place within r metres of one of them, or on it? */
export const onGreat = ([X, Y, h, l, w], x, y, r = 0) => { const dx = x - X, dy = y - Y, s = Math.sin(h), c = Math.cos(h); return Math.abs(dx * c + dy * s) < l / 2 + r && Math.abs(dx * s - dy * c) < w / 2 + r; };
