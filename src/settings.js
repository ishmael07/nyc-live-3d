// What a visitor can switch: said once, kept in one place (localStorage `settings`), shown on one page (Settings on the phone in the walk). Say it where it belongs and ask for it there; nobody touches walk/phone.js.
//
//   settings.register({ key: 'hills', label: 'Hills', kind: 'switch', default: true, group: 'The city' });
//   settings.register({ key: 'shake', label: 'Camera moves', kind: 'choice', default: 'some', options: [['none', 'None'], ['some', 'Some'], ['full', 'Full']], group: 'Feel', note: 'How much the picture shakes when something hits.' });
//   settings.register({ key: 'fov', label: 'Field of view', kind: 'range', default: 70, options: { min: 60, max: 90, step: 1 }, group: 'Feel' });   default may also be a function: () => (low ? 60 : 70)
//   settings.get('hills')            what holds now;  settings.set('hills', false): changes and keeps it
//   settings.on('hills', (v) => {})  at every change, not at the start; gives back what ends it
//   settings.register({ ..., get: () => year.choice.season, set: (v) => year.set({ season: v }) })   for what another file keeps already (year.js, daytime.js): shown here, kept there; tell of changes with on() of that file
// Only what somebody has chosen is kept, so a default may change later. A kept choice that is no longer among the options counts as none. Registering a key again replaces it (another walk).
// The older switches (sound, voices, minimap, look, you, graphics) stay in phone.js with their own stores and stand above these on the same page.
const KEY = 'settings', KINDS = ['switch', 'choice', 'range'], esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function createSettings({ store = null } = {}) {
  const items = new Map(), heard = new Map(); let kept = {}; try { const k = JSON.parse(store?.getItem(KEY) || '{}'); if (k && typeof k === 'object' && !Array.isArray(k)) kept = k; } catch { /* not ours */ }
  const fits = (o, v) => (o.kind === 'switch' ? typeof v === 'boolean' : o.kind === 'choice' ? o.options.some(([q]) => q === v) : Number.isFinite(v) && v >= o.options.min && v <= o.options.max), first = (o) => (typeof o.default === 'function' ? o.default() : o.default);
  const api = {
    register(o) {
      if (!o.key || !KINDS.includes(o.kind) || (o.kind === 'choice' && !o.options?.length) || (o.kind === 'range' && !(o.options?.max > o.options?.min))) throw new Error(`settings: ${o.key} is not complete`); items.set(o.key, { group: '', ...o }); return api.get(o.key);
    },
    get(key) { const o = items.get(key); if (!o) return undefined; if (o.get) return o.get(); return Object.hasOwn(kept, key) && fits(o, kept[key]) ? kept[key] : first(o); },
    set(key, v) { const o = items.get(key); if (!o || !fits(o, v) || v === api.get(key)) return false; if (o.set) o.set(v); else { kept[key] = v; try { store?.setItem(KEY, JSON.stringify(kept)); } catch { /* a private window */ } } for (const f of heard.get(key) || []) f(v); return true; },
    on(key, f) { if (!heard.has(key)) heard.set(key, new Set()); heard.get(key).add(f); return () => heard.get(key).delete(f); },
    /** All that is registered, group by group in the order they came. */
    get list() { const g = new Map(); for (const o of items.values()) { if (!g.has(o.group)) g.set(o.group, []); g.get(o.group).push(o); } return [...g.values()].flat(); },
    /** The rows for the page of the phone, in its words of HTML; nothing registered: nothing. */
    html() {
      let g = null; return api.list.map((o) => { const v = api.get(o.key), k = `data-set="${esc(o.key)}"`, note = o.note ? `<small>${esc(o.note)}</small>` : '', head = o.group !== g && o.group ? `<h3>${esc(o.group)}</h3>` : ''; g = o.group;
        if (o.kind === 'switch') return `${head}<label${note ? ' class="col"' : ''}><span>${esc(o.label)}</span><input type="checkbox" role="switch" ${k} ${v ? 'checked' : ''}>${note}</label>`;
        if (o.kind === 'range') return `${head}<label class="col"><span>${esc(o.label)}</span><input type="range" min="${o.options.min}" max="${o.options.max}" step="${o.options.step || 'any'}" value="${v}" ${k}>${note}</label>`;
        return `${head}<div class="col" role="group" aria-label="${esc(o.label)}"><span>${esc(o.label)}</span><div class="seg${o.options.length > 3 ? ' wrap' : ''}">${o.options.map(([q, t], i) => `<button ${k} data-n="${i}" aria-pressed="${q === v}">${esc(t)}</button>`).join('')}</div>${note}</div>`; }).join('');
    },
    /** A click or a change on that page. → true when it was one of these rows, so that the page leaves it alone. */
    touched(e) {
      const t = e.target?.closest?.('[data-set]') || e.target, key = t?.dataset?.set, o = items.get(key); if (!o) return false; if (o.kind !== 'choice') { if (e.type === 'change') api.set(key, o.kind === 'switch' ? !!t.checked : +t.value); return true; }
      if (e.type === 'click') { api.set(key, o.options[+t.dataset.n]?.[0]); const v = api.get(key); for (const b of t.parentElement.children) b.setAttribute('aria-pressed', o.options[+b.dataset.n]?.[0] === v); } return true;
    },
  };
  return api;
}
const box = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export const settings = createSettings({ store: box() });
