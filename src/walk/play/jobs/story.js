// The Upstairs: a story in twelve chapters. A roof one may keep as long as there is music on it, a lease torn in four, and the people who have the parts.
import { SPOT, lastPart, sunrise } from './spots.js';
import { START } from './start.js';
import { fragile, usd, ride } from './work.js';
import { track, clamp, dist } from './ground.js';
import { SIGHTS } from './photo.js';
import { roof } from './roof.js';
import { alive, spawnCar } from './rides.js';
const L = (J, p) => J.local(p);
const chapter = (n, o) => ({ kind: 'story', n, id: `c${n}`, after: [`c${n - 1}`], ...o });

// 2 ---------------------------------------------------------------- the cake
const cake = chapter(2, {
  title: 'Handle Like Eggs', who: 'may', at: SPOT.bakery, need: ['car'], pay: 9000, worth: usd(9000), text: 'Four tiers, eighty guests, one bridge. May bakes them, Teddy drops them. This one you drive.',
  steps: (J) => [
    { do: 'talk', who: 'may', at: SPOT.bakery, text: 'Talk to May', goal: 'Go to May’s bakery, Grand and Eldridge', name: 'May’s bakery', begin: (j) => j.actors.want('teddy', { at: [SPOT.bakery[0] + 0.00003, SPOT.bakery[1] + 0.00002] }),
      lines: [['may', 'Eighty people in Fort Greene turn fifty tonight. Together. It is a twins thing, it got out of hand.'], ['teddy', 'Four tiers. I dropped the last one. I dropped the one before the last one. I hear them fall when I sleep.'], ['may', 'So you drive. No jumps, no sudden love for the brakes. And the box comes back to me.'], ['you', 'Why the box?'], ['may', 'My grandmother kept one of ours in a frame. You get to see it when the cake is in one piece.']] },
    { do: 'mount', by: 'car', ride: { type: 'wagon', col: 0xe9dfc9 }, at: SPOT.bakery, goal: 'Put the cake in the car and get in', begin: (j) => j.carry('cake') },
    { do: 'go', check: true, by: 'car', to: SPOT.greene, road: true, r: 13, stop: true, time: 780, late: 'The candles burned down. The twins are fifty-one now.', name: 'Fort Greene Park', goal: 'Bring the cake over the bridge to Fort Greene Park', rules: [fragile('That was the cake. It is now a very good pudding.')], begin(j) { j.carry(null); j.data.whole ??= 100; delete j.data.bumps; j.chat([['teddy', 'I am on the phone, not in the car. May says I make the cake nervous.'], ['teddy', 'It leans left in right turns. That is physics. I failed physics, but I have seen it.'], ['teddy', 'Did you know Jo danced at our engagement? On the bakery table. She was seventy-two. The table was older.'], ['you', 'Where is she, Teddy?'], ['teddy', 'I thought you knew. Everybody thinks somebody else knows.']]); } },
    { do: 'give', check: true, who: 'twin', at: SPOT.greene, as: { seed: 0.42 }, name: 'the cake', text: 'Hand over the cake', goal: 'Carry the cake to the party', begin(j) { j.data.names = { twin: 'Loretta' }; j.carry('cake'); j.actors.want('twin2', { at: [SPOT.greene[0] + 0.00002, SPOT.greene[1] + 0.00002], seed: 0.42, move: 'talk' }); }, rules: [fragile('That was the cake, ten feet from the finish.')],
      lines: (j) => [['twin', j.data.whole > 80 ? 'It is perfect. It is almost too straight. Did you use a level?' : j.data.whole > 40 ? 'It leans. So do we. We love it.' : 'Is this... the style now? We will say it is the style now.'], ['twin', 'Fifty years, and we have never agreed on a cake. Tell May: this one.']] },
    { do: 'mount', by: 'car', goal: 'Back to the car', if: (j) => !!j.rides.thing }, { do: 'go', check: true, by: 'car', to: SPOT.bakery, road: true, r: 14, stop: true, name: 'May’s bakery', goal: 'Back to May', begin(j) { j.chat([['roz', 'I hear a bridge. Take it slowly at the top. Not for the car. For the view.']]); } },
    { do: 'talk', who: 'may', at: SPOT.bakery, text: 'Show May the empty box', goal: 'Tell May how it went', lines: [['may', 'They called. They cried. One of them took the top tier home in a taxi, alone.'], ['may', 'Here. It hung over the oven for years, so it smells of sesame. Jo wrote it on our lid and tore it herself.'], ['', '“As long as somebody plays...” The rest is torn off.'], ['you', 'Plays what?'], ['may', 'Josephine? Everything. Ask the people who were loud.']] },
  ],
  style: [['Not a crumb', (J) => J.data.whole > 85], ['Before the candles', (J) => J.stat.t < 900]], won: (J) => lastPart(J, 1), lost: null, end: (J) => J.meter(null),
});

// 3 ---------------------------------------------------------------- the man with the umbrella
const umbrella = chapter(3, {
  title: 'The Man with the Umbrella', who: 'roz', at: SPOT.corner, need: ['train'], pay: 6000, worth: usd(6000), text: 'Desmond Pell checks the hinges every day at the same hour. Then he goes to see somebody. Roz would like to know whom. On foot, by train, unseen.',
  steps: () => [
    { do: 'talk', who: 'roz', at: SPOT.corner, goal: 'Meet Roz on Second Avenue at Fourth Street', name: 'Roz, on Second Avenue', text: 'Talk to Roz', lines: [['roz', 'You call that boring? You look like a poster. Never mind. Hands in the pockets, think of taxes.'], ['roz', 'He comes at the same minute every day, looks at the hinges and leaves by train. I would follow him myself, but he knows my walk. Everybody knows my walk.']], leaves: true },
    { do: 'go', to: SPOT.door, r: 34, foot: true, name: 'The Upstairs', goal: 'Wait near the door at Sixth Street', begin: (j) => j.actors.want('pell', { at: SPOT.door, move: 'text' }), done: (j) => j.chat([['roz', 'There he is. Charcoal coat, umbrella, no cloud in the sky. Stay back. If he turns round, be a lamppost.']]) },
    { do: 'tail', check: true, who: 'pell', way: [SPOT.door, [-73.98995, 40.72455], SPOT.stairs], far: 60, goal: 'Follow Pell. Keep your distance', caught: 'He raised his umbrella an inch. In his language that is a shout.', lost: 'He turned a corner and became the crowd.', lines: [[0.2, 'Yes, Mother. No, Mother. I am wearing it.'], [0.5, 'It is a roof, Mother. People do not get attached to a roof.'], [0.8, 'I know who danced there. I was there. I was six, I held the coats.']] },
    { do: 'shadow', check: true, who: 'pell', from: 'F14', to: 'D15', dir: 'N', track: 'the uptown F', goal: 'Stay behind him on the subway', out: 'Pardon me. Pardon. Thank you. This is mine.' },
    { do: 'plan', async run(j) { const S = j.station('D15'); if (!j.street) { j.play.ui.note('He went up to the street at Rockefeller Center.'); } j.data.out = { x: S.x, y: S.y }; return true; } },
    { do: 'go', check: true, to: SPOT.rock, r: 30, foot: true, goal: 'He went up. Find him at Rockefeller Center', name: 'Rockefeller Center', begin(j) { j.actors.want('pell', { at: SPOT.rock, move: 'talk' }); j.actors.want('owner', { at: [SPOT.rock[0] + 0.00002, SPOT.rock[1] + 0.00001], seed: 0.83, move: 'listen', look: (l) => !l.female && l.old }); } },
    { do: 'photo', who: 'pell', of: (j) => { const r = j.actors.rec('pell') || L(j, SPOT.rock); return { get x() { return r.x; }, get y() { return r.y; }, live: true, low: 0, name: 'the two of them', high: 1.8, wide: 1.2, far: 45 }; }, goal: 'Take a picture of who he meets, from a distance', rules: [(j) => { const p = j.actors.body('pell'); return p && dist(p, j.me) < 5 ? 'He looked straight into the lens. It is a good picture. It is the wrong one.' : null; }] },
    { do: 'scene', with: 'pell', lines: [['owner', 'And the woman, this Josephine?', 'wide'], ['pell', 'No trace, Mr. Zimmer. Not a card, not a call. If nothing is played up there by the last sunrise, the matter closes itself.', 'wide'], ['owner', 'My father shook her hand on it. He came home whistling. He never whistled.', 'close'], ['pell', 'One cannot file a whistle.', 'close']], shots: null },
    { do: 'say', hold: true, lines: [['roz', 'Zimmer’s boy. So it is his roof now. Send me the picture. Oh, that is sharp. Look at that. Pell’s shoes are untied.'], ['roz', 'By the last sunrise, he says. Then we have a date. Good. I work better when it is too late.']], done(j) { j.actors.leave('pell'); j.actors.leave('owner'); } },
  ],
  style: [['Never seen', (J) => (J.data.sus || 0) < 0.6], ['By train', (J) => J.stat.train === 1]],
});

// 4 ---------------------------------------------------------------- the drum
const boom = chapter(4, {
  title: 'The Missing Boom', who: 'imani', at: SPOT.plaza, need: ['train'], pay: 7000, worth: usd(7000), text: 'The Second Avenue Local plays Diversity Plaza in Jackson Heights in twenty minutes. Eleven horns. No drum.',
  steps: () => [
    { do: 'talk', who: 'imani', at: SPOT.plaza, goal: 'Meet Imani at Diversity Plaza in Jackson Heights', name: 'Diversity Plaza', text: 'Talk to Imani', begin: band, lines: [['imani', 'You are Roz’s person. Good shoes? You will need shoes. My drum is gone.'], ['imani', 'My cousin put it on the sidewalk at Corona Plaza to answer the phone. One phone call! It is thirty inches across, it says LOCAL on it, and nobody saw it.'], ['you', 'I will ask around.'], ['imani', 'Ask loudly. That is how it works here. Four stops on the 7, or run.']] },
    { do: 'all', id: 'ask', check: true, time: 1200, late: 'They started without the drum. It sounded like eleven people looking for their keys.', n: 3, goal: (j) => `Ask around Corona Plaza: ${j.engine.notes?.got || 0} of 3`, list: () => [
      { do: 'talk', who: 'juana', at: SPOT.corona, as: { seed: 0.21, move: 'work', name: 'Juana' }, text: 'Ask at the tamales cart', lines: [['juana', 'A drum? I thought it was a table. A boy had a table. He went to the barber with it.']] },
      { do: 'talk', who: 'barber', at: SPOT.barber, as: { seed: 0.66, move: 'stand', name: 'Fausto' }, text: 'Ask the barber', lines: [['barber', 'He wanted a haircut for the drum. I said the drum has no hair. We both laughed. Then he went up toward 111th.']] },
      { do: 'talk', who: 'kid', at: SPOT.tacos, as: { seed: 0.93, move: 'text', name: 'Wilmer' }, text: 'Ask the kid with the phone', lines: [['kid', 'The big drum? My brother has it. We did not steal it. It was alone. It is at the Unisphere, we are using it as a goal.'], ['you', 'As a goal?'], ['kid', 'Half a goal.']] }] },
    { do: 'take', check: true, what: 'drum', at: SPOT.globe, name: 'the drum', goal: 'Get the drum at the Unisphere', begin(j) { j.actors.want('kid2', { at: [SPOT.globe[0] + 0.00005, SPOT.globe[1] + 0.00003], seed: 0.94, name: 'Edwin', move: 'cold' }); }, done(j) { j.chat([['kid2', 'You can have it. We were losing anyway.'], ['you', 'Do you want to hear what it is for? Diversity Plaza, now. Bring the other half of the goal.']]); } },
    { do: 'go', check: true, to: SPOT.plaza, r: 7, foot: true, goal: 'Carry the drum back to Diversity Plaza', name: 'Diversity Plaza', begin(j) { j.carry('drum'); band(j); j.chat([['imani', 'Tell me you have it. Tell me it is dry. Tell me it is round.'], ['you', 'It is round.'], ['imani', 'I love you. Hurry. The trombone has started to tell jokes.']]); } },
    { do: 'talk', who: 'imani', auto: 6, goal: 'Give Imani the drum', lines: [['imani', 'There is a goal post painted on it. I am keeping that.'], ['imani', 'Now the bad part. I have asked two hundred people about a drum, my wrist is done. You carry a beat, right? Everybody carries a beat.'], ['you', 'I carry boxes.'], ['imani', 'Same thing. It goes boom, and then it goes boom again, but on time.']], done: (j) => j.carry(null) },
    { do: 'beat', check: true, n: 32, bpm: 92, ok: 0.55, judge: 'imani', again: 'That was brave. Now with me: one, and two, and...', begin: (j) => band(j, true) },
    { do: 'talk', who: 'imani', auto: 9, lines: (j) => [['imani', j.data.beat > 0.85 ? 'Where have you been all my tour?' : 'It wobbled. But it wobbled forward. That is all anybody wants.'], ['imani', 'Something rattled in there the whole time. I always thought that was my style.'], ['', 'Taped inside the drum: a torn piece of cake box. “...music on this roof...”'], ['imani', 'That is Miss Jo’s writing! She bought me this drum. I was nine. She said: if you ever need a reason, look inside.']] },
  ],
  style: [['On the beat', (J) => J.data.beat > 0.8], ['Before the jokes', (J) => J.stat.t < 1100]], won: (J) => lastPart(J, 2),
});
function band(J, on) { const at = L(J, SPOT.plaza), k = ['otis', 'horn2', 'horn3']; J.actors.want('imani', { at: SPOT.plaza }); k.forEach((q, i) => J.actors.want(q, { at: { x: at.x + 1.6 + i * 1.4, y: at.y + 1.5 - i * 0.9 }, seed: [0.37, 0.58, 0.79][i], move: on === true ? 'shuffle' : 'cold', name: i ? '' : 'Otis' })); }

// 5 ---------------------------------------------------------------- the chase
const paper = chapter(5, {
  title: 'Paper Chase', who: 'vic', at: SPOT.conc, need: ['car', 'bot'], pay: 8000, worth: usd(8000), text: 'Zimmer’s office sends a letter to be shredded. The driver is seventeen, late and in a red hatchback. Vic knows where he starts.',
  async plan(J) { const w = [SPOT.conc, SPOT.conc2, SPOT.conc3, SPOT.conc4].map((q) => L(J, q)), pts = [w[0].x, w[0].y]; for (let i = 1; i < w.length; i++) { let r = null; try { r = await J.play.drive.path(w[i - 1], w[i]); } catch { /* straight */ } const q = r?.pts || [w[i].x, w[i].y]; for (let k = 0; k < q.length; k += 2) pts.push(Math.round(q[k]), Math.round(q[k + 1])); } return { pts }; },
  steps(J) {
    const T = track(J.data.pts); let car = null, bot = null, s = 55, by = 0; // he starts a little ahead
    const run = () => { if (alive(car)) return car; const from = T.at(clamp(s, 0, T.len), {}); car = spawnCar(J.play, 'hatch', from.x, from.y, from.h, { col: 0xb01c22, locked: true, owned: false }); if (car) { bot = J.play.drive.bot(car, { path: { pts: J.data.pts }, v: 15, calm: false, done(ok) { by = ok === false ? 0 : 1; } }); J.after.push(() => { bot?.stop?.(); car = null; }); } return car; };
    return [
      { do: 'talk', who: 'vic', at: SPOT.conc, goal: 'Meet Vic at 149th Street and Grand Concourse', name: '149th and Grand Concourse', text: 'Talk to Vic', lines: [['vic', 'You are the great-niece, or the great-nephew. I do not mind which. I drove Josephine for thirty years. She never once told me an address. She said: up.'], ['vic', 'In that office there is a letter from her. It came last week. They want it in the shredder in Bedford Park.'], ['you', 'Last week? Then she is alive.'], ['vic', 'She would tell us otherwise. Take my wife’s car. It is faster than it looks. So is my wife.']] },
      { do: 'mount', by: 'car', ride: { type: 'sedan', col: 0x23406b }, at: SPOT.conc, goal: 'Take Vic’s wife’s car' },
      { do: 'chase', check: true, by: 'car', who: () => { const c = run(); if (c) for (let k = 0; k < 6; k++) { const a = T.at(s, {}), b = T.at(Math.min(T.len, s + 8), {}); if (Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y)) s += 8; else break; } return c; }, r: 13, far: 230, free: 30, catch: 5, gone: 'The red car became one of many red cars.', goal: (j) => { const n = j.engine.notes || {}; return n.near > 0.4 ? 'Stay on him. He is starting to feel silly' : `Catch the red hatchback${n.d ? `   ${Math.round(n.d * 3.28 / 10) * 10} feet` : ''}`; }, over: (j, n) => (by && n.d < 60 ? true : by ? 'The shredder is faster than you.' : null), begin(j) { j.chat([['vic', 'Red hatchback, one working light, a bumper sticker about whales. Do not hit him, he is somebody’s nephew.'], ['vic', 'The Concourse was built so that people could drive uptown and feel French. Feel French.']]); }, done() { bot?.stop?.(); } },
      { do: 'plan', async run(j) { const c = car || j.me, a = (c.h ?? 0) - Math.PI / 2, q = j.ground.stand(c.x + Math.cos(a) * 3, c.y + Math.sin(a) * 3, { far: 16 }) || { x: j.me.x + 3, y: j.me.y }; j.data.nephew = { x: q.x, y: q.y }; j.data.names = { nephew: 'Milo' }; return true; } },
      { do: 'talk', check: true, who: 'nephew', at: (j) => j.data.nephew, as: { seed: 0.87, move: 'stand' }, text: 'Ask for the letter', goal: 'Get out and talk to the driver', lines: [['nephew', 'Why are you chasing me? I have whales on my car! Who chases whales!'], ['you', 'You have a letter. It is from my great-aunt.'], ['nephew', 'It just says SHRED. It is purple. I felt bad the whole way, honestly.'], ['you', 'Then do not do it.'], ['nephew', 'My uncle Desmond will be so polite to me.']] },
      { do: 'say', hold: true, lines: [['', 'Purple ink. “Mr. Zimmer, your father could dance. Can you? J.” The stamp is from the Bronx, 10458.'], ['vic', 'Ten-four-five-eight. That is Belmont. Cannoli and churches. She is close enough to smell.'], ['vic', 'And look under the flap. One more thing for the captain. She means Lou. Everybody means Lou.']] },
    ];
  },
  style: [['Nobody’s nephew was hurt', (J) => J.stat.crash < 2], ['French', (J) => !J.stat.law]], end() {},
});

// 6 ---------------------------------------------------------------- the boat
const wind = chapter(6, {
  title: 'Second Wind', who: 'lou', at: SPOT.redhook, need: ['boat'], pay: 9000, worth: usd(9000), text: 'Captain Lou Ferrante has a boat, an opinion about the Verrazzano and one quarter of a cake box. It is on the other side of the harbor.',
  steps(J) {
    const B = [[-74.0235, 40.6785], [-74.0315, 40.6815], [-74.0400, 40.6842], [-74.0475, 40.6848], [-74.0520, 40.6775], [-74.0560, 40.6650], [-74.0620, 40.6540], [-74.0680, 40.6480]].map((q) => ({ ...L(J, q), z: -1.4 }));
    return [
      { do: 'talk', who: 'lou', at: SPOT.redhook, goal: 'Meet Captain Lou on the pier in Red Hook', name: 'Valentino Pier, Red Hook', text: 'Talk to Lou', lines: [['lou', 'You get seasick?'], ['you', 'I do not know.'], ['lou', 'Good answer. The other two are lies. She is called Second Wind, because the first one sank. Politely, in a slip, on a Tuesday.'], ['lou', 'My part of that lid is in the boathouse in St. George. My knee is not going. You are. I talk, you steer.']] },
      { do: 'mount', by: 'boat', at: SPOT.redhook, goal: 'Get on the boat', done: (j) => j.play.ui.note(j.play.ctl?.st?.touch ? 'Pedals on the right, wheel on the left. Water has no brakes, only patience.' : 'W throttle, S back, A D steer. Water has no brakes, only patience.', { ms: 8000 }) },
      { do: 'race', check: true, by: 'boat', gates: B, r: 26, far: 1500, away: 60, count: false, goal: (j) => `Follow the buoys: ${j.engine.notes?.i || 0} of ${B.length}`, begin(j) { j.data.gate = j.data.gate || 0; j.data.time = 0; j.chat([['lou', 'Easy out of the slip. Behind you Red Hook, in front of you everything.'], ['lou', 'See her? She looks at Brooklyn. People say she looks at France. She looks at Red Hook, I have checked.'], ['lou', 'The orange thing is a ferry. It weighs three thousand tons and has the right of way, always, morally.'], ['you', 'How did you meet Jo?'], ['lou', 'She rented the whole boat in ’83 for a band. Eleven people, one tuba. The tuba was the captain by the end of the night.']]); }, run(j, n) { if (n.i === 3 && !n.pic) { n.pic = 1; j.chat([['lou', 'Slow down a second here. Not for the engine. For her.']]); } } },
      { do: 'go', check: true, by: 'boat', to: SPOT.island, exact: true, r: 80, name: 'St. George', goal: 'Bring her in at St. George, slowly', done: (j) => j.chat([['lou', 'Gently. The pier was here first.']]) },
      { do: 'talk', check: true, who: 'sal', at: SPOT.island, as: { seed: 0.71, move: 'work', name: 'Sal' }, text: 'Ask for the box', goal: 'Get off and find Sal at the boathouse', begin(j) { j.data.names = { sal: 'Sal' }; }, lines: [['sal', 'Lou sends you? She owes me a rope. It has been a rope since 1996.'], ['sal', 'Third seat, under the vests. I never opened it. I shook it. Everybody shakes it.'], ['', 'A tobacco tin. In it, the third part: “...once a year, by sunrise...” And three old photographs.']] },
      { do: 'say', hold: true, lines: [['lou', 'You have it? Dry? Then we have three of four. The photographs are Jo in her best years. She called all of them her best years.'], ['lou', 'Leave the boat with Sal. He will not say thank you. That is how you know.']] },
    ];
  },
  style: [['Dry feet', (J) => !J.stat.crash], ['Second wind', (J) => J.stat.t < 720]], won: (J) => lastPart(J, 3),
});

// 7 ---------------------------------------------------------------- three pictures
const three = chapter(7, {
  title: 'Three Times Jo', who: 'roz', at: SIGHTS.flatiron.from, need: ['phone'], pay: 6000, worth: usd(6000), text: 'Three photographs. Stand where she stood, take the same picture, and turn them over: each has half a word on the back that only makes sense there.',
  steps: () => [
    { do: 'say', lines: [['roz', 'I know these. The first one is the Flatiron, 1979. She wears my coat. I never got it back.']] },
    { do: 'photo', check: true, of: 'flatiron', from: SIGHTS.flatiron.from, goal: 'First picture: the Flatiron, from Fifth Avenue', name: 'the Flatiron' }, { do: 'say', hold: true, lines: [['', 'On the back: “The wind here lifts hats. Ask the man with the hats.”']] },
    { do: 'talk', who: 'hats', at: SPOT.hats, as: { seed: 0.52, name: 'Mr. Baptiste', move: 'stand', look: (l) => !l.female && !!l.hat }, text: 'Ask the man with the hats', goal: 'Find the man with the hats', lines: [['hats', 'Josephine! Is she still tall? She bought a hat from me every spring and let the wind have it. She said it was rent.'], ['hats', 'This year she did not come. She sent a boy with the money. From up in the Bronx, he said. From a house with a garden and nurses.']] },
    { do: 'photo', check: true, of: 'washington', from: SIGHTS.washington.from, goal: 'Second picture: the arch in Washington Square', name: 'the arch' }, { do: 'say', hold: true, lines: [['', 'On the back: “Here I was arrested for tap dancing. ARTHUR came and paid.”'], ['you', 'Who is Arthur?'], ['roz', 'I have known her for fifty years and there was never an Arthur. There was a Bernard. We do not talk about Bernard.']] },
    { do: 'photo', check: true, of: 'brooklynbridge', from: SIGHTS.brooklynbridge.from, goal: 'Third picture: the Brooklyn Bridge, from the foot of it', name: 'the bridge' }, { do: 'say', hold: true, lines: [['', 'On the back: “If you can read this you are standing in my best AVENUE. Bring something sweet.”'], ['roz', 'Arthur. Avenue. Oh, that woman. Arthur Avenue! In the Bronx! Ten-four-five-eight!'], ['roz', 'Go. I am closing the cart. I have not closed the cart since the blackout.']] },
    { do: 'talk', check: true, who: 'jo', at: SPOT.arthur, as: { move: 'sit' }, text: 'Sit down next to her', goal: 'Go to Arthur Avenue', name: 'Arthur Avenue', begin(j) { j.actors.want('jo', { at: SPOT.arthur, move: 'stand' }); }, lines: [['jo', 'You are late. You have my nose. We will not discuss either.', 'close'], ['you', 'You are alive.', 'mine'], ['jo', 'I am in rehabilitation. It is worse. I have a new hip, it is Swiss. I was not going to be seen with a walker.', 'close'], ['you', 'Everybody thinks you are dead! They want to turn the roof into a bar!', 'me'], ['jo', 'With small plates, I heard. That is what got me out of bed.', 'them'], ['jo', 'Did you bring something sweet? No? Then we begin badly. Good. The best ones do.', 'wide']] },
  ],
  style: [['An eye for it', (J) => J.stat.photos >= 3], ['All in one go', (J) => J.stat.t < 3600]],
});

// 8 ---------------------------------------------------------------- away from here
const lose = chapter(8, {
  title: 'Signed Out', who: 'jo', at: SPOT.arthur, need: ['car', 'law'], pay: 9000, worth: usd(9000), text: 'Jo leaves the clinic today. The clinic does not know. There is also the matter of the wheelchair, which belongs to a judge.',
  steps: () => [
    { do: 'talk', who: 'jo', at: SPOT.arthur, goal: 'Meet Jo on Arthur Avenue', name: 'Arthur Avenue', text: 'Talk to Jo', lines: [['jo', 'You drive? Good. I pulled the fire alarm so that nobody would notice me. In hindsight people came out to look.'], ['you', 'You pulled the—'], ['jo', 'And I may have left in Judge Moskowitz’s wheelchair. It has a horn. He is very attached to it. He is also very attached to the police.']] },
    { do: 'mount', by: 'car', ride: { type: 'old', col: 0x6d2438 }, at: SPOT.arthur, goal: 'Get in. Jo is already honking' },
    { do: 'lose', check: true, level: 2, goal: 'Lose the police', begin(j) { j.actors.hide('jo'); j.chat([['jo', 'Left! Or right! Whatever they do not expect. Go straight!'], ['jo', 'I once hid from the police in a wedding. I was the only one in blue. I caught the bouquet.'], ['jo', 'Slow down when nobody looks, speed up when they do. No. The other way round.']]); }, done: (j) => j.chat([['jo', 'Listen. No sirens. That is my second favorite sound.']]) },
    { do: 'go', check: true, by: 'car', to: SPOT.garage, road: true, r: 14, stop: true, name: 'Vic’s garage', goal: 'Bring Jo to Vic’s garage in Long Island City', rules: [(j) => (j.play.law?.level > 2 ? 'Now the whole precinct knows her name. Again.' : null)], begin(j) { j.chat([['jo', 'Your grandmother and I built that floor ourselves. Forty sheets of plywood, carried up at night. The super thought we had a body.'], ['you', 'Why did you not call anybody?'], ['jo', 'Because they would have come. With soup. I wanted to walk in, darling. On my own legs, to my own song.'], ['jo', 'The last quarter of the lid is with Vic. He does not know. I put it behind his sun visor in 1994, he has never once looked up.']]); } },
    { do: 'talk', check: true, who: 'vic', at: SPOT.garage, text: 'Hand Jo over', goal: 'Take Jo in to Vic', begin(j) { j.actors.want('jo', { at: [SPOT.garage[0] + 0.00002, SPOT.garage[1] + 0.00001] }); }, lines: [['vic', 'Josephine.'], ['jo', 'Vikram. You got old.'], ['vic', 'I waited at the light.'], ['', 'For a while nobody says anything. In this city that is a record.', 'wide'], ['jo', 'Your visor, dear. Look up.'], ['vic', 'The cab is out until morning. My cousin has it. If somebody drove my shift tonight, we would have it back here by three.']] },
  ],
  style: [['Never saw us', (J) => !J.stat.crash], ['On two wheels', (J) => J.stat.t < 900]],
});

// 9 ---------------------------------------------------------------- the night shift
const night = chapter(9, {
  title: 'Night Shift', who: 'vic', at: SPOT.garage, need: ['car'], pay: 5000, worth: 'three fares and a visor', light: 'night', text: 'Vic’s cab, Vic’s shift, three guests between midnight and three. The last one has an umbrella.',
  plan: () => ({ n: 1, sum: 0, tips: 0, done: 0, moods: 0 }),
  steps: () => [
    { do: 'talk', who: 'vic', at: SPOT.garage, goal: 'Meet Vic at his garage in Long Island City', name: 'Vic’s garage', text: 'Talk to Vic', lines: [['vic', 'At night the city tells the truth, mostly to cab drivers. You do not have to answer. You only have to be going somewhere.'], ['vic', 'Do not pull down the visor while driving. It took me thirty years to find out that I should. One night more will not hurt.']] },
    { do: 'mount', by: 'cab', ride: { type: 'cab' }, at: SPOT.garage, goal: 'Get in Vic’s cab' },
    ...ride({ from: SPOT.times, to: SPOT.astor, name: 'Astor Place', guest: 'Ruthie', line: 'I was a mermaid. Eight shows a week. My feet are under this skirt, somewhere. They hurt like feet.' }, 'n1'), { do: 'do', run: (j) => (j.data.n = 2) },
    ...ride({ from: SPOT.astor, to: SPOT.central, name: 'Grand Central', guest: 'Bernard', line: 'I went to a door on Second Avenue tonight. I used to know a woman there. I owe her an apology and a coat.' }, 'n2'), { do: 'do', run: (j) => (j.data.n = 3) },
    { do: 'go', check: true, by: 'car', to: SPOT.central, road: true, r: 12, stop: true, goal: 'One more: the man with the umbrella', begin(j) { j.actors.want('pell', { at: SPOT.central, edge: true, move: 'hail' }); } },
    { do: 'plan', async run(j) { j.hold = true; await j.actors.board('pell'); j.hold = false; j.chat([['pell', 'Queens Boulevard and 46th Street. The arch. I will not mention the meter if you will not.'], ['pell', 'We have met. You have a key that does not turn.'], ['you', 'And you have an umbrella that never opens.'], ['pell', 'It is my father’s. It does not open. That is not what it is for.'], ['pell', 'I was six. My mother danced up there every Sunday, and I held the coats. Two hundred coats. I have never been so warm.'], ['you', 'Then why are you closing it?'], ['pell', 'Because it is my job, and because nobody has played there since spring. A thing nobody uses is only sad. I have looked at it every day for eight months. Do you think I like hinges?']]); return true; } },
    { do: 'go', check: true, by: 'car', to: SPOT.sunny, road: true, r: 14, stop: true, name: 'the Sunnyside arch', goal: 'Take Pell to Sunnyside' },
    { do: 'ask', who: 'pell', text: 'You are Josephine’s family. Tell me one thing, off the record: is she coming back?', key: 'told', options: [{ text: 'She has a Swiss hip and she is furious.', value: 1, say: [['pell', 'Furious. Oh, thank God.'], ['pell', 'I did not hear that. I have the locksmith at sunrise, on the last day. I am a punctual man. I am never early.']] }, { text: 'Come up at sunrise and see.', value: 2, say: [['pell', 'I will have to. I have the key. The one that turns.'], ['pell', 'I might bring my mother. She will need a chair. With arms.']] }, { text: 'I just drive the cab.', value: 3, say: [['pell', 'That is what everybody in this city says who does not.'], ['pell', 'Good night. That was very smooth. You brake like a pianist.']] }] },
    { do: 'plan', async run(j) { j.actors.alight('pell'); j.actors.leave('pell'); return true; } }, { do: 'say', hold: true, lines: [['', 'You pull down the visor. A bit of cardboard falls into your lap: “...it stays hers. Shake on it. Abe Z.”'], ['vic', 'So? What does it say?'], ['you', 'That she gets to stay.'], ['vic', 'I could have told you that. Nobody asks the cab driver.']] },
  ],
  style: [['Smooth all night', (J) => !J.stat.crash], ['Three good moods', (J) => J.data.moods / Math.max(1, J.data.done) > 75]], tip: (J) => 0, won: (J) => lastPart(J, 4),
});

// 10 --------------------------------------------------------------- the wedding
const blue = chapter(10, {
  title: 'Something Blue', who: 'teddy', at: SPOT.dock, pay: 7000, worth: usd(7000), sky: 'snow', text: 'Teddy and May get married by the river in DUMBO. It snows. The ring is fine. Everything else is not.',
  steps: () => [
    { do: 'talk', who: 'teddy', at: SPOT.dock, goal: 'Go to the wedding, by the carousel in DUMBO', name: 'the carousel in DUMBO', text: 'Calm Teddy down', begin: guests, lines: [['teddy', 'I have the ring. I have checked fourteen times. It is on my finger. Why is it on my finger?'], ['may', 'Teddy.'], ['teddy', 'She says there has to be something old, something borrowed, something blue. I have a list! The list is in the piano.'], ['may', 'It is snowing, I am freezing, and I am marrying this man in ten minutes. Could you?'], ['you', 'Old, borrowed, blue. Ten minutes.']] },
    { do: 'all', id: 'blue', check: true, time: 600, late: 'They said yes without it. But she looked for the blue.', goal: (j) => `Something old, borrowed, blue: ${j.engine.notes?.got || 0} of 3`, list: () => [
      { do: 'talk', who: 'roz', at: SPOT.roz2, text: 'Ask Roz for something old', lines: [['roz', 'Old? You could take me. Here: my mother’s handkerchief. She cried into it on the boat and then never again. It has some room left.']] },
      { do: 'talk', who: 'lou', at: SPOT.lou2, text: 'Ask Lou for something borrowed', lines: [['lou', 'My cap? I have not taken it off since the marina fire. Fine. Borrowed! Underline it!']] },
      { do: 'talk', who: 'imani', at: SPOT.blue, text: 'Ask Imani for something blue', lines: [['imani', 'We are The Second Avenue Local. Everything we play is blue. Take the ribbon off the drum. It has been to more parties than you.']] }] },
    { do: 'go', time: 'on', to: SPOT.dock, r: 7, foot: true, goal: 'Back to the river', late: 'They said yes without it. But she looked for the blue.', begin: guests },
    { do: 'scene', check: true, with: 'may', begin: guests, lines: () => [['may', 'You brought it all. You are out of breath. That counts as a present.', 'them'], ['roz', 'Dear people. It is cold, so I will be brief. She bakes. He drops. It works. Do you?', 'wide'], ['teddy', 'I do. I did. I have been doing it since the landing.', 'close'], ['may', 'I do. Hold on to the railing, Teddy.', 'close'], ['', 'He holds on to her instead. Somebody’s phone plays a tuba. It goes on snowing.', 'high'], ['pell', 'Congratulations. Truly. I am sorry to be the one with the paper.', 'wide'], ['pell', `The year ends tomorrow at sunrise. At ${sunrise()}, to be punctual. If there is no music on that roof, the lock stays new.`, 'wide'], ['jo', 'Then somebody had better wake the band.', 'high']] },
    { do: 'say', hold: true, lines: [['jo', 'Where is everybody going to be at four in the morning? Asleep, like amateurs. You have a car, darling, or legs. Get them up.']] },
  ],
  style: [['Before the snow stuck', (J) => J.stat.t < 700], ['On your feet', (J) => !J.stat.fall]],
});
function guests(J) { const at = L(J, SPOT.dock), P = [['teddy', 0, 0, 'cold'], ['may', 1.3, 0.3, 'stand']]; for (const [k, x, y, m] of P) J.actors.want(k, { at: { x: at.x + x, y: at.y + y }, move: m }); if (J.data[`allblue0`] || J.engine?.run?.i >= 2) [['roz', -1.8, 1.4], ['lou', -2.6, 0.2], ['imani', 2.6, 1.6], ['jo', 3.4, -0.2], ['pell', -0.6, 4.2]].forEach(([k, x, y]) => J.actors.want(k, { at: { x: at.x + x, y: at.y + y }, move: k === 'jo' ? 'stand' : 'cold' })); }

// 11 --------------------------------------------------------------- everybody up
const up = chapter(11, {
  title: 'Everybody Up', who: 'jo', at: SPOT.greenpoint, need: ['car'], pay: 9000, worth: usd(9000), light: 'night', text: 'Four in the morning. Four sleepers in three neighborhoods. One horn. The sun does not wait, and neither does Pell.',
  steps: () => [
    { do: 'mount', by: 'car', ride: { type: 'van', col: 0x7a4a9e }, goal: 'Get in Teddy’s van', begin: (j) => j.chat([['jo', 'Start with Imani, in Greenpoint. She sleeps like a bass drum. Use the horn. The neighbors know me.']]) },
    { do: 'all', id: 'up', check: true, time: 1500, late: 'The sun came up over nobody in particular.', by: 'car', goal: (j) => `Pick everybody up: ${j.engine.notes?.got || 0} of 4`, list: () => [
      sleeper('imani', SPOT.greenpoint, [['imani', 'Is it a fire? Is it a gig? It is a gig. Give me one shoe’s time.']]), sleeper('otis', SPOT.burg, [['otis', 'I sleep with the trombone. My wife says one of us has to go. It was my wife.']], { seed: 0.37, name: 'Otis' }),
      sleeper('lou', SPOT.dumbo, [['lou', 'I have been up since three. That is not early, that is the tide.']]), sleeper('teddy', SPOT.bakery, [['teddy', 'We are married! I mean good morning! May has the coffee, the rolls and the last tier.'], ['may', 'Sit on it and I will know.']])] },
    { do: 'go', check: true, by: 'car', to: SPOT.door, road: true, r: 14, stop: true, name: 'The Upstairs', goal: 'To Second Avenue, before the sun', begin(j) { j.chat([['imani', 'Does anybody have a drumstick? I have a wooden spoon.'], ['otis', 'Play the spoon. Nobody will know. Everybody will know.'], ['lou', 'Whose elbow is this? No. Leave it. It is warm.']]); } },
    { do: 'say', hold: true, lines: [['jo', 'Look at you all. You look terrible. You look like 1979.'], ['jo', 'Go on up, darling. I will take the stairs. Eighty-eight of them, like a piano. I have been practicing on a Swiss one.']] },
  ],
  style: [['Nobody spilled the coffee', (J) => !J.stat.crash], ['Before the birds', (J) => J.stat.t < 1100]],
});
const sleeper = (who, at, lines, as) => ({ do: 'talk', who, at, as: { edge: true, move: 'cold', ...as }, window: true, r: 9, foot: false, text: 'Honk and call', goal: null, lines, done(j) { j.play.sound('horn', j.me, 0.7); j.actors.board(who); } });

// 12 --------------------------------------------------------------- the roof
const upstairs = chapter(12, {
  title: 'The Upstairs', who: 'jo', at: SPOT.door, pay: 50000, worth: 'a roof', light: 'golden', text: 'Four parts of a cake box, a wooden spoon, and the sun just under Brooklyn.',
  steps: () => [
    { do: 'talk', who: 'pell', at: SPOT.door, goal: 'Go to the door on Second Avenue', name: 'The Upstairs', text: 'Show him the lid', begin(j) { j.actors.want('pell', { at: SPOT.door }); j.actors.want('smith', { at: [SPOT.door[0] + 0.00002, SPOT.door[1] - 0.00002], seed: 0.73, move: 'work', look: (l) => !l.female }); },
      lines: [['pell', 'Quarter of an hour to go. You are early. I am punctual. This is Mr. Kim, he does locks.'], ['you', 'Before he does. Hold this. And this. And this. And this one was behind a sun visor.'], ['pell', '“As long as somebody plays music on this roof once a year, by sunrise, it stays hers. Shake on it. Abe Z.”', 'close'], ['pell', 'It is in writing.', 'close'], ['you', 'It is on a cake box.', 'mine'], ['pell', 'The law does not mention cake boxes. I have wished for eight months that somebody would hand me one.', 'them'], ['pell', 'You have eleven minutes. It is only valid if somebody plays. I will come up as a witness. Mother is already on the third floor.', 'wide']] },
    roof.climb,
    { do: 'beat', n: 40, bpm: 104, ok: 0.5, judge: 'jo', again: 'The sun is patient. I am not. Again, darling, and from the hips.', begin: roof.play, goal: 'Play the roof into the morning' },
    { do: 'scene', card: [sunrise(), 'Sunrise, by the book'], light: 'golden', shots: roof.shots, lines: () => [['', `It is ${sunrise()}. Somebody plays.`, null, 5], ['pell', 'Let the record show music. Loud. Some of it good.', null], ['jo', 'Desmond Pell. You held my coat in 1986 and you never spilled a thing on it. May I?', null], ['pell', 'I do not dance, Miss Marsh.', null], ['jo', 'Nobody does, dear. One goes up, and then it happens.', null], ['roz', 'I closed the cart for this. Write that down somewhere.', null], ['vic', 'She said up. For thirty years. I thought it was a direction.', null], ['jo', 'And this is for you. It is a new key. Same door. Somebody has to play next year. And bring something sweet.', null, 7]] },
    { do: 'do', run(j) { roof.leave(j); j.play.store.flag?.('roof', 1); } },
  ],
  style: [['In time', (J) => J.data.beat > 0.8], ['By sunrise', () => true]], sum: () => 'The Upstairs is open. It always was.', end: (J) => roof.leave(J),
});

export const STORY = [START, cake, umbrella, boom, paper, wind, three, lose, night, blue, up, upstairs];
/** What people write. when: after this chapter ('' at the very beginning); next: the chapter it asks for. */
export const MAIL = [
  { id: 'm0', from: 'roz', when: '', next: 'c1', text: ['This is Roz. I have your number from Josephine and hers from nobody. When you get off the bus, call.'] },
  { id: 'm1', from: 'may', when: 'c1', next: 'c2', text: ['It is May, from the bakery. Four tiers, Fort Greene, today. Teddy may not touch it.', 'I have something of Josephine’s. You get it when the cake is there.'] },
  { id: 'm2', from: 'roz', when: 'c2', next: 'c3', text: ['The umbrella man is at the door again. Same time every day. I want to know where he goes after.', 'Wear something boring.'] },
  { id: 'm2b', from: 'teddy', when: 'c2', text: ['You drove the cake over a BRIDGE', 'May says you may come to the wedding', 'I say please come to the wedding'] },
  { id: 'm3', from: 'imani', when: 'c3', next: 'c4', text: ['hi roz gave me your number, are you good at finding things', 'it is big and round and we play in 20 minutes', 'jackson heights. diversity plaza. bring shoes'] },
  { id: 'm4', from: 'vic', when: 'c4', next: 'c5', text: ['Good evening. This is Vic. A letter from Josephine exists. It is about to stop existing.', 'I am at 149th Street and the Grand Concourse. I am parked legally, which is making people nervous.'] },
  { id: 'm5', from: 'lou', when: 'c5', next: 'c6', text: ['LOU HERE. PIER IN RED HOOK. BRING A JACKET.', 'THIS PHONE ONLY HAS BIG LETTERS.'] },
  { id: 'm6', from: 'roz', when: 'c6', next: 'c7', text: ['I have looked at the three photographs for an hour. She is wearing my coat in all of them.', 'Go and stand where she stood. Start at the Flatiron.'] },
  { id: 'm7', from: 'jo', when: 'c7', next: 'c8', text: ['Darling. This is your great-aunt on a borrowed telephone. I am leaving. Bring a car.', 'Do not tell the nurses. Do not tell the judge.'] },
  { id: 'm8', from: 'vic', when: 'c8', next: 'c9', text: ['She is asleep in the back of the garage, in the cab from 1988. She says it is the best hotel in Queens.', 'Can you take my shift tonight? Three guests. Then look up.'] },
  { id: 'm8b', from: 'pell', when: 'c9', text: ['Dear driver. I believe I left a glove in the cab. It is of no importance. It was a very good ride. D. Pell'] },
  { id: 'm9', from: 'teddy', when: 'c9', next: 'c10', text: ['It is TODAY', 'it is SNOWING', 'where are my OTHER SHOES', 'DUMBO, by the carousel'] },
  { id: 'm10', from: 'jo', when: 'c10', next: 'c11', text: ['Four o’clock. Up, up, up. Teddy’s van is under the bridge in Greenpoint, the key is in the usual place. In the door.'] },
  { id: 'm11', from: 'jo', when: 'c11', next: 'c12', text: ['I am at step sixty-one. Do not wait for me. Start without me and I will never forgive you.'] },
  { id: 'm12', from: 'jo', when: 'c12', text: ['Step eighty-eight. I told you.', 'The roof is yours on weekdays.'] }, { id: 'm12b', from: 'pell', when: 'c12', text: ['I have resigned. I now hold the coats. Sundays from nine. D.'] }, { id: 'm12c', from: 'roz', when: 'c12', text: ['You did all right. Do not let it go to your head, it is a small head.', 'Coffee is still two and a quarter.'] },
];
