// For shore.js and its worker, without three.
/** w, g: { n: points on a side, at(k): its bytes, four a point, drawn k x k } → the bytes for the card, and the shore once more, 512 x 512, for whoever asks where water is. */
export function shorePictures(w, g) {
  const one = (d, m) => { const o = new Uint8Array((d.length / 4) * m); for (let i = 0, k = 0; i < d.length; i += 4) for (let c = 0; c < m; c++) o[k++] = d[i + c]; return o; }; return { n: w.n, water: one(w.at(w.n), 1), gn: g.n, green: one(g.at(g.n), 2), coarse: one(w.at(512), 1) };
}
