// Things of the map that wear another material on foot. The map makes and throws away hundreds of them on a train ride (tunnels, stations, labels):
// whatever has not been seen for a while gets its own material back and is forgotten, or this list would hold on to all of them.
/** plain(m): the material a thing had before, dress(m): what it wears on foot. */
export function createWear(plain, dress) {
  const worn = new Map(), strip = (o, t) => { if (o.material === t.now) o.material = t.was; o.layers.mask = t.mask; };
  return {
    /** Once per frame for everything seen; gives back what it wears now. */
    put(o, frame) {
      let t = worn.get(o); if (!t || o.material !== t.now) { if (!t) worn.set(o, (t = { mask: o.layers.mask, was: null, now: null, at: frame })); t.was = Array.isArray(o.material) ? o.material.map(plain) : plain(o.material); }
      t.at = frame; if (Array.isArray(t.was)) { t.now = o.material = t.was.map(dress); return t.now; } t.now = o.material = dress(t.was); o.layers.mask = t.now.transparent ? 2 : 1; return t.now;
    },
    /** Lets go of what has been out of sight for more than `age` frames. */
    sweep(frame, age = 240) { for (const [o, t] of worn) if (frame - t.at > age) { strip(o, t); worn.delete(o); } },
    clear() { for (const [o, t] of worn) strip(o, t); worn.clear(); }, get size() { return worn.size; },
  };
}
