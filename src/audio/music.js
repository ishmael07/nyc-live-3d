// Real music: Spotify, and the songs on this device. Both sit on the dial of the radio next to the stations of the city, in the car as well as out of the phone when you walk.
// Spotify plays in its own small window (their rules: it is never covered or cut), which waits in the Music program of the phone. Nothing of theirs is loaded before somebody opens that program or chooses Spotify.
const KEY = 'walk-music', API = 'https://open.spotify.com/embed/iframe-api/v1', WHAT = { playlist: 'Playlist', album: 'Album', track: 'Song', artist: 'Artist', show: 'Podcast', episode: 'Episode' };
/** To begin with: playlists of Spotify's own. */
export const FIRST = [['37i9dQZF1DXcBWIGoYBM5M', 'Today’s Top Hits'], ['37i9dQZF1DX0XUsuxWHRQd', 'RapCaviar'], ['37i9dQZF1DX10zKzsJ2jva', 'Viva Latino'], ['37i9dQZF1DX4dyzvuaRJ0n', 'mint'], ['37i9dQZF1DWXRqgorJj26U', 'Rock Classics'], ['37i9dQZF1DWWQRwui0ExPn', 'lofi beats'], ['37i9dQZF1DX0SM0LYsmbMT', 'Jazz Vibes'], ['37i9dQZF1DX1lVhptIYRda', 'Hot Country']].map(([id, name]) => ({ uri: `spotify:playlist:${id}`, name, own: false }));
/** What somebody pasted, as Spotify calls it: a link out of the browser or the app, or a spotify: address. '' when it is neither. */
export function uriOf(text) { const m = /(?:^|\s|\/\/)(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/.exec(String(text || '')); return m ? `spotify:${m[1]}:${m[2]}` : ''; }
export const linkOf = (uri) => `https://open.spotify.com/${uri.split(':').slice(1).join('/')}`, kindOf = (uri) => WHAT[uri.split(':')[1]] || 'Spotify';
/** The name of a song and who plays it, out of the name of its file. */
export function songOf(file) { const s = String(file || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-.)]\s*/, '').replace(/\s+/g, ' ').trim(), k = s.indexOf(' - '); return k > 0 ? { band: s.slice(0, k).trim(), title: s.slice(k + 3).trim() } : { band: '', title: s || 'Song' }; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
let spotify = null; // their part of the page, once it is there

/** wake(): somebody wants to hear something while the sound of the page is off. changed(): a song, its name or whether it plays is another. choose(id): the dial shall stand on this one, '' off. */
export function createMusic({ walk, changed = () => {}, choose = () => {}, note = () => {}, wake = () => {}, doc = globalThis.document, store = globalThis.localStorage } = {}) {
  let mem = {}; try { mem = JSON.parse(store.getItem(KEY)) || {}; } catch { /* a private window */ } const save = () => { try { store.setItem(KEY, JSON.stringify(mem)); } catch { /* fine */ } };
  const list = [...(mem.list || []).filter((q) => q && uriOf(q.uri)), ...FIRST]; let on = '', held = false;
  // ---- Spotify
  const sp = { box: null, pane: null, ctl: null, uri: '', want: false, playing: false, at: 0, long: 0, song: '', track: '', state: '', busy: 0, slot: null }, names = new Map();
  function load() {
    if (sp.state) return; sp.state = 'coming'; sp.box = doc.createElement('div'); sp.box.className = 'mu-spot'; sp.pane = doc.createElement('div'); sp.box.append(sp.pane); (walk.el || doc.body).append(sp.box);
    const fail = () => { if (sp.ctl) return; sp.state = 'away'; changed(); if (on === 'spotify') note('Spotify cannot be reached from here'); }; const ready = (api) => { spotify = api; if (sp.state !== 'coming') return; sp.state = 'here'; api.createController(sp.pane, { uri: sp.uri || list[0].uri, width: '100%', height: '100%', theme: 'dark' }, (c) => {
      sp.ctl = c; c.addListener('ready', () => { sp.state = 'ready'; if (sp.want && !held) c.play(); changed(); });
      c.addListener('playback_update', ({ data = {} }) => { const was = sp.playing, t = data.playingURI || ''; if (held && !data.isPaused) { c.pause(); if (!was) note('Turn the sound on with N to listen'); return; } sp.playing = !data.isPaused; sp.at = (data.position || 0) / 1000; sp.long = (data.duration || 0) / 1000; if (t && t !== sp.track) { sp.track = t; sp.song = ''; title(t).then((n) => { if (sp.track === t && n) { sp.song = n; changed(); } }); } if (was === sp.playing) return; if (sp.playing && on !== 'spotify') { sp.want = true; choose('spotify'); /* somebody pressed the button in their window */ } else if (!held && on === 'spotify' && sp.at > 0) sp.want = sp.playing; changed(); });
    }); changed(); }; if (spotify) { ready(spotify); return; } globalThis.onSpotifyIframeApiReady = ready;
    const s = doc.createElement('script'); s.src = API; s.async = true; s.onerror = () => { s.remove(); fail(); }; doc.head.append(s); setTimeout(fail, 15000)?.unref?.();
  }
  const play = (again) => (again && sp.at > 0 && sp.ctl?.resume ? sp.ctl.resume() : sp.ctl?.play());
  /** What a playlist or a song is called, asked of Spotify once. */
  async function title(uri) { if (names.has(uri)) return names.get(uri); let n = ''; try { const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(linkOf(uri))}`); if (r.ok) n = (await r.json()).title || ''; } catch { /* then without */ } if (n) names.set(uri, n); return n; }
  function put(uri, go = true) { load(); const other = sp.uri !== uri; sp.uri = uri; mem.uri = uri; save(); if (other) { sp.track = sp.song = ''; sp.at = sp.long = 0; sp.ctl?.loadUri(uri); } sp.want = go; if (go && !held) play(!other); }
  // ---- songs of one's own
  const own = { L: [], i: 0, el: null, url: '', node: null, G: null, hp: null, lp: null, duck: null, g: null };
  function wire(G) { if (!G || own.G === G) return; try { own.node?.disconnect(); own.g?.disconnect(); } catch { /* the device went first */ } const { ctx } = G; if (!own.el || own.ctx !== ctx) { const was = own.el, at = was?.currentTime || 0; if (was) { was.onended = null; was.pause(); } own.el = new Audio(); own.el.preload = 'auto'; own.el.onended = () => step(1); own.el.onerror = () => { if (own.url && own.el.src) { note('This song cannot be played here'); if (own.L.length > 1) step(1); } }; own.node = ctx.createMediaElementSource(own.el); own.ctx = ctx; if (own.url) { own.el.src = own.url; own.el.currentTime = at; if (on === 'mine' && !held) own.el.play().catch(() => {}); } }
    own.G = G; own.hp = ctx.createBiquadFilter(); own.lp = ctx.createBiquadFilter(); own.duck = ctx.createGain(); own.g = ctx.createGain(); own.hp.type = 'highpass'; own.lp.type = 'lowpass'; own.hp.frequency.value = 30; own.lp.frequency.value = 16000; own.hp.Q.value = own.lp.Q.value = 0.6; own.node.connect(own.hp).connect(own.lp).connect(own.duck).connect(own.g).connect(G.G.radio); }
  function song(i, go = true) { if (!own.L.length) return; own.i = (i + own.L.length) % own.L.length; if (own.url) URL.revokeObjectURL(own.url); own.url = URL.createObjectURL(own.L[own.i].file); if (own.el) { own.el.src = own.url; if (go && !held) own.el.play().catch(() => {}); } changed(); }
  const step = (d) => { if (on === 'mine') song(own.i + d); };
  function files(F) { const L = [...F].filter((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i.test(f.name)); if (!L.length) { if (F.length) note('No songs among these files'); return 0; } own.L = L.map((file) => ({ file, ...songOf(file.name) })); own.i = 0; song(0, false); return L.length; }

  const entry = { spotify: { id: 'spotify', name: 'Spotify', freq: '', color: '#1db954' }, mine: { id: 'mine', name: 'My music', freq: '', color: '#3d8fd1' } };
  const api = {
    /** What the dial has besides the stations: Spotify once it was used, the songs once there are some. */
    get dial() { return [mem.uri && sp.state !== 'away' && 'spotify', own.L.length && 'mine'].filter(Boolean); },
    entry(id) { const e = entry[id]; if (e) e.what = id === 'spotify' ? list.find((q) => q.uri === (sp.uri || mem.uri))?.name || 'Your music' : own.L[own.i]?.title || 'Your songs'; return e || null; }, has: (id) => id in entry, get on() { return on; }, list, own, get state() { return sp.state; },
    /** What plays just now, like a piece of a station. */
    get now() { if (on === 'mine') { const s = own.L[own.i]; return s ? { title: s.title, band: s.band } : null; } return on === 'spotify' && sp.song ? { title: sp.song, band: '' } : null; },
    get playing() { return on === 'spotify' ? sp.playing : on === 'mine' ? !!own.el && !own.el.paused : false; },
    start(id, G) { if (on && on !== id) api.stop(); on = id; if (id === 'spotify') put(sp.uri || mem.uri || list[0].uri); else { wire(G); if (!own.url) song(own.i); else if (!held) own.el?.play().catch(() => {}); } },
    stop() { if (on === 'spotify') { sp.want = false; if (sp.playing || sp.state !== 'ready') sp.ctl?.pause(); } else own.el?.pause(); on = ''; },
    /** The sound of the page is off: so is this, and it comes back with it. */
    hold(v) { if (held === v) return; held = v; if (!on) return; if (on === 'spotify') { if (v) { if (sp.want || sp.playing) sp.ctl?.pause(); } else if (sp.want) play(true); } else if (own.el) { if (v) own.el.pause(); else own.el.play().catch(() => {}); } },
    /** How the songs sound: speaker: [lowest tone, highest, loudness] of radio.js. Spotify cannot be changed from outside. */
    sound(G, [h, l, v], duck = 1) { if (on !== 'mine') return; wire(G); if (!own.g) return; const t = G.ctx.currentTime; own.hp.frequency.setTargetAtTime(h, t, 0.12); own.lp.frequency.setTargetAtTime(l, t, 0.12); own.g.gain.setTargetAtTime(v * 0.9, t, 0.12); own.duck.gain.setTargetAtTime(duck, t, 0.2); },
    /** Their window lies over the place kept for it in the phone, and out of the way otherwise; the keys belong to the city again as soon as the phone is away. */
    place() { const b = sp.box; if (!b) return; const s = sp.slot?.isConnected && walk.phone?.on ? sp.slot.getBoundingClientRect() : null, key = s ? `${Math.round(s.left)},${Math.round(s.top)},${Math.round(s.width)},${Math.round(s.height)}` : ''; if (key !== b.at) { b.at = key; b.classList.toggle('on', !!s); if (s) Object.assign(b.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${s.width}px`, height: `${s.height}px` }); else b.style.cssText = ''; } if (!s && doc.activeElement && b.contains(doc.activeElement)) { doc.activeElement.blur(); (walk.el || doc.body).focus?.({ preventScroll: true }); } },
    async add(text) { const uri = uriOf(text); if (!uri) return ''; let q = list.find((x) => x.uri === uri); if (!q) { q = { uri, name: kindOf(uri), own: true }; list.unshift(q); title(uri).then((n) => { if (n) { q.name = n; keep(); changed(); } }); } keep(); mem.uri = uri; wake(); put(uri); choose('spotify'); return uri; },
    drop(uri) { const i = list.findIndex((q) => q.uri === uri && q.own); if (i >= 0) { list.splice(i, 1); keep(); changed(); } },
    play(uri) { wake(); put(uri); choose('spotify'); }, song(i) { wake(); song(i); choose('mine'); }, files, step, load, title, get spot() { return sp; },
    dispose() { api.stop(); if (own.url) URL.revokeObjectURL(own.url); own.url = ''; sp.ctl?.destroy?.(); sp.ctl = null; sp.box?.remove(); sp.box = null; sp.state = ''; sp.playing = false; },
  };
  const keep = () => { mem.list = list.filter((q) => q.own).slice(0, 40).map(({ uri, name, own: o }) => ({ uri, name, own: o })); save(); };
  /** The Music program of the phone. off(): turn the dial off. */
  api.program = (P, off) => P.addApp({ key: 'music', name: 'Music', svg: P.tile('#1f8f4a', 'M19 34V14l17-3v20M19 34a4.5 4.5 0 1 1-4.500-4.500A4.5 4.5 0 0 1 19 34ZM36 31a4.5 4.5 0 1 1-4.500-4.500A4.5 4.5 0 0 1 36 31Z'), show(scr, { back }) {
    scr.innerHTML = `<header>${back}<h2>Music</h2></header><div class="mu-slot"></div><div class="ph-body ph-music"><form><input type="text" inputmode="url" autocomplete="off" placeholder="Paste a Spotify link" aria-label="Spotify link"><button class="big">Play</button></form><p class="mu-say" role="status"></p><div class="mu-list"></div><h4>My music</h4><label class="mu-pick"><input type="file" accept="audio/*,.mp3,.m4a,.flac,.ogg,.wav" multiple><span>Choose songs from this device</span></label><div class="mu-own"></div></div>`;
    const q = (s) => scr.querySelector(s), body = q('.ph-body'), say = q('.mu-say'); sp.slot = q('.mu-slot'); load(); let was = '', msg = '';
    const draw = () => { api.place(); const told = msg || (sp.state === 'away' ? 'Spotify cannot be reached from here. Your own songs work.' : 'Signed in to Spotify in this browser you hear whole songs, otherwise short previews.'); if (say.textContent !== told) say.textContent = told; sp.slot.classList.toggle('away', sp.state === 'away'); const A = list.map((x) => `<div><button data-u="${x.uri}" aria-pressed="${on === 'spotify' && sp.uri === x.uri}"><i></i><b>${esc(x.name)}</b><span>${on === 'spotify' && sp.uri === x.uri && sp.song ? esc(sp.song) : kindOf(x.uri)}</span></button>${x.own ? `<button data-x="${x.uri}" aria-label="Remove ${esc(x.name)}">✕</button>` : ''}</div>`).join(''), B = own.L.map((s, i) => `<button data-i="${i}" aria-pressed="${on === 'mine' && own.i === i}"><b>${esc(s.title)}</b><span>${esc(s.band)}</span></button>`).join('') + (on ? '<button data-off><b>Turn it off</b><span></span></button>' : ''); if (A + B !== was) { was = A + B; q('.mu-list').innerHTML = A; q('.mu-own').innerHTML = B; } };
    q('form').onsubmit = (e) => { e.preventDefault(); const f = q('form input'); if (!uriOf(f.value)) { msg = 'That is not a Spotify link. In Spotify: Share, then Copy link.'; draw(); return; } msg = ''; api.add(f.value); f.value = ''; f.blur(); draw(); };
    q('.mu-pick input').onchange = (e) => { if (files(e.target.files)) { wake(); song(0, false); choose('mine'); } e.target.value = ''; draw(); };
    body.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.u) { msg = ''; api.play(b.dataset.u); } else if (b.dataset.x) api.drop(b.dataset.x); else if (b.dataset.i) api.song(+b.dataset.i); else if ('off' in b.dataset) off(); else return; draw(); };
    draw(); return { tick: draw, draw: () => api.place(), off() { sp.slot = null; api.place(); } };
  } });
  return api;
}
