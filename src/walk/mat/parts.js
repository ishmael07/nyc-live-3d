// Two tile files, one array of 18 layers: which layers each file holds, and how their blocks get to their place.
export const PARTS = [[0, 1, 2, 3, 7, 8, 9], [4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17]];
export const LAYERS = 18;
/** Room for all 18 layers in the format of the first file. */
export function roomFor(t) { const n = t.layers; return { format: t.format, type: t.type, mipmaps: t.mipmaps.map((m) => ({ data: new Uint8Array((m.data.byteLength / n) * LAYERS), width: m.width, height: m.height })) }; }
/** Copies the layers of one file (in the order of PARTS[part]) to their places. False when the file does not fit: other format, size or number of layers. */
export function place(room, t, part) {
  const ids = PARTS[part]; if (t.layers !== ids.length || t.format !== room.format || t.type !== room.type || t.mipmaps.length !== room.mipmaps.length) return false;
  for (const [i, m] of t.mipmaps.entries()) { const r = room.mipmaps[i], n = m.data.byteLength / t.layers; if (m.width !== r.width || m.height !== r.height || n * LAYERS !== r.data.byteLength) return false; }
  for (const [i, m] of t.mipmaps.entries()) { const n = m.data.byteLength / t.layers, src = new Uint8Array(m.data.buffer, m.data.byteOffset, m.data.byteLength); ids.forEach((id, k) => room.mipmaps[i].data.set(src.subarray(k * n, (k + 1) * n), id * n)); }
  return true;
}
