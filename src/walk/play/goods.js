// Everything one can buy, eat, wear and carry, and the money for it. The parts are in ./goods/: catalog.js what there is, icons.js and models.js how it looks, arms.js and hand.js how it is held and eaten,
// wear.js clothes, stands.js where it is sold in the street, hunt.js and tokens.js the sixty lost tokens, lost.js coins and lost things, rules.js breath, fares and trophies, bag.js the screens.
import './goods/goods.css';
import { ITEMS, WASTE, stock, priceOf, effect, call } from './goods/catalog.js';
import { picture } from './goods/icons.js';
import { H } from './goods/arms.js';
import { createHand, skin } from './goods/hand.js';
import { createWear } from './goods/wear.js';
import { createHunt } from './goods/hunt.js';
import { createLost, inside as insideOf } from './goods/lost.js';
import { createEnergy, ride, scratch, due, CAP } from './goods/rules.js';
import { near, basket, STAND } from './goods/stands.js';
import { createBag } from './goods/bag.js';
import { createToys } from './goods/toys.js';
import * as L from './goods/lines.js';
import { handOf } from './goods/lost.js';
import { dollars } from './store.js';
import { year } from '../../year.js';

for (const q of Object.values(ITEMS)) if (!('icon' in q)) Object.defineProperty(q, 'icon', { get: () => picture(q.art), enumerable: true }); // drawn when somebody looks
const PAID = ['Here you go.', 'Next!', 'Have a good one.', 'Napkins are over there.', 'You are all set.', 'Anything else?', 'Good choice.', 'Exact change. I like you.'];
const { min, max, hypot, cos, sin } = Math, rnd = Math.random, nyHour = () => { try { return +new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }) % 24; } catch { return 12; } }, nyMonth = () => { try { return +year.date.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'numeric' }); } catch { return year.date.getMonth() + 1; } };
const FLOWER = /^(rose|carnation|sunflower|bouquet|tulips|peonies|poinsettia|basil|tinytree)$/;

export function createGoods(play) {
  const { store, me, ui, ctl, walk } = play, D = store.data, energy = createEnergy(D.energy), parts = (D.part ||= {}); let hand = null, wear = null, hunt = null, lost = null, bag = null, toys = null, apps = false, open = false, tick = 0, healT = 0, acc = 0, birdT = 0, U = 0 /* the umbrella: 0 by itself, 1 open, -1 shut */, dry = 0, calm = -99, busk = 0, gustT = 60, told = 0, hungry = 0; const doing = { run: false, moving: false, seated: false };
  const wx = () => walk.view?.weather || {}, wet = () => (wx().rain || 0) > 0.06 || (wx().snow || 0) > 0.25, away = () => walk.inside || !!play.world || !!play.vehicle, W = () => ({ streets: walk.streets, props: walk.props, solids: walk.solids });
  const lid = document.createElement('div'), wind = document.createElement('div'), found = document.createElement('div'); lid.className = 'gd-lid'; wind.className = 'gd-wind'; wind.innerHTML = '<i></i>'; wind.hidden = lid.hidden = true; found.className = 'gd-found'; found.hidden = true; let foundT = 0;
  const note = (text, title = '', id = '', ms = 5200) => ui.note(text, { title, icon: id ? picture(ITEMS[id].art) : '', ms }), stat = (k, n = 1) => { store.add(k, n); tick = min(tick, 0.4); };

  // ---------------------------------------------------------------- in the hand
  const onHand = {
    bite(id, q, full) { store.heal((q.heal || 0) / (q.n || 5)); if (full > 0) parts[id] = full; else delete parts[id]; if (q.kind === 'food' && me.speed > 0.6 && /slice/i.test(id)) stat('folded'); },
    face(id, q) { gesture(id, q); },
    empty(id, q) {
      delete parts[id]; store.take(id); energy.ate(q); play.emit('use', { id }); stat('eaten'); (D.tasted ||= {})[id] = 1; D.stats.tasted = Object.keys(D.tasted).length; if (q.caf >= 0.8) { stat('coffees'); if (energy.jitter > 0.3 && told < 3) { told = 3; note('Your hands are doing something on their own. That was a lot of coffee.'); } else if (told < 1) { told = 1; note('Awake. For a while you can run twice as far.', '', id); } }
      if (energy.heavy > 3 && told < 2) { told = 2; note('That sits. A nap would be nice. Or a coffee.'); } const w = q.waste && WASTE[q.waste]; if (w) { store.give(w); hold(w, 1); if (!D.flags.litter) { D.flags.litter = 1; setTimeout(() => note('Litter baskets stand at most corners. E throws it in, G drops it. Everybody will know.', '', w, 7500), 900); } } else hold(null);
    },
    bones: (d, at) => wear?.bones(d, at), riding: () => toys?.riding,
  };
  hand = createHand(play, onHand); wear = createWear(play, skin, hand.group); toys = createToys(play, hand);
  hunt = createHunt(play, { found(t, n, P) { bag.news(); show(`<div class="gd-coin">${picture(['token'])}</div><div><b>${esc(t.name)}</b><p>${esc(t.fact)}</p><em>${n} of ${hunt.total}</em></div>`, 14); if (P) setTimeout(() => { store.earn(P[1], `Prize for ${n} tokens`); for (const id of P[2]) { store.give(id); wear.put(id); } ui.card(P[3], P[4], 'won', 6500); play.sound('won'); }, 3200); } });
  lost = createLost(play, hand, { note: (t) => note(t), coin: () => {}, lost(p) { if (!p) return false; const pool = ['glove', 'gloveright', 'wallet', 'keys', 'rabbit', 'wallet', 'keys', 'umbrella', 'scarfgray'].filter((id) => !((id === 'glove' || id === 'gloveright') && (store.has(id) || store.has('pair'))) && !(ITEMS[id].use === 'return' && store.has(id))), id = pool[Math.floor(rnd() * pool.length)]; return !!hand.lay(id, p[0], p[1], walk.streets.height(p[0], p[1], 0.2), { keep: true, lost: true, far: 90 }); } });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function show(html, sec) { found.innerHTML = html; found.hidden = false; void found.offsetWidth; found.classList.add('on'); foundT = sec; }

  const hold = (id, full, from) => { if (id && (!ITEMS[id] || !store.has(id))) return false; D.hand = id || null; return hand.hold(id || null, full ?? parts[id] ?? 1, from); };
  /** A small good thing: it helps once in a while, not once a second. */
  const soothe = (n) => { const t = play.t || 0; if (Math.abs(t - calm) < 60) return; calm = t; store.heal(n); };
  /** What a gesture at the face does when it is not food: smelling, playing, blowing. */
  function gesture(id, q) { if (q.use === 'smell') { note(L.pick(L.SMELL), '', id); soothe(2); } else if (q.use === 'bubbles') toys.start(id, q); else if (q.use === 'play') toys.tune((n) => { busk += n; if (n) { store.earn(n, 'For the music'); D.stats.busked = (D.stats.busked || 0) + n; } }); }
  /** Uses a thing the way it is meant. */
  function use(id) {
    const q = ITEMS[id]; if (!q || !store.has(id) || play.vehicle) return false; if (q.kind === 'food' || q.kind === 'drink') { hold(id); hand.eat(1); return true; } if (q.slot) return wear.is(id) ? wear.off(q.slot) : wear.put(id); play.emit('use', { id });
    switch (q.use) {
      case 'read': hold(id); play.sound('paper', me, 0.7); if (id === 'atlas' || id === 'subwaymap' || id === 'localstops') { const t = hunt.nearest(); if (t) { play.mark('token', { x: t.x + (rnd() - 0.5) * 90, y: t.y + (rnd() - 0.5) * 90, color: '#e2b252', name: 'A token, somewhere here', ring: 80, icon: '?', stay: true }); note(`Somebody has drawn a small circle near ${t.t.name}.`, '', id, 8000); D.flags.hinted = t.t.id; } else note('A beautiful map. You know all of it by now.', '', id); } else { note(L.pick(L.READ[id] || L.READ.post), q.name, id, 8000); } if (!(D.reads ||= {})[id]) { D.reads[id] = 1; stat('read'); } break;
      case 'open': U = hand.umbrella === id ? -1 : 1; if (U > 0) umbrella(id); break;
      case 'warm': hold(id); soothe(5); note('Warm. All ten of them.', '', id); if (id === 'handwarmers') { store.take(id); hold(null); } break;
      case 'mend': store.take(id); store.heal(q.heal || 5); play.sound('paper', me, 0.6); note(q.heal >= 40 ? 'Good as new. Nearly.' : 'Better.', '', id); if (hand.id === id) hold(null); break;
      case 'smell': case 'play': case 'bubbles': hold(id); hand.eat(1); break;
      case 'scratch': { store.take(id); const c = scratch(rnd()); play.sound('scratch', me, 0.7); if (c) { store.earn(c, 'Scratch ticket'); stat('scratched'); note(c >= 5000 ? `Three taxis in a row. ${dollars(c)}! You read it four times.` : `Three pretzels. You win ${dollars(c)}.`, '', id, 7000); if (c >= 5000) play.sound('won'); } else note(L.pick(['A pigeon, a taxi and a pigeon. Nothing.', 'Two crowns and a shoe. Almost is not a prize.', 'Nothing. The silver stuff stays under your nail all day.']), '', id); break; }
      case 'write': hold(id); note(D.flags.mailbox ? 'Written. Now a mailbox.' : 'You write: "Wish you were here. Rents are insane." Now you need a mailbox, one of the blue ones.', '', id, 7000); D.flags.mailbox = 1; break;
      case 'return': seek(id); break;
      case 'feed': hold(id); if (away()) note('Not in here.'); else { toys.seeds(() => { stat('fed'); if (!--D.seed) { store.take(id); if (!store.has(id)) hold(null); } }); D.seed = D.seed > 0 ? D.seed : 3; } break;
      case 'dog': treat(); break;
      case 'shake': hold(id); toys.shake(); note(L.pick(L.GLOBE), '', id); break;
      case 'music': hold(id); note('You read the back of it twice. All it needs now is a record player.', '', id); break;
      case 'flame': hold(id); note('It lights. The wind has an opinion.', '', id); break;
      default: if (toys.can(q.use)) { hold(id); toys.start(id, q); } else hold(id);
    } return true;
  }
  /** The nearest dog on a leash: its owner, or null. */
  function dogOf(r) { let b = null, bd = r; for (const p of walk.people?.walkers?.list || []) { if (p.with?.kind !== 'dog' || p.gone > 0.5) continue; const d = hypot(p.with.x - me.x, p.with.y - me.y); if (d < bd) { bd = d; b = p; } } return b; }
  function treat() {
    const p = away() ? null : dogOf(3.4), id = 'dogbiscuit'; if (!p) { hold(id); return note('No dog in sight. It keeps.', '', id); } if (hand.busy) return; const g = p.with;
    hand.reach({ act() { if (!store.take(id)) return; const k = 0.42 * g.size, x = g.x + cos(g.heading) * k, y = g.y + sin(g.heading) * k, z = g.z + 0.5 * g.size; hand.toss(id, x, y, z, () => { hand.crumb({ x, y, z }, 3); play.sound('eat', g, 0.5); ui.say('', L.pick(L.DOG), 0, p); stat('dogs'); soothe(3); }); } });
  }
  function umbrella(id = null) { const own = id && ITEMS[id]?.brolly ? id : ['redumbrella', 'goodumbrella', 'clearumbrella', 'umbrella'].find((k) => store.has(k)); hand.rain(own || null); return own; }
  /** Out of the hand or the bag onto the ground in front of you. */
  function throwDown(id = hand.id) {
    if (!id || !store.has(id) || play.vehicle) return false; if (walk.inside && /car|bus/.test(walk.ins.state?.kind)) { note('Not in here. Everybody is pretending not to look.'); return false; } const q = ITEMS[id], full = id === hand.id ? hand.full : parts[id] ?? 1; store.take(id); if (hand.id === id) hold(store.has(id) && !q.trash ? id : null); if (wear.is(id) && !store.has(id)) wear.apply(); if (!store.has(id)) delete parts[id]; const a = me.heading, x = me.x + cos(a) * 0.7 - sin(a) * -0.18, y = me.y + sin(a) * 0.7 + cos(a) * -0.18, z = (play.world || walk.ins?.world)?.height?.(x, y, me.z) ?? me.z;
    hand.toss(id, x, y, z + 0.03, () => { hand.lay(id, x, y, z, { full, mine: true, inside: walk.inside, t: q.trash ? 240 : 900 }); play.sound('drop', me, 0.5); }); if (q.crumbs) hand.crumb({ x, y, z: z + 0.2 }, 5);
    if (q.trash) { stat('littered'); if (!walk.inside && rnd() < 0.55) setTimeout(() => { const p = someone(7); if (p) ui.say('', play.folk?.line?.('litter', p) || L.pick(L.LITTER), 0, p); }, 1100); } return true;
  }
  function someone(r) { let b = play.cast?.near?.(me.x, me.y, r) || null, bd = b ? hypot(b.x - me.x, b.y - me.y) : r; for (const L of [walk.people?.walkers?.list, walk.inside || play.world ? null : walk.people?.scenes?.list]) for (const p of L || []) { if (p.x == null || p.dead) continue; const d = hypot(p.x - me.x, p.y - me.y); if (d < bd && Math.abs((p.z || 0) - me.z) < 1.5) { bd = d; b = p; } } return b; }
  function giveAway(id) {
    const q = ITEMS[id], p = someone(3.2); if (!q || !store.has(id)) return false; if (!p) { note('Nobody close enough. Walk up to somebody.'); return false; } if (hand.busy) return false; if (lost.quest?.p === p && lost.quest.id === id) { lost.give(); return true; } const k = q.trash ? 'trash' : FLOWER.test(id) ? 'flower' : q.brolly ? 'brolly' : q.kind === 'thing' ? 'thing' : q.kind, G = (p.leg || p.ox != null) && !p.folk && !p.seat && !p.lead && !p.with ? play.folk?.hold?.(p, 'gift') : null, free = (ms) => G && setTimeout(() => G.why === 'gift' && G.free?.(), ms), says = () => { const gift = play.folk?.gift?.(p, id, q); ui.say(p.name || '', typeof gift === 'string' ? gift : L.pick(L.THANKS[k]), 0, p); };
    p.turn?.(me); G?.face?.(me)?.look?.(me); if (k === 'trash') { says(); free(2200); return false; }
    if (wear.is(id) && store.count(id) < 2) wear.off(q.slot); hand.pass(id, () => (!p.dead && hypot(p.x - me.x, p.y - me.y) < 4.5 ? handOf(p) : null), (ok) => { if (!ok || !store.take(id)) return free(0); delete parts[id]; if (hand.id === id) hold(null); if (wear.is(id)) wear.apply(); G?.pose?.('give', 1); says(); free(2800); stat('given'); soothe(3); play.sound('pickup', me, 0.5); }); return true;
  }
  function pickUp(Q) { if (!hand.busy) hand.pick(Q, (quit) => got(Q, quit)); }
  function got(Q, quit) { store.give(Q.id); if (quit) return; if (Q.full < 1) parts[Q.id] = Q.full; play.sound('pickup', me, 0.7); const q = ITEMS[Q.id]; if (store.has('glove') && store.has('gloveright')) { store.take('glove'); store.take('gloveright'); store.give('pair'); stat('pairs'); note('Left meets right. After all this time.', 'A pair of red gloves', 'pair', 7000); play.sound('won'); return; } if (q.use === 'return' && Q.lost) return seek(Q.id); if (!hand.id) hold(Q.id, Q.full); else note(q.note || '', q.name, Q.id); }
  /** Something with an owner: give it back or keep it. */
  async function seek(id) {
    if (lost.quest?.id === id) return note(`${lost.quest.w.name} is on your map.`, '', id); const w = ((D.found ||= {})[id] ||= insideOf(id)); hold(id); const O = [{ text: id === 'rabbit' ? 'Look for whoever is missing it' : `Look for ${w.name}`, value: 'seek' }, ...(w.cash ? [{ text: 'Keep the money', value: 'keep', note: dollars(w.cash) }] : []), { text: 'Later', value: '' }], v = await ui.ask({ text: `${ITEMS[id].name}. ${w.text}`, options: O });
    if (v === 'seek') { if (away() || !lost.seek(id, w)) note('Not here. Try again out on the street.', '', id); else note(id === 'rabbit' ? 'Somebody is searching the sidewalk not far from here. Look at the map.' : `${w.name} cannot be far. Look at the map.`, '', id, 7000); delete D.found[id]; if (!lost.quest) D.found[id] = w; } else if (v === 'keep') { delete D.found[id]; store.take(id); hold(null); store.earn(w.cash, 'Found in a wallet'); stat('kept'); note('Nobody saw it. You did.', '', id); }
  }
  function toBin(b) { if (hand.id && b && !hand.busy) hand.reach({ act: () => binned(b) }); }
  function binned(b) { const id = hand.id, q = ITEMS[id]; if (!id || !store.take(id)) return; hold(null); hand.toss(id, b.x, b.y, me.z + 0.72, () => { play.sound('bin', b, 0.7); stat('binned'); const n = D.stats.binned; if (q.deposit) store.earn(q.deposit, 'Bottle deposit'); if (n % 10 === 0) { store.earn(500, 'From a sanitation worker'); note('A sanitation worker saw that. He gives you five dollars and says nothing.', '', id); } else store.earn(25, 'Found at the litter basket'); }); }

  // ---------------------------------------------------------------- buying
  const menu = (trade, seed = 0, o = {}) => stock(trade, seed, { month: nyMonth(), hour: nyHour(), name: o.name || '' }).map((id) => { const q = ITEMS[id], free = trade === 'cart' && D.stats.tokens >= 60 && q.caf; return { id, name: q.name, price: free ? 0 : priceOf(id, seed, { rain: wet() ? 1 : 0, dear: o.dear || 1 }), icon: q.icon, note: q.note, good: effect(q), have: store.count(id), kind: q.kind }; });
  /** One purchase. Returns what is said, or false. */
  function buy(it) {
    const q = ITEMS[it.id]; if (!q || !store.pay(it.price, q.name)) return false; play.sound(it.price ? 'cash' : 'pickup', me, 0.7); stat('bought'); if (q.here) { store.heal(q.heal || 0); energy.ate(q); stat('eaten'); (D.tasted ||= {})[it.id] = 1; D.stats.tasted = Object.keys(D.tasted).length; play.sound(q.kind === 'drink' ? 'drink' : 'eat', me, 0.7); return L.HERE[it.id] || 'You have it right here.'; }
    store.give(it.id); if (q.slot && !wear.worn[q.slot]) { wear.put(it.id); return 'You keep it on.'; } return L.pick(PAID);
  }
  /** Whoever sells here holds it out: the man in the cart, the one in the newsstand. Shops have people of their own. */
  function sells() { if (away()) return; let b = null, bd = 2.9; for (const L of [walk.people?.scenes?.list, walk.people?.walkers?.list]) for (const p of L || []) { if (!p.fixed || !(p.small || p.sells) || p.dead) continue; const d = hypot(p.x - me.x, p.y - me.y); if (d < bd) { bd = d; b = p; } } const G = b && !b.folk ? play.folk?.hold?.(b, 'sell') : null; if (!G) return; G.face?.(me)?.look?.(me)?.pose?.('give', 1.2); setTimeout(() => G.why === 'sell' && G.free?.(), 1900); }
  /** Opens a counter and does all the buying; done when it is closed. What was bought last to eat or drink is then in your hand. */
  async function counter({ title = 'Counter', sub = '', trade = 'deli', seed = 0, name = '', dear = 1, id = '' } = {}) {
    if (open) return null; open = true; let fresh = null, n = 0, tip = trade === 'cafe' && rnd() < 0.45; const got = []; try {
      await ui.shop({ title, sub, items: () => menu(trade, seed, { name: name || title, dear }), buy(it) { let r = buy(it); if (r) { n++; got.push(it.id); const q = ITEMS[it.id]; if (!q.here && !q.slot && (q.kind === 'food' || q.kind === 'drink' || !fresh)) fresh = it.id; if (tip) { tip = false; r = L.pick(L.TIPS); } } return r; } });
    } finally { open = false; } if (n && /cart$/.test(trade) && id && !(D.carts ||= {})[id] && Object.keys(D.carts).length < 40) { D.carts[id] = 1; stat('cartsSeen'); } if (fresh && store.has(fresh) && !play.vehicle) { hold(fresh, 1, trade === 'machine' ? 'low' : 'out'); sells(); const q = ITEMS[fresh]; if (q.kind === 'food' || q.kind === 'drink') { hungry = 30; if (!D.flags.eat) { D.flags.eat = 1; note(`E to ${q.kind === 'drink' ? 'drink' : 'eat'}, G to drop it, B for your bag.`, '', fresh, 7000); } } } return got;
  }
  function atStand(s) {
    const { kind, id, x, y, seed } = s; if (kind === 'bin') return toBin({ x, y }); if (kind === 'mail') return mail(); if (kind === 'box') { if (store.count(id) >= 2) return note('You have two of these already. Leave some for the others.', '', id); store.give(id); play.sound('paper', me, 0.7); if (!hand.id) hold(id, 1, 'out'); else if (!hand.busy) hand.reach(); return note(L.pick(L.FREEBIE), ITEMS[id].name, id); }
    const Z = STAND[kind]; if (!Z) return; const h = nyHour(); return counter({ title: kind === 'cart' && h < 10 ? 'Coffee and breakfast' : (kind === 'fruit' || kind === 'flowers') && id ? id : Z[0], sub: Z[1], trade: Z[2], seed, id: /cart$/.test(kind) ? `${Math.round(x)},${Math.round(y)}` : '' });
  }
  function mail() { if (!hand.busy) hand.reach({ act: posted }); }
  function posted() { const id = ['postcard', 'greeting'].find((k) => store.has(k)); if (!id || !store.take(id)) return; if (hand.id === id) hold(null); play.sound('paper', me, 0.8); stat('mailed'); note(L.pick(['It falls down with a soft clack. Pickup is at five. They say.', 'Gone. Somebody will put it on a refrigerator.']), '', id); }
  /** What the E key could do here for this part. */
  function offer() {
    if (toys.riding) return toys.offer(); if (play.vehicle || me.mode === 'down' || open) return null; let best = null; const put = (text, d, run) => { if (!best || d < best.d) best = { text, d, run }; }, id = hand.id, q = id && ITEMS[id];
    for (const l of hand.lying) { const d = hypot(l.x - me.x, l.y - me.y); if (d < 1.5 && Math.abs(l.z - me.z) < 1.3 && !l.inside === !walk.inside) put(`Pick up ${call(ITEMS[l.id])}`, d * 0.7 + (l.mine && ITEMS[l.id].trash ? 0.6 : 0), () => pickUp(l)); }
    const o = lost.offer(); if (o) put(o.text, o.d, o.run); const v = hall(); if (v) put(v.text, v.d, v.run); if (q?.trash) { const b = can(); if (b) put('Throw it away', b.d * 0.2, () => toBin(b)); } if (id === 'dogbiscuit' && !away() && dogOf(2.4)) put('Give the dog a biscuit', 0.4, treat); if (!away()) { const s = near(W(), me.x, me.y); if (s && !(hungry > 0 && s.kind !== 'bin' && q && !q.trash)) { const c = { ...s }; if (s.kind === 'bin') { if (q?.trash) put('Throw it away', 0.1 + s.d * 0.2, () => atStand(c)); } else if (s.kind === 'mail') { if (store.has('postcard') || store.has('greeting')) put('Mail the card', s.d, () => atStand(c)); } else if (s.kind === 'box') { if (s.id) put(`Take a copy of ${ITEMS[s.id].name}`, s.d, () => atStand(c)); } else put(STAND[s.kind][3], s.d, () => atStand(c)); if (s.kind !== 'bin' && s.kind !== 'mail' && q?.trash) { const b = basket(W(), me.x, me.y); if (b) put('Throw it away', b.d * 0.25, () => toBin(b)); } } }
    if (q && !hand.eating && (q.kind === 'food' || q.kind === 'drink')) put(`${q.kind === 'drink' ? 'Drink' : 'Eat'} ${call(q)}`, hungry > 0 ? 0.3 : 2.6, () => { hungry = 0; use(id); }); return best;
  }
  // ---------------------------------------------------------------- the snack machine in the station halls
  function hall() { const m = toys.machine; if (!m || !walk.inside) return null; const d = hypot(m.x - me.x, m.y - me.y); return d < 1.7 ? { text: 'Use the snack machine', d: d * 0.6, run: () => counter({ title: 'Snack machine', sub: 'Takes cards, coins and sometimes your money', trade: 'machine', seed: m.seed }) } : null; }
  /** The trash can in the station hall (src/live/station.js puts it there). */
  function can() { const S = walk.inside && walk.ins?.state, h = S?.kind === 'hall' && S.hall; if (!h) return null; const x = h.X - (h.W || 5.6) + 0.42, y = h.Y + 2.55, d = hypot(x - me.x, y - me.y); return d < 1.8 ? { x, y, d } : null; }
  /** The gate or the driver asks: takes the fare and says what it was. kind: 'train' | 'bus' */
  function tap(kind = 'train') {
    const R = (D.rides ||= []), now = Date.now(), r = ride(R, now, kind), bus = kind === 'bus'; if (r.cents && !store.pay(r.cents, bus ? 'Bus fare' : 'Subway fare')) { store.touch(); return bus ? 'You are short. The driver looks at you, sighs and waves you on' : 'You are short. A stranger holds the gate open: "Go, go."'; }
    R.push([now, r.cents, kind]); if (R.length > 40) R.shift(); store.touch(); play.sound('card-ok', me, 0.8); if (!bus && !play.vehicle && !hand.busy) hand.reach({ keep: 0.1 }); if (r.why === 'cap') { if (!D.flags.capped) { D.flags.capped = 1; stat('capped'); } return 'Tapped in. Free: twelve rides paid in seven days'; } if (r.why === 'transfer') return 'Tapped in. Free transfer'; return `Tapped in. ${dollars(r.cents)}.00, ride ${r.n} of ${CAP}`;
  }
  /** Pigeons find every crumb. */
  function pigeons() { const B = hand.bits; if (!B.length) return; const L2 = walk.birds?.list || []; let n = 0; for (const b of L2) { if (b.st >= 3 || n > 9) continue; let c = null, cd = 11; for (const q of B) { if (!q.down) continue; const d = hypot(q.x - b.x, q.y - b.y); if (d < cd) { cd = d; c = q; } } if (!c) continue; n++; if (cd < 0.2) { c.t = min(c.t, 0.3); b.st = 1; b.t = 0.5; b.n = 2; if (!D.flags.fed) { D.flags.fed = 1; stat('fed'); } } else if (hypot(c.x - me.x, c.y - me.y) > 0.62) { b.st = 2; b.t = 3; b.tx = c.x + (rnd() - 0.5) * 0.12; b.ty = c.y + (rnd() - 0.5) * 0.12; } } }
  function trophies() { const G = (D.awards ||= {}); D.stats.fullset = ['hat', 'eyes', 'neck', 'coat', 'back'].every((s) => wear.worn[s]) ? 1 : D.stats.fullset || 0; if (wear.worn.hat === 'crown') D.stats.crowned = 1; const a = due(D.stats, G)[0]; if (!a || foundT > 0 || ui.busy || wind.parentElement?.querySelector?.('.pl-card.on')) return; G[a.id] = Date.now(); store.touch(); bag.news(); play.sound('award', me, 0.7); show(`<div class="gd-cup">${picture(ITEMS[a.item].art)}</div><div><b>${esc(a.name)}</b><p>${esc(a.text)}</p><em>Trophy ${Object.keys(G).length}</em></div>`, 6); }

  bag = createBag(play, { hand: { get id() { return hand.id; } }, wear, use, hold, giveAway, throwDown, part: (id) => (id === hand.id ? hand.full : parts[id] ?? 1) });
  play.on('bag', ({ id }) => { if (!id || store.has(id)) return; if (hand.id === id) hold(null); if (hand.umbrella === id) hand.rain(null); if (ITEMS[id]?.slot) wear.apply(); }); // whoever took it: what is gone is neither held nor worn nor open
  const api = {
    ITEMS, menu, counter, tap, use, hold, buy, giveAway, throwDown, energy, bag, hand, wear, hunt, lost, toys, get held() { return hand.id; },
    /** Lies in the street until somebody takes it. */ drop: (id, x, y, z = 0.15, o = {}) => hand.lay(id, x, y, z, { keep: false, t: 900, ...o }), offer,
    move(inp, dt) { if (play.vehicle) return false; if (toys.move(inp, dt)) return true; if (H.low > 0) { const k = 1 - 0.85 * H.low; inp.x *= k; inp.y *= k; } if (inp.run && energy.jog < 0.995) { inp.x *= energy.jog; inp.y *= energy.jog; } return false; }, // out of breath one still jogs
    back() { if (toys.riding) { toys.stop(); return true; } return false; },
    update(dt, inside) {
      if (!apps && walk.phone?.addApp) { apps = true; const hud = document.querySelector('.wk-hud'); hud?.append(wind, found); hud?.parentElement?.append(lid); bag.apps(walk.phone); hand.warm(); wear.apply(); if (D.hand && store.has(D.hand)) hold(D.hand); } if (ctl.take('bag') && !ctl.st.grab) { if (walk.phone?.on) walk.phone.close(); bag.show('things'); } if (ctl.take('drop') && hand.id && !play.vehicle) throwDown();
      doing.run = me.mode === 'run' && me.speed > 3.6 && !play.vehicle && !toys.riding; doing.moving = me.speed > 0.3; doing.seated = !!me.seat || !!play.vehicle; const e = energy.step(dt, doing); if ((healT += e.heal) >= 1 && store.health > 0) { store.heal(Math.floor(healT)); healT %= 1; } else if (store.health >= 100) healT = 0; H.shiver = e.jitter; const lo = e.wind < 0.97; if (wind.hidden === lo) wind.hidden = !lo; if (lo) { const w = Math.round(e.wind * 100); if (w !== acc) { acc = w; wind.firstChild.style.transform = `scaleX(${w / 100})`; wind.classList.toggle('low', e.blown); } } if (lid.hidden !== !e.lid) lid.hidden = !e.lid; if (e.lid) lid.style.setProperty('--k', e.lid.toFixed(2)); hungry = max(0, hungry - dt);
      const up = !inside && !play.world && !play.vehicle && me.mode !== 'down', rains = up && wet(); dry = rains ? 4 : dry - dt; if (!rains && dry <= 0 && U < 0) U = 0; if (up && (U > 0 || (U === 0 && dry > 0))) { if (!hand.umbrella) umbrella(); } else if (hand.umbrella) hand.rain(null); if (hand.umbrella && rains && !D.stats.dry && !play.busy) stat('dry');
      if (hand.umbrella && rains && ITEMS[hand.umbrella].brolly === 1 && (gustT -= dt) < 0) { gustT = 70 + rnd() * 140; hand.gust(2.6); play.sound('gust', me, 0.8); const id = hand.umbrella; if (rnd() < 0.4) setTimeout(() => { if (store.take(id)) { U = 0; hand.rain(null); stat('flipped'); note('The wind turns it inside out, and that was that. Five dollars well spent.', '', id, 7000); if (wet() && !store.has(id)) gustT = 90; } }, 2300); else note('The wind turns it inside out. You turn it back with dignity.', '', id); }
      if ((birdT -= dt) < 0) { birdT = 0.7; pigeons(); } if ((tick -= dt) < 0) { tick = 2.5; trophies(); D.energy = energy.save(); } if (foundT > 0 && (foundT -= dt) <= 0) { found.classList.remove('on'); setTimeout(() => { if (foundT <= 0) found.hidden = true; }, 500); }
      const t = play.t || 0; toys.update(dt, inside); lost.update(dt, inside); hunt.update(dt, inside, t); hand.update(dt, inside); wear.update();
    },
    reset() { toys.stop(true); hand.reset(); lost.reset(); hunt.reset(); lid.hidden = wind.hidden = found.hidden = true; foundT = 0; open = false; },
  }; return api;
}
