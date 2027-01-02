// The Spotify of whoever plays: the login, the search, one's own playlists and liked songs, and their player in this page (the Web Playback SDK, which needs Premium).
// There is no server and no secret: Authorization Code with PKCE, as developer.spotify.com describes it. The keys they give out lie in the storage of this site in this browser and go nowhere but to Spotify.
// Their rules: what comes from them is shown with their mark and a link back, covers are neither cut nor written on, and the sound itself is left alone.
import { HALL, WAY, boxOf, homeOf } from './spotify-back.js';
/** The Client ID of the owner's app at developer.spotify.com/dashboard. Empty: everybody puts in his own in the Music program. It is public by design; a Client Secret never belongs here. */
export const CLIENT_ID = '';
const KEY = 'walk-spotify', LOGIN = 'https://accounts.spotify.com/authorize', TOKEN = 'https://accounts.spotify.com/api/token', API = 'https://api.spotify.com/v1', SDK = 'https://sdk.scdn.co/spotify-player.js', MARGIN = 60000, OLD = 10 * 60000;
/** What is asked for, and no more: their player (they want the first three for it), starting a song on it, one's playlists, one's liked songs. */
export const SCOPES = ['streaming', 'user-read-email', 'user-read-private', 'user-modify-playback-state', 'playlist-read-private', 'playlist-read-collaborative', 'user-library-read'];
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const random = (n) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += ABC[b % 62]; return s; };
/** RFC 7636: the SHA-256 of the verifier in base64url. */
export async function challengeOf(verifier) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))); return btoa(String.fromCharCode(...h)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export const isId = (s) => /^[0-9a-f]{32}$/i.test(s || '');
/** Something went wrong, said so that one can read it out to anybody. */
export class Trouble extends Error { constructor(say, more) { super(say); this.say = say; Object.assign(this, more); } }

// ---- what they send, in the shape of the lists in the phone: { uri, kind, name, by, art, long, rude }
const KIND = { track: 'Song', album: 'Album', playlist: 'Playlist', episode: 'Episode' }, art = (L) => { const A = (L || []).filter((i) => i?.url); return (A.filter((i) => (i.width || 0) >= 120).sort((a, b) => a.width - b.width)[0] || A[0])?.url || ''; }, names = (L) => (L || []).map((a) => a?.name).filter(Boolean).join(', ');
/** One thing of theirs, null for what cannot be played (gone, or a file on somebody's own disk). of: the album its songs belong to. */
export function thing(o, of = null) {
  if (!o || !KIND[o.type] || !/^spotify:(track|album|playlist|episode):[A-Za-z0-9]{22}$/.test(o.uri || '') || o.is_local || o.is_playable === false) return null;
  const by = o.type === 'playlist' ? o.owner?.display_name || '' : o.type === 'episode' ? o.show?.name || '' : names(o.artists); return { uri: o.uri, kind: o.type, name: String(o.name || KIND[o.type]), by, art: art(o.images) || art(o.album?.images) || of?.art || '', long: (o.duration_ms || 0) / 1000, rude: !!o.explicit };
}
/** A page of a list, whatever it is a list of: { L, next (where the next page begins, 0 none), total }. In playlists the song lies under "item" (it was "track" before), among liked songs under "track". */
export function page(r, of = null) { const A = r?.items || [], L = []; for (const q of A) { const t = thing(q && !q.uri ? q.item || q.track : q, of); if (t) L.push(t); } const at = (r?.offset || 0) + A.length; return { L, next: r?.next && A.length ? at : 0, total: r?.total ?? L.length }; }
/** What a search found: songs first, then playlists and albums in turn, the best match on top. */
export function found(r) { const L = [], put = (t) => { if (t && !L.some((q) => q.uri === t.uri)) L.push(t); }, P = page(r?.playlists).L, A = page(r?.albums).L; for (const q of r?.best_match?.items || []) put(thing(q)); page(r?.tracks).L.forEach(put); for (let i = 0; i < Math.max(P.length, A.length); i++) { put(P[i]); put(A[i]); } return L; }

/** The login and everything that is asked of them. changed(): somebody has logged in or out. */
export function createAccount({ store = boxOf(globalThis), fetch: get = (...a) => globalThis.fetch(...a), now = Date.now, win = globalThis.window, changed = () => {}, sleep = (ms) => new Promise((f) => setTimeout(f, ms)), own = CLIENT_ID } = {}) {
  const read = (k) => { try { return JSON.parse(store.getItem(k)) || null; } catch { return null; } }, write = (k, v) => { try { if (v) store.setItem(k, JSON.stringify(v)); else store.removeItem(k); } catch { /* a private window: then for this visit only */ } };
  let mem = read(KEY) || {}, pair = null, busy = null, said = mem.said || ''; const keep = () => write(KEY, mem), cache = new Map(), shut = new Map(); let hall = null;
  const post = (o) => get(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });
  /** Another window of this page may have logged in, out, or changed the keys meanwhile. */
  const fresh = () => { const m = read(KEY); if (m) { const was = !!mem.r; mem = m; if (was !== !!m.r) { cache.clear(); changed(); } } };
  const put = (j, r, n) => { Object.assign(mem, { a: j.access_token, r, t: now() + (j.expires_in || 3600) * 1000, n }); keep(); };
  const out = () => { const was = !!mem.r; mem = { id: mem.id }; keep(); cache.clear(); if (was) changed(); };
  const WRONG = 'Spotify does not know this Client ID. Look it up again in the dashboard.', OFF = 'Spotify cannot be reached just now.';
  const A = {
    get id() { return own || mem.id || ''; }, /** the ID comes with the site, nobody has to put one in */ get fixed() { return !!own; }, get on() { return !!mem.r; }, home: () => homeOf(win.location), /** The last thing that went wrong with the login, for the Music program. */ get said() { return said; }, set said(v) { said = v; if (mem.said) { delete mem.said; keep(); } },
    setId(v) { const s = String(v || '').trim(); if (s && !isId(s)) return false; if (s !== mem.id) { out(); mem.id = s; keep(); } said = ''; return true; },
    /** The pair of secrets for one login, made beforehand: a browser only opens a window within the click itself. */
    async ready() { if (!pair) { const v = random(64); pair = { v, c: await challengeOf(v) }; } return pair; },
    /** Where the login begins. pop: in a small window of its own. */
    begin(pop) { if (!pair || !A.id) return ''; const s = `city-${pop ? 'p' : 'r'}-${random(24)}`, { v, c } = pair; pair = null; write(WAY, { v, s, id: A.id, u: A.home(), t: now(), back: pop ? '' : (win.location.search || '') + (win.location.hash || '') }); A.said = ''; return `${LOGIN}?${new URLSearchParams({ client_id: A.id, response_type: 'code', redirect_uri: A.home(), state: s, scope: SCOPES.join(' '), code_challenge_method: 'S256', code_challenge: c })}`; },
    /** Out of a click. The game runs on behind the small window; where none may open, the page itself goes there and comes back to the same corner (stay.js). */
    async login() {
      if (!A.id) return false; if (!pair) await A.ready(); listen(); const w = win.open?.(A.begin(true), 'spotify-login', 'popup,width=480,height=760'); if (w) { void A.ready(); return true; } await A.ready(); win.location.assign(A.begin(false)); return true;
    },
    /** What came back: { code, error, state }. Returns { ok } or { ok: false, say }. */
    async finish({ code = '', error = '', state = '' } = {}) {
      const w = read(WAY), bad = (say) => { mem.said = said = say; keep(); changed(); return { ok: false, say }; }; if (!w || !state || w.s !== state || now() - w.t > OLD) return A.on && !w ? { ok: true } : bad('That login did not begin here, or it took too long. Please try again.'); write(WAY, null);
      if (error) return bad(error === 'access_denied' ? 'You did not allow it at Spotify, so nothing has changed.' : 'Spotify did not let you in. Please try again.'); let r, j = {}; try { r = await post({ client_id: w.id, grant_type: 'authorization_code', code, redirect_uri: w.u, code_verifier: w.v }); j = await r.json().catch(() => ({})); } catch { return bad(OFF); }
      if (!r.ok || !j.access_token || !j.refresh_token) return bad(j.error === 'invalid_client' ? WRONG : 'Spotify did not let you in. Please try again.'); mem = { id: own ? mem.id : w.id }; cache.clear(); shut.clear(); put(j, j.refresh_token, random(12)); said = ''; changed(); return { ok: true };
    },
    /** A key that is good for at least another minute, '' when nobody is logged in. old: this one was turned down. */
    async token(old = '') {
      fresh(); if (!mem.r) return ''; if (mem.a && mem.a !== old && now() < mem.t - MARGIN) return mem.a; if (busy) return busy;
      const renew = async () => {
        const w = read(KEY) || mem; if (!w.r) return ''; if (w.a !== mem.a && w.a !== old && now() < w.t - MARGIN) { mem = w; return w.a; } /* another window was quicker */ const n = w.n; let r, j = {}; try { r = await post({ client_id: A.id, grant_type: 'refresh_token', refresh_token: w.r }); j = await r.json().catch(() => ({})); } catch { throw new Trouble(OFF); }
        if (mem.n !== n || (read(KEY) || mem).n !== n) return mem.a || ''; /* logged out or in anew meanwhile: that counts */ if (r.ok && j.access_token) { put(j, j.refresh_token || w.r, n); return mem.a; } if (j.error === 'invalid_grant') { out(); said = 'Spotify wants you to log in again.'; return ''; } if (j.error === 'invalid_client') throw new Trouble(WRONG); throw new Trouble(OFF); // the key may still be good: kept for the next time
      }; const L = win?.navigator?.locks; busy = (L ? L.request(KEY, renew) : renew()).finally(() => { busy = null; }); return busy;
    },
    /** One question. Throws a Trouble with a plain sentence. What was asked before is not asked again for ten minutes: they count. */
    async ask(path, { method = 'GET', body = null, again = 2 } = {}) {
      const plain = method === 'GET', c = plain && cache.get(path); if (c && now() - c.t < 10 * 60000) return c.r; const door = path.split('?')[0].split('/').slice(1, 3).map((s) => (s.length === 22 ? '' : s)).join('/'), till = shut.get(door) || 0, later = (ms) => new Trouble(ms > 90000 ? `Spotify has had enough questions for now. Try again in ${ms > 5400000 ? `${Math.round(ms / 3600000)} hours` : `${Math.ceil(ms / 60000)} minutes`}.` : 'Spotify needs a short break. Try again in a minute.', { status: 429 }); if (now() < till) throw later(till - now());
      let used = '', turned = false; for (let n = 0; ;) {
        const key = await A.token(turned ? used : ''); if (!key) throw new Trouble(said || 'Please log in to Spotify again.', { status: 401 }); used = key; let r; try { r = await get(API + path, { method, headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) }); } catch { throw new Trouble(OFF); }
        if (r.ok) { const j = r.status === 204 ? {} : await r.json().catch(() => ({})); if (plain) { if (cache.size > 60) cache.delete(cache.keys().next().value); cache.set(path, { t: now(), r: j }); } return j; } const e = (await r.json().catch(() => ({})))?.error || {}, status = r.status;
        if (status === 401) { if (!turned) { turned = true; continue; } out(); said = 'Spotify wants you to log in again.'; throw new Trouble(said, { status }); }
        if (status === 429) { const s = Number(r.headers?.get?.('Retry-After') || NaN), ms = Number.isFinite(s) && s >= 0 ? s * 1000 : 1000; if (e.reason !== 'QUOTA_EXCEEDED' && ms <= 5000 && n++ < again) { await sleep(ms); continue; } shut.set(door, now() + ms); throw later(ms); }
        if (status === 403) throw new Trouble(e.reason === 'PREMIUM_REQUIRED' || /premium/i.test(e.message || '') ? 'This needs Spotify Premium.' : /^\/playlists/.test(path) ? 'Spotify does not show the songs of this playlist. It can still be played.' : 'Spotify does not allow this. The owner of the Client ID has to add your account under User Management, and needs Premium himself.', { status, reason: e.reason || '' });
        throw new Trouble(status === 404 ? 'Spotify cannot find that any more.' : OFF, { status, reason: e.reason || '' });
      }
    },
    search: (q) => A.ask(`/search?${new URLSearchParams({ q: q.trim().slice(0, 250), type: 'track,playlist,album', limit: 8, best_match: true })}`).then(found), playlists: (at = 0) => A.ask(`/me/playlists?limit=20&offset=${at}`).then((r) => page(r)), liked: (at = 0) => A.ask(`/me/tracks?limit=20&offset=${at}`).then((r) => page(r)),
    /** The songs inside a playlist or an album: of is one of the things above. */
    inside(of, at = 0) { const [, kind, id] = of.uri.split(':'); return A.ask(`/${kind}s/${id}/${kind === 'album' ? 'tracks' : 'items'}?limit=20&offset=${at}`).then((r) => page(r, kind === 'album' ? of : null)); },
    logout() { out(); said = ''; }, /** the storage may have been written to by another window */ fresh, dispose() { hall?.close?.(); hall = null; win?.removeEventListener?.('storage', onStore); win?.document?.removeEventListener?.('visibilitychange', fresh); },
  };
  const onStore = (e) => { if (e.key === KEY) fresh(); };
  /** Waits for what the small window brings back; said at once that it arrived, so that the window can close. */
  function listen() { if (hall || !win?.BroadcastChannel) return; hall = new win.BroadcastChannel(HALL); hall.onmessage = ({ data: d }) => { if (!d?.state || read(WAY)?.s !== d.state) return; hall.postMessage({ taken: d.state }); void A.finish(d); }; }
  win?.addEventListener?.('storage', onStore); win?.document?.addEventListener?.('visibilitychange', fresh); return A;
}

/** Their player in this page. changed(): a song, or whether it plays, is another; failed(why): it will not work here ('premium', 'browser', 'login', 'slow'), and the small window has to do. */
export function createPlayer({ acc, win = globalThis.window, doc = globalThis.document, changed = () => {}, failed = () => {}, note = () => {}, volume = 0.8, patience = 12000 }) {
  let sdk = null, dev = '', state = '', gone = false, order = 0, seen = 0, waits = []; const now = () => win.performance.now(), S = { playing: false, at: 0, long: 0, uri: '', name: '', by: '', art: '', back: false };
  const open = (v) => { for (const f of waits.splice(0)) f(v); }, fail = (why) => { if (gone || state === 'broken') return; state = 'broken'; try { sdk?.disconnect(); } catch { /* it never was */ } sdk = null; S.playing = false; open(false); failed(why); };
  function build() {
    if (gone || state === 'broken') return; let tries = 0; sdk = new win.Spotify.Player({ name: 'New York', volume, enableMediaSession: true, getOAuthToken: (cb) => acc.token().then((t) => (t ? cb(t) : fail('login')), () => fail('login')) });
    sdk.addListener('ready', ({ device_id }) => { dev = device_id; state = 'ready'; open(true); changed(); }); sdk.addListener('not_ready', () => { dev = ''; if (state === 'ready') state = 'coming'; changed(); });
    sdk.addListener('initialization_error', () => fail('browser')); sdk.addListener('account_error', () => fail('premium')); sdk.addListener('authentication_error', () => { if (tries++) fail('login'); else acc.token('').then(() => sdk?.connect(), () => fail('login')); }); sdk.addListener('playback_error', () => note('Spotify cannot play this one')); sdk.addListener('autoplay_failed', () => note('Press play once more'));
    sdk.addListener('player_state_changed', (s) => { const t = s?.track_window?.current_track; if (!s) { S.playing = false; changed(); return; } Object.assign(S, { playing: !s.paused, at: (s.position || 0) / 1000, long: (s.duration || 0) / 1000, back: !!s.track_window?.previous_tracks?.length }); seen = now(); if (t) Object.assign(S, { uri: t.uri || '', name: t.name || '', by: names(t.artists), art: art(t.album?.images) }); changed(); }); sdk.connect().then((ok) => { if (!ok && !dev) setTimeout(() => { if (!dev) fail('browser'); }, 4000); }, () => fail('browser'));
  }
  return {
    S, get state() { return state; }, get at() { return S.playing ? Math.min(S.long || 1e9, S.at + (now() - seen) / 1000) : S.at; },
    load() { if (state || gone) return; state = 'coming'; if (win.Spotify?.Player) { build(); return; } win.onSpotifyWebPlaybackSDKReady = build; const s = doc.createElement('script'); s.src = SDK; s.async = true; s.onerror = () => { s.remove(); fail('browser'); }; doc.head.append(s); },
    /** Out of the click itself: browsers let a page make a sound only then. */ wake() { try { sdk?.activateElement?.()?.catch?.(() => {}); } catch { /* not needed everywhere */ } },
    /** what: { context, offset } or { uris }. Resolves to true once Spotify has taken it. */
    async play(what) {
      this.load(); const me = ++order; if (!dev && !(await new Promise((f) => { if (state === 'broken') return f(false); waits.push(f); setTimeout(() => f(!!dev), patience); }))) { if (me === order) fail('slow'); return false; } if (me !== order) return true; const body = what.context ? { context_uri: what.context, ...(what.offset && { offset: { uri: what.offset } }) } : { uris: what.uris.slice(0, 100) };
      for (let n = 0; ; n++) try { await acc.ask(`/me/player/play?device_id=${encodeURIComponent(dev)}`, { method: 'PUT', body }); return true; } catch (e) { if (e.status === 404 && n < 2) { await new Promise((f) => setTimeout(f, 900)); if (me !== order) return true; continue; } /* their side does not know the new player yet */ if (e.reason === 'PREMIUM_REQUIRED') { fail('premium'); return false; } throw e; }
    },
    pause() { order++; sdk?.pause()?.catch?.(() => {}); }, resume() { sdk?.resume()?.catch?.(() => {}); }, next() { sdk?.nextTrack()?.catch?.(() => {}); }, previous() { sdk?.previousTrack()?.catch?.(() => {}); }, seek(s) { S.at = s; seen = now(); sdk?.seek(Math.round(s * 1000))?.catch?.(() => {}); }, loud(v) { volume = v; sdk?.setVolume(v)?.catch?.(() => {}); },
    dispose() { gone = true; order++; try { sdk?.disconnect(); } catch { /* it never was */ } sdk = null; dev = ''; S.playing = false; open(false); },
  };
}
