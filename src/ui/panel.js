// The panel: search, station, train, bus, line and area cards. Views re-render once a second, but only touch the DOM when their text changed.
import { bulletSVG, label } from './bullets.js';
import { searchAddress } from './search.js';
import { morph } from './morph.js';
import { toLocal, toLngLat } from '../geo.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (i) => document.getElementById(i);
const clock = (t) => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const dist = (m) => (m < 160 ? `${Math.round((m * 3.281) / 50) * 50} ft` : `${(m / 1609.3).toFixed(1)} mi`);
export const isSBS = (id) => /\+$|SBS/.test(id);

export function createPanel(app) {
  const { net, bus, live, places, busStops, search, vehicles } = app;
  const el = { panel: $('panel'), q: $('q'), head: $('head'), hero: $('hero'), body: $('body'), card: $('card'), status: $('status'), clear: $('clear') };
  let view = { type: 'home' }, last = {}, show = null, results = null, qv = 0;
  const stack = [];
  const now = () => live.now();
  const mins = (t) => { const s = t - now(); return s < 30 ? '<span class="m now">now</span>' : `<span class="m">${Math.max(1, Math.round(s / 60))}<small>min</small></span>`; };
  const bl = (r, s) => bulletSVG(net, r, s);
  const buls = (rs, s = 22) => `<span class="buls">${rs.map((r) => bl(r, s)).join('')}</span>`;
  const pill = (id) => `<span class="pill${isSBS(id) ? ' sbs' : ''}">${esc(bus.route(id).n)}</span>`;
  const go = (v) => `data-go='${esc(JSON.stringify(v)).replace(/'/g, '&#39;')}'`;
  const head = (h1, sub, extra = '') => `<div class="top"><div><h1>${h1}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="x" data-act="back" aria-label="Close">✕</button></div>${extra}`;
  // destination sign: amber LED on newer trains and buses, printed roll sign on older trains
  const sign = (kind, badge, text, sub) => `<div class="dsign ${kind}"><button class="x" data-act="back" aria-label="Close">✕</button><div class="glass">${badge}<h1${text.length > 21 ? ' class="long"' : ''}>${esc(text)}</h1></div></div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
  const title = (h) => String(h || '').replace(/^(select bus( service)?|limited|ltd)\s+/i, '').toLowerCase().replace(/(^|[\s/-])\w/g, (c) => c.toUpperCase()).replace(/ Via /, ' via ');
  const complex = (id) => (net.complexes[net.stops[id].c] || [id]).filter((i) => net.stops[i].r.length);
  const running = (ids) => { const s = new Set(); for (const i of ids) for (const r of net.stops[i].r) s.add(r); return [...s].sort((a, b) => net.route(a).o - net.route(b).o); };
  const alertsHTML = (list) => list.map((a) => `<div class="alert"><b>${esc(a.type || 'Service notice')}</b>${a.description ? `<details><summary>${esc(a.header)}</summary>${esc(a.description)}</details>` : esc(a.header)}</div>`).join('');
  const sched = () => (live.status.subway === 'schedule' ? '<div class="note">Showing the regular timetable. The live MTA feed can’t be reached right now.</div>' : live.status.subway === 'error' ? '<div class="note">Trains can’t be shown right now: neither the live feed nor the timetable answers. Trying again by itself.</div>' : '');

  function near(x, y, max, n) {
    const by = new Map();
    for (const id in net.stops) { const s = net.stops[id]; if (!s.r.length) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < max && d < (by.get(s.c)?.d ?? Infinity)) by.set(s.c, { id, d }); }
    return [...by.values()].sort((a, b) => a.d - b.d).slice(0, n);
  }
  function nearBus(x, y, max, n) {
    const o = []; for (let i = 0; i < busStops.length; i++) { const s = busStops[i], d = Math.hypot(s[5] - x, s[6] - y); if (d < max) o.push({ i, d }); }
    return o.sort((a, b) => a.d - b.d).slice(0, n);
  }
  const until = (t) => { const s = t - now(); return s < 30 ? 'now' : Math.max(1, Math.round(s / 60)); };
  function stationRow(id, d) {
    const ids = complex(id), seen = new Map();
    for (const a of live.arrivals(ids, 80)) { if (a.last || a.t < now() - 10) continue; const l = seen.get(a.trip.route) || []; if (l.length < 2) l.push(until(a.t)); seen.set(a.trip.route, l); }
    const next = [...seen].slice(0, 4);
    return `<button class="row st" ${go({ type: 'station', id })}><span class="g"><span class="t">${esc(net.stops[id].n)}${d != null ? `<small>${dist(d)}</small>` : ''}</span><span class="nx">${next.length ? next.map(([r, l]) => `<span>${bl(r, 20)}<b>${l.join(', ')}</b></span>`).join('') : `${buls(running(ids), 20)}`}</span></span></button>`;
  }
  const areaHTML = (x, y) => {
    const st = near(x, y, 1600, 6), bs = nearBus(x, y, 450, 6);
    return `<h2>Stations nearby</h2>${st.map((s) => stationRow(s.id, s.d)).join('') || '<div class="note">No subway station within a mile.</div>'}<h2>Bus stops nearby</h2>${bs.map((b) => busStopRow(b.i, b.d)).join('') || '<div class="note">No bus stop within a few blocks.</div>'}`;
  };
  const busStopRow = (i, d) => { const s = busStops[i]; return `<button class="row" ${go({ type: 'busstop', i })}><span class="g"><span class="t">${esc(s[1])}</span><span class="s">${s[4].slice(0, 6).map((r) => esc(bus.route(bus.order[r]).n)).join(', ')}</span></span>${d != null ? `<span class="m"><small>${dist(d)}</small></span>` : ''}</button>`; };

  const V = {
    home() {
      const c = app.focusPoint(); const [x, y] = toLocal(...c.at);
      const lines = Object.keys(net.routes).filter((r) => !/X$/.test(r)).sort((a, b) => net.route(a).o - net.route(b).o);
      const cap = { GS: '42 St', FS: 'Franklin', H: 'Rockaway' };
      return { head: '', body: `<h2>${c.me ? 'Closest to you' : 'Stations here'}<small>minutes</small></h2>${near(x, y, 4000, 4).map((s) => stationRow(s.id, s.d)).join('')}<h2>Lines</h2><div class="grid">${lines.map((r) => `<button ${go({ type: 'line', id: r })} aria-label="${cap[r] || label(r)} line">${bl(r, 34)}${cap[r] ? `<small>${cap[r]}</small>` : ''}</button>`).join('')}</div>` };
    },
    results() {
      const f = (r) => r.type === 'line' ? `<button class="row" ${go({ type: 'line', id: r.id })}>${bl(r.id, 28)}<span class="g"><span class="t">${esc(r.name)}</span><span class="s">${esc(r.sub)}</span></span></button>`
        : r.type === 'station' ? stationRow(r.id) : r.type === 'busroute' ? `<button class="row" ${go({ type: 'busroute', id: r.id })}>${pill(r.id)}<span class="g"><span class="t">${esc(r.sub || r.name)}</span></span></button>`
        : r.type === 'busstop' ? busStopRow(r.id) : r.type === 'point' ? `<button class="row" ${go({ type: 'area', name: r.name, lng: r.lng, lat: r.lat })}><span class="g"><span class="t">${esc(r.name)}</span><span class="s">${esc(r.sub)}</span></span></button>`
        : `<button class="row" ${go({ type: 'area', name: r.name, lng: places[r.id][2], lat: places[r.id][3], wide: /hood|borough/i.test(r.sub) })}><span class="g"><span class="t">${esc(r.name)}</span><span class="s">${esc(r.sub)}</span></span></button>`;
      return { head: '', body: results.length ? results.map(f).join('') : '<div class="note">Nothing found. Try a station name, a line letter, a bus number like M15, or a neighborhood.</div>' };
    },
    station({ id }) {
      const s = net.stops[id], ids = complex(id), arr = live.arrivals(ids, 200).filter((a) => a.t > now() - 20);
      // one group per platform sign, the way the MTA labels them ("Uptown & The Bronx", "Queens")
      let h = ''; const groups = new Map();
      for (const d of 'NS') for (const i of ids) {
        const q = net.stops[i], name = q.dl ? q.dl[d] : q.h[d][0] && `Toward ${q.h[d][0]}`; if (!name || !net.next[d].has(i) && !q.h[d].length) continue;
        const k = name; if (!groups.has(k)) groups.set(k, { name, at: [], list: [] }); groups.get(k).at.push([i, d]);
      }
      for (const a of arr) if (!a.last) for (const g of groups.values()) if (g.at.some(([i, d]) => i === a.stop && d === a.trip.dir)) { g.list.push(a); break; }
      for (const g of groups.values()) {
        h += `<h2 class="dir">${esc(g.name)}</h2>`;
        h += g.list.slice(0, view.more ? 30 : 4).map((a) => { const on = live.trains.has(a.trip.id); return `<button class="row clk" ${on ? go({ type: 'train', id: a.trip.id }) : 'disabled'}>${bl(a.trip.route, 30)}<span class="g"><span class="t">${esc(net.stops[a.dest].n)}</span><span class="s">${clock(a.t)}${on ? (a.away ? `, ${a.away} stop${a.away > 1 ? 's' : ''} away` : ', next stop') : ', not departed yet'}</span></span>${mins(a.t)}</button>`; }).join('') || '<div class="note">No trains listed in this direction.</div>';
        const p = g.at.find(([i, d]) => net.next[d].has(i)); if (p) h += `<div class="acts"><button data-act="platform" data-s="${p[0]}" data-d="${p[1]}">Stand on this platform</button></div>`;
      }
      const [x, y] = [s.x, s.y], bs = nearBus(x, y, 350, 4), al = live.activeAlerts(null, id);
      const out = s.st ? s.st !== 'u' : s.z > -2, c = net.route(s.r[0]).c;
      return { head: `<div class="wall${out ? ' el' : ''}" style="--c:${c}"><button class="x" data-act="back" aria-label="Close">✕</button><h1${s.n.length > 20 ? ' class="long"' : ''}>${esc(s.n)}</h1></div><div class="buls sign2">${running(ids).map((r) => `<button ${go({ type: 'line', id: r })}>${bl(r, 28)}</button>`).join('')}${s.b ? `<span>${esc(s.b)}${s.ada ? ', accessible' : ''}</span>` : ''}</div>`,
        body: sched() + h + (arr.length > 8 && !view.more ? '<div class="acts"><button data-act="more">Show later trains</button></div>' : '') + (bs.length ? `<h2>Buses here</h2>${bs.map((b) => busStopRow(b.i, b.d)).join('')}` : '') + (al.length ? `<h2>Notices</h2>${alertsHTML(al)}` : '') };
    },
    train({ id }) {
      const t = live.trains.get(id); if (!t) return { head: head('Train finished its run', ''), body: '<div class="note">This train is no longer in the MTA’s feed.</div>' };
      const n = now(), rem = t.remaining(n), w = t.where(n), r = net.route(t.route), info = vehicles.classInfo(t), dest = net.stops[t.last].n;
      const prev = t.path.ids[w.i - 1]; const where = w.at ? `At ${net.stops[rem[0].id].n}` : `Next stop ${net.stops[rem[0].id].n}`;
      const li = rem.map((s, i) => `<button class="row" ${go({ type: 'station', id: s.id })}>${i === 0 && w.at ? `` : ''}<span class="g"><span class="t">${esc(net.stops[s.id].n)}</span></span>${s.at ? '<span class="m now">here</span>' : mins(s.arr)}</button>`).join('');
      return { hero: { cls: info.cls, route: t.route, dest }, head: sign(/^R(46|62|62A|68|68A)$/.test(info.cls) ? 'roll' : 'led', bl(t.route, 36), dest, `${esc(where)}${t.source === 'schedule' ? ', by timetable' : ''}`),
        body: `<div class="acts"><button data-act="follow" aria-pressed="${app.following?.id === id}">${app.following?.id === id ? 'Following' : 'Follow this train'}</button><button data-act="ride">Ride up front</button></div>
        <div class="note"><b>${esc(info.name)}</b> ${esc(info.text)}</div><h2>Stops ahead</h2><div class="tl" style="--c:${r.c}">${prev && !w.at ? `<button class="row past" ${go({ type: 'station', id: prev })}><span class="g"><span class="t">${esc(net.stops[prev].n)}</span></span></button>` : ''}${li}</div>${alertsHTML(live.activeAlerts(t.route).slice(0, 4))}` };
    },
    line({ id }) {
      const r = net.route(id), on = [...live.trains.values()].filter((t) => t.route.replace(/X$/, '') === id.replace(/X$/, '')), al = live.activeAlerts(id), d = view.dir || 'S';
      const pats = net.byRoute[id]?.[d] || [], main = pats.length ? [...pats].sort((a, b) => b.n * b.s.length - a.n * a.s.length)[0].s : [];
      const at = {}; for (const t of on) if (t.dir === d) { const w = t.where(now()); (at[t.path.ids[w.i]] ||= []).push(t); }
      const end = (q) => esc((net.byRoute[id]?.[q]?.[0]?.h) || '');
      return { head: `<div class="band" style="--c:${r.c}"></div>` + head(`${bl(id, 40)}<span>${esc(r.l)}</span>`, `${on.length} train${on.length === 1 ? '' : 's'} running${live.status.subway === 'live' ? ' now' : ' by timetable'}`), body: `${alertsHTML(al.slice(0, 6))}<div class="acts"><button data-act="dir" data-d="N" aria-pressed="${d === 'N'}">To ${end('N')}</button><button data-act="dir" data-d="S" aria-pressed="${d === 'S'}">To ${end('S')}</button></div>
        <div class="tl" style="--c:${r.c}">${main.map((s) => `<button class="row" ${go({ type: 'station', id: s })}><span class="g"><span class="t">${esc(net.stops[s].n)}</span></span>${(at[s] || []).slice(0, 2).map((t) => `<span class="m" ><small>${t.where(now()).at ? 'train here' : 'train coming'}</small></span>`).join('')}</button>`).join('')}</div>` };
    },
    busroute({ id }) {
      const r = bus.route(id), on = [...bus.map.values()].filter((b) => b.route === id), sh = bus.loadShape(id).list, heads = sh ? [...new Set(sh.map((s) => s.h))].slice(0, 4) : [];
      return { head: sign('led bus', `<b>${esc(r.n)}</b>`, r.l, esc(r.d)), body: live.status.bus === 'live' ? `<h2>${on.length} bus${on.length === 1 ? '' : 'es'} on the road</h2>${on.map((b) => `<button class="row" ${go({ type: 'bus', id: b.id })}>${pill(id)}<span class="g"><span class="t">${esc(app.busDest(b))}</span><span class="s">Bus ${esc(b.id.split('_').pop())}${b.nextStop && app.stopById(b.nextStop) ? `, near ${esc(app.stopById(b.nextStop)[1])}` : ''}</span></span></button>`).join('')}` : `<h2>Runs to</h2>${heads.map((h) => `<div class="row"><span class="t">${esc(title(h))}</span></div>`).join('')}${busNote()}` };
    },
    bus({ id }) {
      const b = bus.map.get(id); if (!b) return { head: head('Bus out of service', ''), body: '<div class="note">This bus is no longer in the MTA’s feed.</div>' };
      const info = vehicles.busInfo(b), tr = live.busTrips?.byTrip.get(b.tripId), n = now(); live.loadBusTrips();
      const li = tr ? tr.stops.filter((s) => (s.arr || s.dep) > n - 30).slice(0, 12).map((s) => { const q = app.stopById(s.stop); return q ? `<button class="row" ${go({ type: 'busstop', i: q.i })}><span class="g"><span class="t">${esc(q[1])}</span></span>${mins(s.arr || s.dep)}</button>` : ''; }).join('') : '';
      return { hero: { busModel: info.key, route: b.route, dest: app.busDest(b) }, head: sign('led bus', `<b>${esc(bus.route(b.route).n)}</b>`, app.busDest(b), `Bus ${esc(id.split('_').pop())}, updated ${Math.max(0, Math.round(n - b.ft))} s ago`),
        body: `<div class="acts"><button data-act="follow" aria-pressed="${app.following?.id === id}">${app.following?.id === id ? 'Following' : 'Follow this bus'}</button></div><div class="note"><b>${esc(info.name)}</b> ${esc(info.text)}</div>${li ? `<h2>Stops ahead</h2><div class="tl" style="--c:${isSBS(b.route) ? '#0f8fc7' : '#1b4fa0'}">${li}</div>` : ''}` };
    },
    busstop({ i }) {
      const s = busStops[i], n = now(); live.loadBusTrips(); const l = (live.busTrips?.byStop.get(s[0]) || []).filter((a) => a.at > n - 30).sort((a, b) => a.at - b.at).slice(0, 14);
      const body = live.busTrips ? l.map((a) => { const v = a.t.vehicleId, on = v && bus.map.has(v), r = a.t.trip.routeId; return `<button class="row" ${on ? go({ type: 'bus', id: v }) : ''}>${pill(r)}<span class="g"><span class="t">${esc(on ? app.busDest(bus.map.get(v)) : bus.route(r).l)}</span><span class="s">${clock(a.at)}</span></span>${mins(a.at)}</button>`; }).join('') || '<div class="note">No buses predicted here in the MTA feed right now.</div>' : live.busTripsFailed ? busNote() : '<div class="note">Getting arrival times…</div>';
      return { head: head(esc(s[1]), `Bus stop ${s[0]}`, `<div class="buls">${s[4].map((r) => `<button style="padding:0" ${go({ type: 'busroute', id: bus.order[r] })}>${pill(bus.order[r])}</button>`).join('')}</div>`), body: `<h2>Next buses</h2>${body}<h2>Subway nearby</h2>${near(s[5], s[6], 1200, 3).map((q) => stationRow(q.id, q.d)).join('') || '<div class="note">No station within walking distance.</div>'}` };
    },
    area({ name, lng, lat }) { const [x, y] = toLocal(lng, lat); return { head: head(esc(name || 'This spot'), ''), body: sched() + areaHTML(x, y) }; },
  };
  const busNote = () => (live.status.bus === 'off' ? `<div class="note">${live.status.busReason === 'none' ? 'Live buses are not connected yet.' : 'The MTA’s bus feed can’t be reached right now.'}</div>` : '');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  function set(k, node, html, fresh) { if (last[k] === html) return; last[k] = html; if (fresh) node.innerHTML = html; else morph(node, html); }
  let shown = null, grow = null;
  function render() {
    if (el.body.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const v = results && qv ? V.results() : V[view.type](view);
    const key = results && qv ? 'results' : view, fresh = key !== shown, wide = !mobile.matches && !calm.matches, h0 = fresh && wide ? el.panel.offsetHeight : 0; shown = key;
    set('head', el.head, v.head, fresh); set('body', el.body, v.body, fresh);
    const hk = v.hero ? JSON.stringify(v.hero) : '';
    if (hk !== last.hero) { last.hero = hk; el.hero.hidden = !v.hero; if (v.hero) { try { if (!show) show = app.makeShowcase(el.hero, v.hero); else show.setVehicle(v.hero); show.resize?.(); } catch (e) { console.warn(e); el.hero.hidden = true; } } }
    if (fresh && !calm.matches && key !== 'results') {
      for (const n of [el.head, el.body]) n.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (wide) { grow?.cancel(); const h1 = el.panel.offsetHeight; if (Math.abs(h1 - h0) > 2) grow = el.panel.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    }
  }
  function status() {
    const s = live.status, n = now(), bits = []; const age = Math.max(0, Math.round(n - s.subwayTs));
    if (s.subway === 'live') bits.push(`<span><i class="d${age > 90 || s.failed.length ? ' w' : ''}"></i><b>${live.trains.size}</b> trains live, ${age} s old</span>`);
    else if (s.subway === 'schedule') bits.push(`<span><i class="d w"></i><b>${live.trains.size}</b> trains by timetable, not live</span>`); else bits.push('<span><i class="d w"></i>Connecting to the MTA</span>');
    if (s.bus === 'live') bits.push(`<span><i class="d"></i><b>${bus.map.size.toLocaleString('en-US')}</b> buses live</span>`); else if (s.bus === 'off' && s.busReason !== 'none') bits.push('<span><i class="d b"></i>Buses offline</span>');
    set('status', el.status, bits.join(''));
  }
  function open(v, { push = true, fly = true } = {}) {
    if (push && view.type !== 'home') stack.push(view); view = v; if (v.type === 'home') stack.length = 0;
    results = null; qv = 0; el.q.value = ''; el.clear.hidden = true; el.q.blur(); el.card.scrollTop = 0; render(); if (v.type !== 'home') snap(1, true); app.onView(v, fly);
    const h = v.type === 'home' ? '' : v.type === 'station' ? `#station=${v.id}` : v.type === 'line' ? `#line=${v.id}` : v.type === 'busroute' ? `#bus=${v.id}` : v.type === 'busstop' ? `#stop=${busStops[v.i][0]}` : null;
    if (h !== null) history.replaceState(null, '', location.pathname + location.search + h);
  }
  // ---- bottom sheet on phones
  let level = 0; const mobile = matchMedia('(max-width:760px)');
  const H = () => el.panel.offsetHeight; const ys = () => [H() - 128 - parseFloat(getComputedStyle(document.body).getPropertyValue('--none') || 0), H() - Math.min(innerHeight * 0.52, H()), 0];
  function snap(l, still) { level = l; if (mobile.matches) { el.panel.style.setProperty('--y', `${ys()[l]}px`); el.card.style.paddingBottom = `calc(${ys()[l]}px + 24px)`; } else el.card.style.paddingBottom = ''; app.setPadding(mobile.matches ? (l === 1 ? innerHeight * 0.5 : 120) : 0, mobile.matches ? 0 : 396, still); }
  { let y0 = null, s0 = 0, moved = 0, t0 = 0;
    const down = (e) => { if (!mobile.matches || (e.target.closest('#card') && !(level < 2)) || e.target.closest('input')) return; y0 = e.clientY; s0 = ys()[level]; moved = 0; t0 = e.timeStamp; };
    const move = (e) => { if (y0 == null) return; const d = e.clientY - y0; if (Math.abs(d) > 6 && !moved) { moved = 1; el.panel.classList.add('drag'); el.panel.setPointerCapture(e.pointerId); } if (moved) { moved = d; el.panel.style.setProperty('--y', `${Math.max(0, Math.min(ys()[0], s0 + d))}px`); } };
    const up = (e) => { if (y0 == null) return; y0 = null; el.panel.classList.remove('drag'); if (!moved) return; const v = moved / Math.max(1, e.timeStamp - t0), y = s0 + moved + v * 160, a = ys(); let b = 0; a.forEach((q, i) => { if (Math.abs(q - y) < Math.abs(a[b] - y)) b = i; }); snap(b); el.panel.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true }); setTimeout(() => el.panel.dispatchEvent(new MouseEvent('click')), 0); };
    el.panel.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    $('grip').addEventListener('click', () => snap(level === 2 ? 0 : level + 1)); addEventListener('resize', () => snap(level)); }
  // ---- events
  el.panel.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'); if (g) return open(JSON.parse(g.dataset.go));
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') { app.follow(null); const p = stack.pop(); view = { type: 'home' }; open(p || { type: 'home' }, { push: false, fly: !!p && p.type !== 'home' }); }
    else if (a === 'follow') { app.follow(app.following ? null : view); render(); } else if (a === 'ride') app.ride({ id: view.id, mode: 'cab' }); else if (a === 'platform') { const q = e.target.closest('[data-s]').dataset; app.ride({ stop: { id: q.s, dir: q.d } }); } else if (a === 'more') { view.more = true; render(); } else if (a === 'dir') { view.dir = e.target.closest('[data-d]').dataset.d; render(); }
  });
  el.panel.addEventListener('submit', (e) => { e.preventDefault(); el.body.querySelector('[data-go]')?.click(); });
  let deb; el.q.addEventListener('input', () => {
    const q = el.q.value.trim(); el.clear.hidden = !el.q.value; qv++; const my = qv; if (!q) { results = null; qv = 0; return render(); }
    results = search(q); render(); clearTimeout(deb);
    if (q.length > 4 && /\d/.test(q) && /[a-z]{2}/i.test(q)) deb = setTimeout(async () => { const a = await searchAddress(q); if (my === qv && a.length) { results = [...results.slice(0, 8), ...a]; render(); } }, 300);
  });
  el.q.addEventListener('focus', () => snap(2)); el.clear.addEventListener('click', () => { el.q.value = ''; el.q.dispatchEvent(new Event('input')); el.q.focus(); });
  addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== el.q) { e.preventDefault(); el.q.focus(); } if (e.key === 'Escape') { if (el.q.value) el.clear.click(); else el.head.querySelector('[data-act=back]')?.click(); } });
  const covered = () => document.hidden || document.body.classList.contains('walking') || document.body.classList.contains('riding'); // on foot and in a train nobody sees the panel. It was written anew every second all the same, 20 to 40 ms each time: a picture or two lost, every second
  let stale = false; const again = () => { if (covered()) { stale = true; return; } stale = false; status(); render(); }; setInterval(again, 1000); new MutationObserver(() => { if (stale && !covered()) again(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  for (const k of ['subway', 'bus', 'bustrips', 'alerts']) live.addEventListener(k, again);
  return { open, render, status, snap, get view() { return view; } };
}
