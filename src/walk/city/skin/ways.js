// Every wall gets to know itself: how long it is, how high, where its windows are. The flat walls bring their windows along; the real walls of the same house are matched with them here, so that both forms are drawn by the same rules.
const { round, abs, min, max, hypot } = Math, BLANK = 2;
/** Goes through the corners of a far mesh (FarMesh in walls.js: four corners a piece, bottom a, bottom b, top b, top a) and finds the pieces that make up one wall. Returns { way: length in centimetres and top in steps of 2 cm for every corner, walls: per house (row in the chunk) its list of walls }. */
export function waysOf(M) {
  const { pos, nor, uv, bld, win, n } = M, way = new Uint16Array(n * 2), walls = new Map(); let cur = null;
  const close = () => { if (!cur) return; const { list } = cur; let L = 0; for (const q of list) L = max(L, q.u1); cur.L = L / 100;
    for (const q of list) { let t = q.z1; for (const o of list) if (min(o.u1, q.u1) - max(o.u0, q.u0) > (q.u1 - q.u0) * 0.5) t = max(t, o.z1); for (let k = 0; k < 4; k++) { way[(q.i + k) * 2] = min(65535, round(L)); way[(q.i + k) * 2 + 1] = min(65535, round(t / 2)); } if (q.win && (!cur.win || q.u1 - q.u0 > cur.wide + 1 || (abs(q.u1 - q.u0 - cur.wide) <= 1 && t > cur.top))) { cur.win = q.win; cur.flags = q.flags; cur.wide = q.u1 - q.u0; cur.top = t; } cur.high = max(cur.high, t); }
    if (cur.L > 0.3) { const a = walls.get(cur.row); if (a) a.push(cur); else walls.set(cur.row, [cur]); } cur = null; };
  for (let i = 0; i + 3 < n;) {
    const s = nor[i * 4 + 3], row = bld[i * 2]; if (s < 14 || s > 16 || nor[i * 4 + 2] || bld[(i + 3) * 2] !== row || nor[(i + 3) * 4 + 3] !== s) { i++; continue; }
    const nx = nor[i * 4] / 127, ny = nor[i * 4 + 1] / 127, l = hypot(nx, ny) || 1, tx = -ny / l, ty = nx / l, u0 = uv[i * 2], u1 = uv[(i + 1) * 2], x = pos[i * 4] * 0.02 - (tx * u0) / 100, y = pos[i * 4 + 1] * 0.02 - (ty * u0) / 100, f = bld[i * 2 + 1];
    if (!cur || cur.row !== row || cur.a !== nor[i * 4] || cur.b !== nor[i * 4 + 1] || hypot(cur.x - x, cur.y - y) > 0.12) { close(); cur = { row, a: nor[i * 4], b: nor[i * 4 + 1], x, y, tx, ty, L: 0, list: [], win: null, flags: BLANK, wide: 0, top: 0, high: 0 }; }
    cur.list.push({ i, u0, u1, z1: max(uv[(i + 2) * 2 + 1], uv[(i + 3) * 2 + 1]), flags: f, win: f & BLANK ? null : win.subarray(i * 4, i * 4 + 4) }); i += 4;
  }
  close(); return { way, walls };
}
/** Gives the corners of a near mesh the windows of their wall. runs: eight numbers a wall (first index, how many, row, middle x y, half its length, normal). Changes M.bld (the flags of the wall take the place of the old number) and the pattern along the wall, which begins at its corner again. Returns { win, way }, and how many walls found their other form. */
export function dressNear(M, runs, walls) {
  const { nor, uv, bld, idx, n } = M, win = new Uint16Array(n * 4), way = new Uint16Array(n * 2); let met = 0;
  const flags = new Uint16Array(n).fill(BLANK);
  for (let r = 0; r + 7 < runs.length; r += 8) {
    const from = runs[r], many = runs[r + 1], row = runs[r + 2], cx = runs[r + 3], cy = runs[r + 4], half = runs[r + 5], nx = runs[r + 6], ny = runs[r + 7]; if (!many) continue; let w = null, best = 0.5;
    for (const q of walls.get(row) || []) { if (q.ty * nx - q.tx * ny < 0.995 || abs(q.L / 2 - half) > 0.3) continue; const d = hypot(q.x + (q.tx * q.L) / 2 - cx, q.y + (q.ty * q.L) / 2 - cy); if (d < best) { best = d; w = q; } }
    let a = 1e9, b = -1; for (let k = from; k < from + many; k++) { const v = idx[k]; if (v < a) a = v; if (v > b) b = v; } if (w) met++;
    const L = min(65535, round(half * 200)), top = w ? min(65535, round(w.high / 2)) : 0, f = w ? w.flags : BLANK;
    for (let v = a; v <= b; v++) { // the old number: first window in steps of 10 cm; the pattern was moved to fit it
      const s = nor[v * 4 + 3], old = bld[v * 2 + 1]; if ((s === 0 || s === 16) && old && w?.win && uv[v * 2] < 900) uv[v * 2] -= (old & 63) / 10 - w.win[0] / 100;
      if (w?.win) win.set(w.win, v * 4); way[v * 2] = L; way[v * 2 + 1] = top; flags[v] = f; }
  }
  for (let v = 0; v < n; v++) bld[v * 2 + 1] = flags[v]; return { win, way, met };
}
