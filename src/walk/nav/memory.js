// What the directions remember on this device: saved places, the last goals, how fast this player gets on, and how much of the way shows on the ground. Nothing leaves the browser.
const KEY = 'nav', LINES = ['off', 'turns', 'full'];
export function createMemory(box = globalThis.localStorage) {
  let D = {}; try { D = JSON.parse(box?.getItem(KEY) || '{}') || {}; } catch { /* unreadable: start anew */ } if (typeof D !== 'object') D = {};
  const place = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.name ? { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, name: String(p.name).slice(0, 80), sub: String(p.sub || '').slice(0, 80), ...(p.r ? { r: p.r.slice(0, 12) } : {}) } : null, list = (l) => (Array.isArray(l) ? l.map(place).filter(Boolean) : []), same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 12;
  const M = { recent: list(D.recent), saved: list(D.saved), pace: D.pace > 1 && D.pace < 6 ? D.pace : 1.6, k: { car: 0.75, bike: 1, ...(D.k && typeof D.k === 'object' ? D.k : {}) }, line: LINES.includes(D.line) ? D.line : 'turns' };
  const save = () => { try { box?.setItem(KEY, JSON.stringify({ recent: M.recent, saved: M.saved, pace: +M.pace.toFixed(3), k: M.k, line: M.line })); } catch { /* full or forbidden */ } };
  return Object.assign(M, { save,
    went(p) { const q = place(p); if (!q || q.name === 'Dropped pin') return; M.recent = [q, ...M.recent.filter((o) => !same(o, q))].slice(0, 8); save(); },
    isSaved: (p) => M.saved.some((o) => same(o, p)), keep(p, on = !M.isSaved(p)) { const q = place(p); if (!q) return; M.saved = M.saved.filter((o) => !same(o, q)); if (on) M.saved = [q, ...M.saved].slice(0, 20); save(); } });
}
