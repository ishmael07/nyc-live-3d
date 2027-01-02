// Real music on the dial: links of Spotify, names of songs, and who gives way to whom (Spotify itself is a make-believe one here).
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
const { createMusic, uriOf, songOf, linkOf, FIRST } = await import('../src/audio/music.js'), { turn, STATIONS } = { ...(await import('../src/audio/radio.js')), ...(await import('../src/audio/stations.js')) };
const ID = '37i9dQZF1DXcBWIGoYBM5M', tick = () => new Promise((f) => setTimeout(f, 0));
test('a pasted link becomes an address of Spotify, anything else does not', () => {
  for (const t of [`https://open.spotify.com/playlist/${ID}?si=abc`, `open.spotify.com/intl-de/playlist/${ID}`, `https://open.spotify.com/embed/playlist/${ID}`, `spotify:playlist:${ID}`, `listen: https://open.spotify.com/playlist/${ID}`]) assert.equal(uriOf(t), `spotify:playlist:${ID}`, t);
  for (const t of ['', null, 'hello', `https://evil.com/?open.spotify.com.x/playlist/${ID}`, `https://open.spotify.com/user/${ID}`, `https://open.spotify.com/playlist/${ID}xx`, 'spotify:track:"><script>alert(1)</script>']) assert.equal(uriOf(t), '', String(t));
  assert.equal(linkOf(`spotify:track:${ID}`), `https://open.spotify.com/track/${ID}`); for (const q of FIRST) assert.equal(uriOf(q.uri), q.uri, q.name);
});
test('the name of a file says who plays what', () => {
  assert.deepEqual(songOf('03 - Stan Getz - The Girl.mp3'), { band: 'Stan Getz', title: 'The Girl' }); assert.deepEqual(songOf('my_song.flac'), { band: '', title: 'my song' }); assert.equal(songOf('.mp3').title, 'Song'); assert.deepEqual(songOf('99 Problems.mp3'), { band: '', title: '99 Problems' });
});
test('the dial goes off, real music, the stations and round again', () => { const M = ['spotify', 'mine'], seen = ['']; for (let id = turn('', 1, M); id; id = turn(id, 1, M)) seen.push(id); assert.deepEqual(seen, ['', 'spotify', 'mine', ...STATIONS.map((s) => s.id)]); assert.equal(turn('spotify', -1, M), ''); assert.equal(turn('', 1), STATIONS[0].id); });
/** A page with a Spotify that does what it is told. */
function page() {
  const log = [], on = {}; const el = (tag) => ({ tag, style: {}, kids: [], classList: { toggle() {} }, append(...k) { this.kids.push(...k); }, contains: () => false, remove() {} }), box = {}, doc = { createElement: el, head: { append() { setTimeout(() => globalThis.onSpotifyIframeApiReady?.({ createController(_, o, got) { got({ addListener: (k, f) => { on[k] = f; }, play: () => log.push('play'), resume: () => log.push('resume'), pause: () => log.push('pause'), loadUri: (u) => log.push(u), destroy: () => log.push('gone') }); } })); } }, body: el('body') };
  const store = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }; return { log, on, doc, store, box };
}
test('Spotify: nothing is loaded unasked, it plays when chosen, is silent with the page and comes back', async () => {
  const P = page(), said = []; let dial = ''; const m = createMusic({ walk: {}, doc: P.doc, store: P.store, note: (t) => said.push(t), choose: (id) => { if (id !== dial) { dial = id; m.start(id); } } });
  assert.equal(m.state, ''); assert.deepEqual(m.dial, [], 'not on the dial before it was used'); m.play(FIRST[1].uri); assert.equal(dial, 'spotify'); await tick(); await tick(); P.on.ready(); assert.ok(P.log.includes('play')); assert.deepEqual(m.dial, ['spotify']);
  const up = (isPaused, position = 5000) => P.on.playback_update({ data: { isPaused, position, duration: 9e4 } }); up(false); assert.equal(m.playing, true); P.log.length = 0;
  m.hold(true); up(true); m.hold(true); m.hold(false); assert.deepEqual(P.log, ['pause', 'resume']); up(false); P.log.length = 0;
  m.hold(true); up(true); P.log.length = 0; up(false); assert.deepEqual(P.log, ['pause'], 'started in their window while the sound is off'); m.hold(false); up(false);
  up(true); P.log.length = 0; m.hold(true); m.hold(false); assert.deepEqual(P.log, [], 'whoever stopped it himself does not get it back unasked'); m.stop(); dial = ''; assert.equal(m.on, '');
  up(false); assert.equal(dial, 'spotify', 'their own button turns the dial'); m.dispose(); assert.ok(P.log.includes('gone'));
  const again = createMusic({ walk: {}, doc: P.doc, store: P.store }); assert.deepEqual(again.dial, ['spotify']); assert.equal(again.entry('spotify').what, FIRST[1].name);
});
test('a link of one’s own is kept and can be taken away', async () => { const P = page(), m = createMusic({ walk: {}, doc: P.doc, store: P.store }), f = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, json: async () => ({ title: 'Drive' }) }); try { assert.equal(await m.add('nonsense'), ''); const u = await m.add(`https://open.spotify.com/album/${ID}`); await tick(); assert.equal(m.list[0].name, 'Drive'); assert.equal(JSON.parse(P.box['walk-music']).list[0].uri, u); m.drop(u); assert.ok(!m.list.some((q) => q.uri === u)); m.drop(FIRST[0].uri); assert.ok(m.list.includes(FIRST[0])); m.dispose(); } finally { globalThis.fetch = f; } });
