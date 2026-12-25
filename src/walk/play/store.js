// What the player owns and has done. Kept in the browser between visits; nothing of it leaves the device.
const FRESH = () => ({ v: 1, cash: 12000 /* cents */, health: 100, bag: {}, worn: null, wear: [], owned: [], flags: {}, stats: {}, jobs: {} });
export function createStore({ emit = () => {}, key = 'nyc-play', box = globalThis.localStorage } = {}) {
  let S = FRESH(), dirty = 0; try { const o = JSON.parse(box?.getItem(key) || 'null'); if (o?.v === 1) S = { ...S, ...o }; if (!(S.health > 0)) S.health = 100; } catch { /* a broken save starts anew */ }
  const change = (what, data) => { dirty = 1; emit(what, data); }, int = (c) => Math.round(+c || 0);
  const api = {
    get data() { return S; }, get cash() { return S.cash; }, get health() { return S.health; }, get bag() { return S.bag; }, flags: null,
    /** Amounts are whole cents. Both say what for: it stands in the wallet's list. */
    earn(c, why = '') { c = int(c); if (c <= 0) return 0; S.cash += c; log(c, why); change('cash', { sum: c, why }); return c; },
    pay(c, why = '') { c = int(c); if (c < 0 || S.cash < c) return false; if (!c) return true; S.cash -= c; log(-c, why); change('cash', { sum: -c, why }); return true; },
    count: (id) => S.bag[id] || 0, has: (id, n = 1) => (S.bag[id] || 0) >= n,
    give(id, n = 1) { S.bag[id] = (S.bag[id] || 0) + n; change('bag', { id, n }); return S.bag[id]; },
    take(id, n = 1) { if (!api.has(id, n)) return false; if (!(S.bag[id] -= n)) delete S.bag[id]; change('bag', { id, n: -n }); return true; },
    hurt(n, why = '') { if (S.health <= 0 || !(n > 0)) return S.health; S.health = Math.max(0, S.health - n); change('health', { by: -n, why }); if (!S.health) emit('down', { why }); return S.health; },
    heal(n) { const was = S.health; S.health = Math.min(100, S.health + n); if (S.health !== was) change('health', { by: S.health - was, why: '' }); return S.health; },
    flag(k, v) { if (v === undefined) return S.flags[k]; S.flags[k] = v; dirty = 1; return v; }, add(k, n = 1) { dirty = 1; return (S.stats[k] = (S.stats[k] || 0) + n); }, touch() { dirty = 1; },
    save() { if (!dirty) return; dirty = 0; try { box?.setItem(key, JSON.stringify(S)); } catch { /* private window: it lasts as long as the page */ } },
    reset() { S = FRESH(); change('cash', { sum: 0, why: '' }); api.save(); },
  };
  function log(c, why) { (S.log ||= []).unshift([Date.now(), c, why]); if (S.log.length > 40) S.log.length = 40; }
  return api;
}
export const dollars = (c, sign = false) => { const a = Math.abs(c), s = a % 100 ? (a / 100).toFixed(2) : String(a / 100); return `${c < 0 ? '−' : sign ? '+' : ''}$${s.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`; };
