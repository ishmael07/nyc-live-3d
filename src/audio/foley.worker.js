// What takes a while to work out happens off the page's thread: the long loops, every sound that is struck once, calls and murmurs, the answer of a room.
import { babble, rain } from './foley.js';
import { hit, hornTone, LOOPS, roomTail, ROOMS } from './hits.js';
import { call, murmur } from './throat.js';
self.onmessage = ({ data: { kind, rate, id, name, seed, who, text, horn, sec } }) => {
  let a; try { a = kind === 'talk' ? babble(rate, 16, 9) : kind === 'rain' ? [rain(rate, 8)] : kind === 'hit' ? [hit(name, rate, seed)] : kind === 'horn' ? [hornTone(rate, horn, sec, seed)] : kind === 'loop' ? [LOOPS[name](rate)] : kind === 'room' ? roomTail(rate, ROOMS[name]) : kind === 'call' ? [call(name, rate, who, seed)] : [murmur(text, rate, who, seed)]; } catch (e) { self.postMessage({ kind, id, error: String(e) }); return; }
  a = a.map((x) => (x.byteLength === x.buffer.byteLength ? x : x.slice())); self.postMessage({ kind, id, rate, a }, a.map((x) => x.buffer));
};
