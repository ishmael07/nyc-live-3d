// Real music: Spotify, and the songs on this device. Both sit on the dial of the radio before the stations of the city, in the car as well as out of the phone when you walk.
// Spotify has two ways into the page. Whoever is logged in and has Premium hears it through their player in this page (spotify.js). Everybody else has their small window, which waits in the Music program of the phone.
// Nothing of theirs is loaded before somebody opens that program or chooses Spotify.
import { createAccount, createPlayer } from './spotify.js'; import { boxOf } from './spotify-back.js'; import { musicApp } from './music-app.js';
const KEY = 'walk-music', API = 'https://open.spotify.com/embed/iframe-api/v1', WHAT = { playlist: 'Playlist', album: 'Album', track: 'Song', artist: 'Artist', show: 'Podcast', episode: 'Episode' };
/** To begin with: playlists of Spotify's own. */
export const FIRST = [['37i9dQZF1DXcBWIGoYBM5M', 'Today’s Top Hits'], ['37i9dQZF1DX0XUsuxWHRQd', 'RapCaviar'], ['37i9dQZF1DX10zKzsJ2jva', 'Viva Latino'], ['37i9dQZF1DX4dyzvuaRJ0n', 'mint'], ['37i9dQZF1DWXRqgorJj26U', 'Rock Classics'], ['37i9dQZF1DWWQRwui0ExPn', 'lofi beats'], ['37i9dQZF1DX0SM0LYsmbMT', 'Jazz Vibes'], ['37i9dQZF1DX1lVhptIYRda', 'Hot Country']].map(([id, name]) => ({ uri: `spotify:playlist:${id}`, name, own: false }));
/** What somebody pasted, as Spotify calls it: a link out of the browser or the app, or a spotify: address. '' when it is neither. */
export function uriOf(text) { const m = /(?:^|\s|\/\/)(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/.exec(String(text || '')); return m ? `spotify:${m[1]}:${m[2]}` : ''; }
export const linkOf = (uri) => `https://open.spotify.com/${uri.split(':').slice(1).join('/')}`, kindOf = (uri) => WHAT[uri.split(':')[1]] || 'Spotify';
/** The name of a song and who plays it, out of the name of its file. */
export function songOf(file) { const s = String(file || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-.)]\s*/, '').replace(/\s+/g, ' ').trim(), k = s.indexOf(' - '); return k > 0 ? { band: s.slice(0, k).trim(), title: s.slice(k + 3).trim() } : { band: '', title: s || 'Song' }; }
/** What to ask of their player for a choice { uri, of, L, i }: a song inside the playlist or album it stands in, one of a list with all that follow, or the whole thing. */
export function orderOf(c) { const one = /:(track|episode):/.test(c.uri); if (!one) return { context: c.uri }; if (c.of) return { context: c.of.uri, offset: c.uri }; return { uris: c.L ? c.L.slice(c.i).map((t) => t.uri).filter((u) => /:(track|episode):/.test(u)) : [c.uri] }; }
let spotify = null; // their part of the page, once it is there

/** wake(): somebody wants to hear something while the sound of the page is off. changed(): a song, its name or whether it plays is another. choose(id): the dial shall stand on this one, '' off. */
export function createMusic({ walk, changed = () => {}, choose = () => {}, note = () => {}, wake = () => {}, doc = globalThis.document, store = boxOf(globalThis), win = globalThis.window, account = createAccount, player = createPlayer } = {}) {
  let mem = {}; try { mem = JSON.parse(store.getItem(KEY)) || {}; } catch { /* a private window */ } const save = () => { try { store.setItem(KEY, JSON.stringify(mem)); } catch { /* fine */ } };
  const list = [...(mem.list || []).filter((q) => q && uriOf(q.uri)), ...FIRST]; let on = '', held = false, parked = false, phone = false;
  // ---- Spotify. want: it shall play, as far as the listener is concerned; due: it was told to and has not begun yet; c: what was chosen, { uri, name, of, L, i }; sent: their player has it
  const sp = { box: null, pane: null, ctl: null, uri: '', c: null, way: '', want: false, due: false, sent: false, playing: false, at: 0, long: 0, song: '', by: '', art: '', track: '', state: '', why: '', hush: 0, slot: null }, names = new Map(), arts = new Map(); let pl = null;
  const acc = account({ store, win, changed: () => { if (!acc.on) { if (sp.way === 'sdk' && on === 'spotify') choose(''); pl?.dispose(); pl = null; sp.why = ''; if (sp.way === 'sdk') { sp.way = ''; sp.sent = sp.playing = false; } } else { sp.why = ''; if (sp.slot) up(); } changed(); } });
  const quiet = () => held || parked, whole = (uri) => acc.on && !sp.why && !/:show:/.test(uri || ''); // may their player in the page do it?
  /** Their player in this page, for those who are logged in. */
  function up() {
    if (pl || !acc.on || sp.why) return pl; pl = player({ acc, win, doc, note, volume: mem.vol ?? 0.8, changed: heard, failed(why) { sp.why = why; pl = null; const go = sp.way === 'sdk' && on === 'spotify' && sp.want; if (sp.way === 'sdk') { sp.way = ''; sp.sent = sp.playing = false; } note(why === 'premium' ? 'Whole songs need Spotify Premium. Their small window plays this one' : 'Spotify plays through its small window here'); if (go) put(sp.c); else if (sp.slot) load(); changed(); } }); pl.load(); return pl;
  }
  function heard() { if (!pl) return; const S = pl.S; if (sp.way !== 'sdk') { if (S.playing) pl.pause(); changed(); return; } const was = sp.playing; sp.playing = S.playing; sp.at = S.at; sp.long = S.long; if (S.uri) { sp.track = S.uri; sp.song = S.name; sp.by = S.by; sp.art = S.art; } if ((quiet() && S.playing) || (was !== S.playing && meant(S.playing, sp.sent))) pl.pause(); changed(); }
  /** Whether it plays has changed, and not by our own hand: then the listener wanted it so. True when it must not play now. */
  function meant(playing, sure) { if (playing) sp.due = false; if (playing && (quiet() || (!on && Date.now() < sp.hush))) return true; if (playing && on !== 'spotify') { sp.want = true; choose('spotify'); /* somebody pressed the button in their window */ } else if (!quiet() && on === 'spotify' && sure && !sp.due) sp.want = playing; return false; }
  async function send() { const c = sp.c; sp.sent = false; try { if (await pl.play(orderOf(c)) && sp.c === c) sp.sent = true; } catch (e) { if (sp.c === c) { sp.want = sp.due = false; note(e.say || 'Spotify cannot play this'); changed(); } } }
  function load() {
    if (sp.state) return; sp.state = 'coming'; sp.box = doc.createElement('div'); sp.box.className = 'mu-spot'; sp.pane = doc.createElement('div'); sp.box.append(sp.pane); (walk.el || doc.body).append(sp.box);
    const fail = () => { if (sp.ctl) return; sp.state = 'away'; changed(); if (on === 'spotify') note('Spotify cannot be reached from here'); }; const ready = (their) => { spotify = their; if (sp.state !== 'coming') return; sp.state = 'here'; their.createController(sp.pane, { uri: sp.uri || list[0].uri, width: '100%', height: '100%', theme: 'dark' }, (c) => {
      sp.ctl = c; c.addListener('ready', () => { sp.state = 'ready'; if (sp.way !== 'sdk' && sp.want && !quiet()) c.play(); changed(); });
      c.addListener('playback_update', ({ data = {} }) => {
        const was = sp.playing, before = sp.at, t = data.playingURI || ''; if (sp.way === 'sdk') { if (!data.isPaused) c.pause(); return; } sp.way = 'window'; if (quiet() && !data.isPaused) { meant(true); c.pause(); if (!was && held) note('Turn the sound on with N to listen'); return; }
        sp.playing = !data.isPaused; sp.at = (data.position || 0) / 1000; sp.long = (data.duration || 0) / 1000; if (t && t !== sp.track) { sp.track = t; sp.song = sp.by = sp.art = ''; title(t).then((n) => { if (sp.track === t && n) { sp.song = n; sp.art = arts.get(t) || ''; changed(); } }); } if (was === sp.playing) return;
        if (!sp.playing && !quiet() && on === 'spotify' && sp.c?.L && sp.long > 0 && Math.max(before, sp.at) > sp.long - 1.5 && sp.c.i < sp.c.L.length - 1) { api.step(1); return; } /* their window plays one song at a time; the next one on the list follows */ meant(sp.playing, sp.at > 0); changed(); });
    }); changed(); }; if (spotify) { ready(spotify); return; } globalThis.onSpotifyIframeApiReady = ready;
    const s = doc.createElement('script'); s.src = API; s.async = true; s.onerror = () => { s.remove(); fail(); }; doc.head.append(s); setTimeout(fail, 15000)?.unref?.();
  }
  const play = (again) => (again && sp.at > 0 && sp.ctl?.resume ? sp.ctl.resume() : sp.ctl?.play());
  /** What a playlist or a song is called, asked of Spotify once. Its cover comes along. */
  async function title(uri) { if (names.has(uri)) return names.get(uri); let n = ''; try { const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(linkOf(uri))}`); if (r.ok) { const j = await r.json(); n = j.title || ''; if (/^https:/.test(j.thumbnail_url || '')) arts.set(uri, j.thumbnail_url); } } catch { /* then without */ } if (n) names.set(uri, n); return n; }
  const same = (a, b) => !!a && !!b && a.uri === b.uri && a.of?.uri === b.of?.uri && a.L === b.L;
  /** Plays a choice, or goes on with it when it is the same one. */
  function put(c, go = true) {
    const way = whole(c.uri) ? 'sdk' : 'window', other = !same(c, sp.c) || way !== sp.way; if (sp.way && sp.way !== way) { halt(); sp.playing = false; } sp.way = way; sp.c = c; sp.uri = c.uri; mem.uri = c.of?.uri || c.uri; mem.name = c.of?.name || c.name || ''; save(); parked = false; sp.want = go; sp.due = go; if (other) { const t = c.L?.[c.i]; sp.track = t ? c.uri : ''; sp.song = t?.name || ''; sp.by = t?.by || ''; sp.art = t?.art || ''; sp.at = sp.long = 0; }
    if (way === 'sdk') { up(); if (!pl) return; pl.wake(); if (other) sp.sent = false; if (go && !held) run(); return; } const there = !!sp.state; load(); if (other && there) sp.ctl?.loadUri(c.uri); if (go && !held) play(!other);
  }
  // ---- either of them goes on, or is silent
  function run() { if (on === 'mine') { own.el?.play().catch(() => {}); return; } sp.due = true; if (sp.way === 'sdk') { if (sp.sent) pl?.resume(); else if (pl) void send(); } else play(true); }
  function halt() { if (on === 'mine') own.el?.pause(); else if (sp.want || sp.playing || (sp.way !== 'sdk' && sp.state !== 'ready')) (sp.way === 'sdk' ? pl : sp.ctl)?.pause(); }
  const shift = (was) => { if (!on || quiet() === was) return; if (quiet()) halt(); else if (on === 'mine' ? own.want : sp.want) run(); };
  // ---- songs of one's own
  const own = { L: [], i: 0, el: null, url: '', want: false, node: null, G: null, hp: null, lp: null, duck: null, g: null };
  function wire(G) { if (!G || own.G === G) return; try { own.node?.disconnect(); own.g?.disconnect(); } catch { /* the device went first */ } const { ctx } = G; if (!own.el || own.ctx !== ctx) { const was = own.el, at = was?.currentTime || 0; if (was) { was.onended = null; was.pause(); } own.el = new Audio(); own.el.preload = 'auto'; own.el.onended = () => step(1); own.el.onplay = own.el.onpause = () => changed(); own.el.onerror = () => { if (own.url && own.el.src) { note('This song cannot be played here'); if (own.L.length > 1) step(1); } }; own.node = ctx.createMediaElementSource(own.el); own.ctx = ctx; if (own.url) { own.el.src = own.url; own.el.currentTime = at; if (on === 'mine' && own.want && !quiet()) own.el.play().catch(() => {}); } }
    own.G = G; own.hp = ctx.createBiquadFilter(); own.lp = ctx.createBiquadFilter(); own.duck = ctx.createGain(); own.g = ctx.createGain(); own.hp.type = 'highpass'; own.lp.type = 'lowpass'; own.hp.frequency.value = 30; own.lp.frequency.value = 16000; own.hp.Q.value = own.lp.Q.value = 0.6; own.node.connect(own.hp).connect(own.lp).connect(own.duck).connect(own.g).connect(G.G.radio); }
  function song(i, go = true) { if (!own.L.length) return; own.i = (i + own.L.length) % own.L.length; if (own.url) URL.revokeObjectURL(own.url); own.url = URL.createObjectURL(own.L[own.i].file); own.want = go; if (own.el) { own.el.src = own.url; if (go && !quiet()) own.el.play().catch(() => {}); } changed(); }
  const step = (d) => { if (on === 'mine') song(own.i + d); };
  function files(F) { const L = [...F].filter((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i.test(f.name)); if (!L.length) { if (F.length) note('No songs among these files'); return 0; } own.L = L.map((file) => ({ file, ...songOf(file.name) })); own.i = 0; song(0, false); return L.length; }

  const entry = { spotify: { id: 'spotify', name: 'Spotify', freq: '', color: '#1db954' }, mine: { id: 'mine', name: 'My music', freq: '', color: '#3d8fd1' } }, known = () => { const u = sp.uri || mem.uri; return list.find((q) => q.uri === u) || (u ? { uri: u, name: mem.name || '' } : list[0]); };
  const api = {
    /** What the dial has before the stations: Spotify once it was used, the songs once there are some. */
    get dial() { return [mem.uri && (sp.state !== 'away' || acc.on) && 'spotify', own.L.length && 'mine'].filter(Boolean); },
    entry(id) { const e = entry[id]; if (e) e.what = id === 'spotify' ? (mem.uri && (list.find((q) => q.uri === mem.uri)?.name || mem.name)) || 'Your music' : own.L[own.i]?.title || 'Your songs'; return e || null; }, has: (id) => id in entry, get on() { return on; }, list, own, acc, get state() { return sp.state; }, /** how Spotify plays: 'sdk' their player in the page, 'window' */ get way() { return sp.way || (whole('') ? 'sdk' : 'window'); }, get why() { return sp.why; }, get away() { return parked; },
    /** What plays just now, like a piece of a station; with the cover and the way back to it for what is Spotify's. */
    get now() { if (on === 'mine') { const s = own.L[own.i]; return s ? { title: s.title, band: s.band, art: '', link: '' } : null; } return on === 'spotify' && sp.song ? { title: sp.song, band: sp.by, art: sp.art, link: linkOf(sp.track || sp.uri) } : null; },
    /** Where Spotify has what was chosen. */ get link() { return linkOf(sp.track || known().uri); }, get playing() { return on === 'spotify' ? sp.playing : on === 'mine' ? !!own.el && !own.el.paused : false; },
    /** [seconds so far, seconds in all] */ get time() { return on === 'mine' ? [own.el?.currentTime || 0, own.el?.duration || 0] : sp.way === 'sdk' && pl ? [pl.at, sp.long] : [sp.at, sp.long]; },
    start(id, G) { if (on && on !== id) api.stop(); on = id; parked = false; if (id === 'spotify') put(sp.c || known()); else { wire(G); own.want = true; if (!own.url) song(own.i); else if (!held) own.el?.play().catch(() => {}); } },
    stop() { if (on) halt(); if (sp.due) sp.hush = Date.now() + 6000; /* it was just about to begin */ sp.want = sp.due = own.want = parked = false; on = ''; },
    /** The button and the key: silent, or on again. */
    toggle() { if (!on) return false; parked = false; const go = !api.playing; if (on === 'mine') own.want = go; else sp.want = go; if (on === 'spotify' && sp.way === 'sdk') pl?.wake(); if (!go) { sp.due = false; halt(); } else if (held) wake(); else if (on === 'spotify' && !sp.c) put(known()); else run(); changed(); return go; },
    /** The next song (1) or the one before (-1; once a song is under way: its beginning). */
    step(d) {
      if (on === 'mine') { if (d < 0 && (own.el?.currentTime || 0) > 4) own.el.currentTime = 0; else step(d); return; } if (on !== 'spotify') return; parked = false; const c = sp.c, L = c?.L, i = L ? Math.max(0, L.findIndex((t) => t.uri === (sp.track || c.uri))) : -1, t = api.time[0];
      if (d < 0 && t > 4) { if (sp.way === 'sdk') pl?.seek(0); else sp.ctl?.seek?.(0); return; } if (sp.way === 'sdk' && sp.sent) { pl?.wake(); if (d > 0) pl?.next(); else if (pl?.S.back) pl.previous(); else if (L && i > 0 && !c.of) api.pick(L, i - 1); else pl?.seek(0); sp.want = true; return; }
      if (L) { const j = (i + d + L.length) % L.length; put({ ...L[j], L, i: j, of: c.of }); } else { const k = list.findIndex((q) => q.uri === c?.uri); put(list[(k + d + list.length) % list.length]); } changed();
    },
    seek(s) { if (on === 'mine') { if (own.el) own.el.currentTime = s; } else if (sp.way === 'sdk') pl?.seek(s); else sp.ctl?.seek?.(s); }, get loud() { return mem.vol ?? 0.8; }, set loud(v) { mem.vol = Math.max(0, Math.min(1, v)); save(); pl?.loud(mem.vol); },
    /** Does it play on when the phone is put away? */ get keeps() { return mem.keep !== false; }, set keeps(v) { mem.keep = !!v; save(); if (v) { const was = quiet(); parked = false; shift(was); } },
    /** The sound of the page is off: so is this, and it comes back with it. */
    hold(v) { if (held === v) return; const was = quiet(); held = v; shift(was); },
    /** How the songs sound: speaker: [lowest tone, highest, loudness] of radio.js. Spotify is left as it is: that is their rule. */
    sound(G, [h, l, v], duck = 1) { if (on !== 'mine') return; wire(G); if (!own.g) return; const t = G.ctx.currentTime; own.hp.frequency.setTargetAtTime(h, t, 0.12); own.lp.frequency.setTargetAtTime(l, t, 0.12); own.g.gain.setTargetAtTime(v * 1.125 * api.loud, t, 0.12); own.duck.gain.setTargetAtTime(duck, t, 0.2); },
    /** In every picture. Their window lies over the place kept for it in the phone. With the phone away it stays where it is on the page, unseen: a window that is pushed out of the page is put to sleep by the browser, and then the music stopped after a song or at once. The keys belong to the city again as soon as the phone is away. */
    place() {
      const out = !!walk.phone?.on; if (out !== phone) { phone = out; const was = quiet(); if (out) parked = false; else if (!api.keeps && on && (api.playing || sp.due)) parked = true; shift(was); }
      const b = sp.box; if (!b) return; const s = sp.slot?.isConnected && out && sp.slot.offsetParent !== null ? sp.slot.getBoundingClientRect() : null, key = s ? `${Math.round(s.left)},${Math.round(s.top)},${Math.round(s.width)},${Math.round(s.height)}` : ''; if (key !== b.at) { b.at = key; b.classList.toggle('on', !!s); b.inert = !s; if (s) Object.assign(b.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${s.width}px`, height: `${s.height}px` }); else b.style.cssText = ''; } if (!s && doc.activeElement && b.contains(doc.activeElement)) { doc.activeElement.blur(); (walk.el || doc.body).focus?.({ preventScroll: true }); }
    },
    async add(text) { const uri = uriOf(text); if (!uri) return ''; let q = list.find((x) => x.uri === uri); if (!q) { q = { uri, name: kindOf(uri), own: true }; list.unshift(q); title(uri).then((n) => { if (n) { q.name = n; keep(); changed(); } }); } keep(); api.play(uri); return uri; },
    drop(uri) { const i = list.findIndex((q) => q.uri === uri && q.own); if (i >= 0) { list.splice(i, 1); keep(); changed(); } },
    play(uri) { api.pick([list.find((q) => q.uri === uri) || { uri, name: '' }], 0, null, true); },
    /** Number i of a list of theirs, L as it comes from spotify.js. of: the playlist or album it stands in. one: this thing alone, whatever stands beside it. */
    pick(L, i, of = null, one = false) { wake(); const t = L[i]; if (!t) return; put(one || !/:(track|episode):/.test(t.uri) ? { ...t, of: null } : { ...t, L, i, of }); choose('spotify'); changed(); },
    song(i) { wake(); song(i); choose('mine'); }, files, load() { if (acc.on && !sp.why) up(); else load(); }, title, get spot() { return sp; },
    dispose() { api.stop(); if (own.url) URL.revokeObjectURL(own.url); own.url = ''; pl?.dispose(); pl = null; sp.ctl?.destroy?.(); sp.ctl = null; sp.box?.remove(); sp.box = null; sp.state = sp.way = sp.why = ''; sp.c = null; sp.playing = sp.sent = false; phone = false; },
  };
  const keep = () => { mem.list = list.filter((q) => q.own).slice(0, 40).map(({ uri, name, own: o }) => ({ uri, name, own: o })); save(); };
  /** The Music program of the phone. off(): turn the dial off. */
  api.program = (P, off) => musicApp(P, { mu: api, off, wake, doc, win });
  return api;
}
