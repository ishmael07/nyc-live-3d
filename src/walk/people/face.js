// A face that lives: eyes that jump and rest, lids, brows, moods, and a mouth that says what is being said. It writes the last sixteen numbers of a row of the pose texture (see rig.js): lids, eyes to the side and up,
// smile, and six pairs of a face shape and its weight. Words become shapes by the letters they are written with, about twelve a second, which run into each other as they do in a real mouth.
// Who speaks has p.words, set by say(); whoever talks in the crowd without words moves his lips to small talk of his own.
const SIL = 0, PP = 1, FF = 2, TH = 3, DD = 4, KK = 5, CH = 6, SS = 7, NN = 8, RR = 9, AA = 10, EE = 11, II = 12, OO = 13, UU = 14, INNER = 19, OUTER = 20, LOWER = 21, WIDE = 22, SQUINT = 23;
const { sin, cos, max, min, abs, floor, sqrt, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), damp = (r, dt) => 1 - Math.exp(-r * dt), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;

// ---------------------------------------------------------------- from letters to shapes
/** Groups of letters and what the mouth does for them: [shape, share of its full strength, seconds] one after the other. Longer groups first; ^ is the beginning of a word, $ its end. */
const V = 0.1, C = 0.062, S = (text) => text.split(' ').map((s) => { const [k, w = 1, t = 0] = s.split(':'), id = { sil: SIL, pp: PP, ff: FF, th: TH, dd: DD, kk: KK, ch: CH, ss: SS, nn: NN, rr: RR, aa: AA, ee: EE, ii: II, oo: OO, uu: UU }[k]; return [id, +w, +t || (id >= AA ? V : id === PP ? 0.075 : C)]; });
const RULES = Object.entries({
  '^the$': 'th aa:.3', '^to$': 'dd uu:.7', '^do$': 'dd uu', '^you$': 'ii:.5 uu', '^your$': 'ii:.5 oo:.6 rr', '^who': 'uu', '^i$': 'aa:.7 ii', '^a$': 'aa:.4', '^of$': 'aa:.4 ff', '^one': 'uu:.8 aa:.6 nn', '^two$': 'dd uu', '^are$': 'aa:.7 rr', '^was$': 'uu:.6 aa:.5 ss', '^what': 'uu:.7 aa:.6 dd', '^said$': 'ss ee dd', '^have': 'aa:.6 ff', '^there': 'th ee rr', '^they': 'th ee ii', '^some': 'ss aa:.5 pp', '^come': 'kk aa:.5 pp', '^my$': 'pp aa:.7 ii', '^by$': 'pp aa:.7 ii', '^why$': 'uu:.8 aa:.8 ii', '^be$': 'pp ii', '^he$': 'ii', '^she$': 'ch ii', '^we$': 'uu:.8 ii', '^me$': 'pp ii', '^no$': 'nn oo uu:.6', '^so$': 'ss oo uu:.6', '^go': 'kk oo uu:.6',
  '^though$': 'th oo uu:.6', '^through': 'th rr uu', '^people': 'pp ii pp nn', '^here': 'ii rr:.9:.09', '^were$': 'uu:.7 rr:.9:.09', '^where': 'uu:.7 ee rr', '^want': 'uu:.8 oo:.7 nn dd', '^only': 'oo nn ii', '^does': 'dd aa:.5 ss', '^because$': 'pp ii:.5 kk oo:.8 ss', '^could$': 'kk uu:.7 dd', '^would$': 'uu:.9 dd', '^should$': 'ch uu:.7 dd',
  tion: 'ch nn', sion: 'ch nn', ought: 'oo dd', aught: 'oo dd', ough: 'aa:.55 ff', augh: 'aa:.7 ff', alk: 'oo kk', all: 'oo nn', ight: 'aa:.8 ii dd', eigh: 'ee ii', tch: 'ch', dge: 'ch', sch: 'ss kk', igh: 'aa:.8 ii', ing: 'ii nn:.6 kk:.3', 'ous$': 'aa:.4 ss', eau: 'oo', 'our$': 'aa:.7 uu:.6 rr', 'ed$': 'ee:.3:.05 dd', 'es$': 'ee:.3:.05 ss', 'le$': 'nn aa:.2:.05', 'ey$': 'ii', 'ie$': 'ii', '^wr': 'rr', '^kn': 'nn',
  th: 'th', ch: 'ch', sh: 'ch', ph: 'ff', wh: 'uu:.7:.07', ck: 'kk', gh: '', qu: 'kk uu:.6:.06', ee: 'ii:1:.13', ea: 'ii:1:.12', ai: 'ee ii:.8', ay: 'ee ii:.8', ei: 'ee ii:.8', oo: 'uu:1:.13', ou: 'aa:.75 uu:.7', ow: 'aa:.75 uu:.7', oi: 'oo ii', oy: 'oo ii', au: 'oo', aw: 'oo', er: 'rr:.9:.09', ir: 'rr:.9:.09', ur: 'rr:.9:.09', ar: 'aa:.9 rr', or: 'oo rr', oa: 'oo uu:.6', ew: 'uu', ue: 'uu', ui: 'uu',
  bb: 'pp', pp: 'pp', mm: 'pp', ff: 'ff', tt: 'dd', dd: 'dd', ss: 'ss', zz: 'ss', nn: 'nn', ll: 'nn', rr: 'rr', cc: 'kk', gg: 'kk', ce: 'ss ee:.4', ci: 'ss ii:.7', cy: 'ss ii',
  a: 'aa:.8', e: 'ee:.8', i: 'ii:.8', o: 'oo:.9', u: 'aa:.55', y: 'ii', b: 'pp', p: 'pp', m: 'pp', f: 'ff', v: 'ff', t: 'dd', d: 'dd', k: 'kk', c: 'kk', g: 'kk', q: 'kk', x: 'kk ss', j: 'ch', s: 'ss', z: 'ss', n: 'nn', l: 'nn', r: 'rr', w: 'uu:.7:.06', h: '',
}).map(([k, v]) => [k.replace(/[\^$]/g, ''), k[0] === '^', k.at(-1) === '$', v ? S(v) : []]);
const BY = new Map(); for (const r of RULES) { if (!BY.has(r[0][0])) BY.set(r[0][0], []); BY.get(r[0][0]).push(r); } for (const l of BY.values()) l.sort((a, b) => b[0].length + b[1] + b[2] - (a[0].length + a[1] + a[2]));
const DIGITS = 'zero one two three four five six seven eight nine'.split(' '), LONG = { a: S('ee ii:.8'), i: S('aa:.8 ii'), o: S('oo uu:.6'), u: S('uu') }, SMALL = new Set('the a an of to and or in on at is it its for with but as be was are from that than then this you your i he she we they them his her my me do so'.split(' '));
/** The shapes of one word, put on the list L as [shape, strength, seconds, stress]. */
function spell(word, L, stress) {
  let i = 0, vowels = 0; const n = word.length, first = L.length; while (i < n) {
    const c = word[i]; if (c === 'e' && i === n - 1 && n > 2 && vowels) break; // the silent e at the end
    if (LONG[c] && i === n - 3 && word[n - 1] === 'e' && !/[aeiouywxr]/.test(word[i + 1]) && n > 2) { for (const s of LONG[c]) L.push([s[0], s[1], s[2], stress]); vowels++; i++; continue; } // make, time, home
    let hit = null; for (const r of BY.get(c) || []) if (word.startsWith(r[0], i) && (!r[1] || i === 0) && (!r[2] || i + r[0].length === n)) { hit = r; break; } if (!hit) { i++; continue; } for (const s of hit[3]) L.push([s[0], s[1], s[2], stress]); if (/[aeiouy]/.test(hit[0])) vowels++; i += hit[0].length;
  } if (L.length === first) for (const c of word) { const k = c.charCodeAt(0); L.push([[DD, KK, SS, NN, PP, CH][k % 6], 0.8, C, stress], [[AA, EE, II, OO, UU][(k >> 3) % 5], 0.8, V, stress]); } // other alphabets: a syllable for every sign
}
/** A text as a track: when which shape, how strong; where words are stressed, where it pauses. dur: seconds there are for it. -> { n, at, len, id, w, T, hits: [seconds, strength], ends: [seconds] } */
export function track(text, dur = 0) {
  const L = [], hits = [], ends = [], words = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\d/g, (d) => ` ${DIGITS[d]} `).match(/[\p{L}'’]+|[.,;:!?…]+|[-–—]+/gu) || []; let loud = 0;
  for (const w of words) {
    if (!/\p{L}/u.test(w)) { const long = /[.!?…]/.test(w); L.push([SIL, 1, long ? 0.34 + (w.length > 1 && w[0] === '.' ? 0.25 : 0) : 0.17, 0, long ? 2 : 1, w]); continue; }
    const caps = w.length > 1 && w === w.toUpperCase() && /[A-Z]{2}/.test(w), low = w.toLowerCase().replace(/['’]/g, ''), stress = caps ? 1.35 : SMALL.has(low) ? 0.72 : low.length > 5 ? 1.08 : 1, k = L.length; spell(low, L, stress); if (L[k]) L[k][5] = stress; if (caps) loud++;
  }
  const n = L.length, at = new Float32Array(n), len = new Float32Array(n), id = new Uint8Array(n), wt = new Float32Array(n); let T = 0.06; const letters = (String(text).match(/[a-z]/gi) || []).length, sum = L.reduce((s, l) => s + (l[4] ? 0 : l[2]), 0), rest = L.reduce((s, l) => s + (l[4] ? l[2] : 0), 0); // people say about fourteen letters a second
  let pace = sum ? clamp(letters / 14 / sum, 0.8, 1.35) : 1; if (dur > 0 && sum * pace + rest > dur) pace = max(0.6 * pace, (dur - rest) / sum); let said = 0;
  for (let i = 0; i < n; i++) { const [k, w, t, stress, stop, more] = L[i], l = stop ? t : t * pace; at[i] = T; len[i] = l; id[i] = k; wt[i] = stop ? 0 : w * stress; if (stop === 2) { ends.push(T); if (/[?]/.test(more)) hits.push([max(0, T - 0.45), 1.3]); else if (/!/.test(more)) hits.push([max(0, T - 0.5), 0.9]); } else if (!stop && more >= 1 && (said++ % 3 === 0 || more > 1.2)) hits.push([T, more > 1.2 ? 1 : 0.55]); T += l; } hits.sort((a, b) => a[0] - b[0]);
  return { n, at, len, id, w: wt, T: T + 0.08, hits, ends, loud };
}
/** Somebody says something: his mouth, his brows and his hands go along with it. ms: how long it may take; loud: he shouts. Nothing: he is quiet again. */
export function say(p, text, ms = 0, { loud = false } = {}) { p.words = text ? { text, t0: typeof performance === 'undefined' ? 0 : performance.now(), dur: ms / 1000, loud } : null; return p.words; }

/** How much each shape opens a mouth that talks normally: the shapes are made for clear speech. */
const FULL = new Float32Array(28).fill(1); for (const [k, w] of [[TH, 0.75], [DD, 0.66], [KK, 0.66], [CH, 0.8], [SS, 0.8], [NN, 0.6], [RR, 0.85], [AA, 0.54], [EE, 0.9], [II, 0.85], [OO, 0.76], [UU, 1], [FF, 0.9]]) FULL[k] = w;
const TALK = ['so I told him we could just take the train and walk from there', 'no, really, you should have seen it, the line was all the way around the corner', 'I mean, it is not that far, maybe ten minutes if we hurry', 'and then she says, what do you mean, closed? It was open yesterday!', 'yeah, that is what I thought too, but nobody ever told me', 'we were supposed to meet at six, and it was almost seven when he called', 'honestly, the best one is the little place on the corner', 'did you hear about the apartment? They want two thousand more', 'okay, but listen, what if we go on Friday instead', 'my sister works over there, she knows everybody', 'I have no idea how they do it for that money', 'right, right, and what did he say?'], made = [], small = (i) => (made[i] ||= track(TALK[i]));
/** Lets p say some line of small talk, unless he is saying something already. */
export function chat(p, i) { const w = p.words, k = ((i % TALK.length) + TALK.length) % TALK.length; if (w && performance.now() < w.t0 + (w.dur || w.text.length * 0.08) * 1000) return w; say(p, TALK[k]).track = small(k); return p.words; }
/** What a face looks like besides: smile, brows up, inner brows up (+) or pulled down (-), eyes wide (+) or narrow (-), mouth open. */
const MOODS = {
  neutral: [0, 0, 0, 0, 0], friendly: [0.34, 0.08, 0.04, -0.08, 0], happy: [0.75, 0.16, 0.05, -0.22, 0.1], annoyed: [-0.34, 0, -0.72, -0.18, 0], angry: [-0.4, 0, -1, 0.12, 0.12], surprised: [0, 0.8, 0.5, 0.7, 0.3], afraid: [-0.2, 0.35, 0.95, 0.75, 0.3], pain: [-0.45, 0, -0.75, -0.7, 0.22], sad: [-0.35, 0, 0.7, -0.12, 0], busy: [-0.05, 0, -0.16, -0.12, 0],
};
/** The mood that goes with what somebody does, if nobody says another. */
const BY_STYLE = { selfie: 'happy', pose: 'happy', clap: 'happy', cheer: 'happy', dance: 'happy', laugh: 'happy', wave: 'friendly', talk: 'friendly', listen: 'friendly', give: 'friendly', scold: 'annoyed', shout: 'angry', shove: 'angry', punch: 'angry', guard: 'angry', preach: 'busy', gasp: 'surprised', cover: 'afraid', cower: 'afraid', duckaside: 'afraid', sore: 'pain', hurt: 'pain', rub: 'pain', fold: 'pain', reel: 'pain', work: 'busy', phone: 'neutral', hurry: 'busy', shuffle: 'busy' };
/** Names of motions that are the same to a face. */
const LIKE = { callstand: 'call', sittalk: 'talk', sitlisten: 'listen' };
/** What the mouth does in some recordings, by the share of the clip that is over: from, to, how wide, how far the eyes shut, how often a second it goes open and shut (0: it stays open). */
const YAWN = [0.24, 0.7, 0.95, 0.9, 0], COUGH = [0.16, 0.62, 0.4, 0.35, 2.4], LOUD = [0.03, 0.96, 0.55, 0.3, 4.4], CHEER = [0.08, 0.9, 0.6, 0, 0.9], CLIPS = { idle_yawn_01: YAWN, sit_chair_idle_yawn: [0.1, 0.72, 0.95, 0.9, 0], idle_cough_01: COUGH, sit_chair_idle_cough: COUGH, gestic_laugh_loud: LOUD, gestic_laugh_low: [0.05, 0.93, 0.28, 0.12, 4], cheer_01: CHEER, cheer_03: CHEER, cheer_04: CHEER, cheer_05: CHEER };

/**
 * One face. dice(): the person's own chance, 0 .. 1; bias: -1 .. 1, how he looks when he thinks of nothing.
 * update(dt, s, c, out, m): s as for the motion (style, look, words: see say(), mood: one of MOODS), c = { yaw, tilt: where the head points (radians, 0 = east, up is positive), to, up: where he should look, if s.look says so, moving, effort 0 .. 1, breath, clip, u: the recording that is played,
 * phone: he looks at a screen }; out from m on: sixteen numbers. Then `speaking` says whether he talks now, `beat` how hard he stresses a word, for the head and the hands.
 */
export function createFace({ dice = Math.random, bias = 0, seed = 0 } = {}) {
  let words = null, T = null, t = 0, own = null, ownT = 0, pause = dice() * 1.5, line = floor(dice() * TALK.length), i0 = 0, hit = 0, x = 0, y = 0, tx = 0, ty = 0, gx = 99, gy = 0, had = false, next = 0.4, shut = 0, blink = 0, away = 0, smile = 0, up = 0, inner = 0, lid = 0, open = 0, raise = 0, raiseT = 0, drift = seed * 9, W0 = 0, W1 = 0, W2 = 0, to0 = 0, lead = 0, K0 = 0, K1 = 0, K2 = 0, mouth = 0;
  /** Puts the shapes of the track at t into K0 .. K2 and W0 .. W2, the strongest three. What a fourth one would add is taken off all of them, so that none ever pops up. */
  function lips(tr, at, loud) {
    while (i0 < tr.n && tr.at[i0] + tr.len[i0] + 0.09 < at) i0++; let a = 0, b = 0, c = 0, d = 0, ka = 0, kb = 0, kc = 0, closed = 0;
    for (let i = i0; i < tr.n && tr.at[i] - 0.09 < at; i++) { const l = tr.len[i], h = l / 2 + 0.052, q = abs(at - tr.at[i] - l / 2) / h; if (q >= 1) continue; const k = tr.id[i], e = cos((q * PI) / 2), w = e * e * min(1.15, tr.w[i] * FULL[k] * (k >= AA ? loud : 1)); if (k === PP || k === FF) closed = max(closed, w); if (w > a) { d = c; c = b; kc = kb; b = a; kb = ka; a = w; ka = k; } else if (w > b) { d = c; c = b; kc = kb; b = w; kb = k; } else if (w > c) { d = c; c = w; kc = k; } else if (w > d) d = w; }
    const q = 1 - 0.85 * closed, f = (k, w) => (k === PP || k === FF ? w : w * q); K0 = ka; K1 = kb; K2 = kc; W0 = f(ka, max(0, a - d)); W1 = f(kb, max(0, b - d)); W2 = f(kc, max(0, c - d));
  }
  const me = {
    speaking: false, beat: 0, get mouth() { return mouth; },
    update(dt, s, c, out, m) {
      const style = LIKE[s.style] || s.style || '', M = MOODS[s.mood] || MOODS[BY_STYLE[style]] || MOODS.neutral; W0 = W1 = W2 = 0; drift += dt;
      // ---- words: given ones, or small talk of the crowd
      if (s.words !== words) { words = s.words || null; T = null; if (words) { T = words.track ||= track(words.text, words.dur); t = clamp((performance.now() - words.t0) / 1000, 0, 1e4); if (t < 0.4) t = 0; i0 = hit = 0; } }
      let on = false, tr = null, at = 0; if (T) { t += dt; if (t < T.T) { on = true; tr = T; at = t; } else if (own) own = null; }
      else if (style === 'talk' || style === 'call') { if (pause > 0) { pause -= dt; if (pause <= 0) { own = small((line = (line + 1 + floor(dice() * 4)) % TALK.length)); ownT = 0; i0 = hit = 0; } } else if (own) { ownT += dt * 1.02; if (ownT < own.T) { on = true; tr = own; at = ownT; } else { own = null; pause = style === 'call' ? 1.2 + dice() * 3.5 : 0.25 + dice() * 0.9; } } else pause = 0.3; } else { own = null; pause = min(pause, 0.4) || 0.2; }
      if (on) { lips(tr, at, words?.loud || M === MOODS.angry ? 1.55 : c.effort > 0.5 ? 1.15 : 1); while (hit < tr.hits.length && tr.hits[hit][0] < at) { const h = tr.hits[hit++][1]; if (dice() < 0.3 + 0.55 * h) { raise = h * (0.3 + 0.4 * dice()); raiseT = 0.18 + 0.2 * dice(); } me.beat = h; } if (tr.ends.length && dice() < dt * 0.35) blink = max(blink, 1e-3); }
      me.speaking = on; me.beat *= 1 - damp(7, dt); if (!on && style === 'listen' && raiseT < -2.5 - 3 * abs(bias) && dice() < dt * 0.4) { raise = 0.25 + 0.3 * dice(); raiseT = 0.3; } raiseT -= dt; if (raiseT < 0) raise -= raise * damp(6, dt);
      // ---- the recordings that need a mouth, and breath after running
      let wide = 0, press = 0; const R = c.clip && CLIPS[c.clip]; if (R && c.u > R[0] && c.u < R[1]) { const q = (c.u - R[0]) / (R[1] - R[0]), k = min(1, q * 4, (1 - q) * 4); wide = R[2] * k * (R[4] ? 0.35 + 0.65 * abs(sin(drift * PI * R[4])) : 1); press = R[3] * k; } const gasp = c.effort > 0.25 ? (c.effort - 0.25) * (0.2 + 0.16 * sin(c.breath || 0)) : 0;
      open += (max(wide, on ? 0 : M[4] * 0.6, on ? 0 : gasp) - open) * damp(wide ? 12 : 6, dt); if (open > 0.01 && !on) { K0 = AA; W0 = open; K1 = OO; W1 = wide > 0.6 ? open * 0.25 : 0; } mouth = W0 + W1 + W2;
      // ---- moods: the brows and the corners of the mouth take their time
      const q = damp(style === 'gasp' || s.mood === 'surprised' ? 14 : 4.5, dt), calm = 0.05 * sin(drift * 0.37 + seed) + 0.04 * sin(drift * 0.83); smile += (clamp(M[0] + bias * 0.09 + (c.glad || 0) + (on ? -0.35 * max(0, M[0]) : calm) - 0.2 * c.effort, -0.8, 1) - smile) * q; inner += (clamp(M[2] + calm * 0.8 + (c.phone ? -0.08 : 0) + (raise * 0.35), -1, 1) - inner) * q; lid += (clamp(M[3] - 0.5 * press - (c.phone ? 0.06 : 0), -1, 1) - lid) * q; up += (clamp(M[1] + raise, 0, 1) - up) * damp(raiseT > 0 ? 16 : 7, dt);
      // ---- the eyes jump and rest, and stay on a thing while the head moves under them: somebody who speaks looks away while he thinks and comes back at the end, somebody who listens stays with the other face
      const face = s.look != null && s.look !== 0; if (gx > 9) next = 0; if (!face && abs(wrap(c.to - to0)) > 0.3) { lead = 0.8; next = 0; } to0 = c.to + clamp(wrap(to0 - c.to), -0.3, 0.3); lead -= dt; /* he turns to something else: the eyes are there first */ if ((next -= dt) < 0 || (face !== had && (next = 0.3 + dice(), true))) {
        had = face; if (on && face) { away = away ? 0 : dice() < 0.45 ? 1 : 0; next = away ? 0.5 + dice() * 1.1 : 0.9 + dice() * 1.8; } else { away = 0; next = (face ? 0.5 : 0.35) + dice() * (face ? 2.2 : c.phone ? 0.8 : 1.9); }
        if (away) { tx = (dice() < 0.5 ? -1 : 1) * (0.16 + 0.16 * dice()); ty = dice() < 0.55 ? -0.08 - 0.12 * dice() : 0.06 + 0.1 * dice(); } else if (face) { tx = (dice() - 0.5) * 0.07; ty = (dice() - 0.55) * 0.06; } else { const k = c.phone ? 0.3 : 1; tx = (dice() - 0.5) * (c.moving ? 0.3 : 0.5) * k; ty = (dice() - 0.6) * 0.16 * k; }
        gx = (lead > 0 ? c.to : c.yaw) + tx; gy = clamp(c.tilt, -0.35, 0.2) + ty; if (!c.phone && dice() < (on ? 0.2 : 0.06)) blink = max(blink, 1e-3); // (every body in the shader blinks by itself every four seconds)
      }
      let ex, ey; if (c.phone) { ex = tx; ey = ty - 0.3; } else if (style === 'work' || style === 'lock') { ex = tx; ey = ty - 0.26; } else if (face) { ex = wrap(c.to + tx - c.yaw); ey = c.up + ty - c.tilt; } else { ex = wrap(gx - c.yaw); ey = gy - c.tilt; if (lead <= 0 && (abs(ex) > 0.42 || abs(ey) > 0.34)) next = min(next, 0.06); }
      ex = clamp(ex, -0.5, 0.5); ey = clamp(ey, -0.4, 0.3); if (sqrt((ex - x) ** 2 + (ey - y) ** 2) > 0.36) blink = max(blink, 1e-3); const k = damp(42, dt); x += (ex - x) * k; y += (ey - y) * k;
      if (blink > 0) { blink += dt / 0.19; if (blink >= 1) blink = 0; } shut = blink > 0 ? (blink < 0.35 ? sin((blink / 0.35) * PI * 0.5) : cos(((blink - 0.35) / 0.65) * PI * 0.5)) : 0;
      if (m + 16 > out.length) return; out[m] = max(shut, press); out[m + 1] = x; out[m + 2] = y; out[m + 3] = smile;
      out[m + 4] = K0; out[m + 5] = W0; out[m + 6] = K1; out[m + 7] = W1; out[m + 8] = K2; out[m + 9] = W2; out[m + 10] = OUTER; out[m + 11] = up; out[m + 12] = inner > 0 ? INNER : LOWER; out[m + 13] = abs(inner); out[m + 14] = lid > 0 ? WIDE : SQUINT; out[m + 15] = abs(lid);
    },
  }; return me;
}
