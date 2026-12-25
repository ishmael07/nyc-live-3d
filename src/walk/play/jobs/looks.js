// What the people of the story look like: always the same face, hair and coat, so that one knows them again from across the street. Each is a look of its own for the crowd (people/index.js), built when the person is first wanted.
const M = (top, bottom, shoes, hair, o = {}) => ({ top, bottom, shoes, hair, ...o }), F = (top, bottom, shoes, hair, o = {}) => ({ female: 1, top, bottom, shoes, hair, ...o });
/** Chooses one of them: pass it as `look` to play.cast.add(). */
export const is = (who) => Object.assign((l) => l.duty === who, { duty: who });
const SKIN = ['#dcbfae', '#cfab96', '#c0967e', '#ab8069', '#8e6752', '#715040', '#573c2e', '#412d24'], WOOL = 4, DOWN = 5, OPEN = 7, OPENCOAT = 10, PARKA = 9, CLOSED = 6, SHIRT = 8, TEE = 0;
/** rows as in people/cast.js colours(): skin, hair, top, bottom, shoe, sole, scarf or hat, shirt; .bag, .face (twenty numbers, see faceOf). beard: 0 none, 2 short, 4 full */
const own = (skin, beard, female, hair, top, legs, shoe, scarf, shirt, bag, face) => (rows) => { const o = [[SKIN[skin], female ? 1 : beard], [hair], top, legs, shoe, [shoe[1] === 3 ? '#0e0d0d' : '#dcdbd5'], [scarf], [shirt]]; o.bag = bag || rows.bag; o.face = face; return o; };
//            jaw  nose w  len  lips  cheek brow  eyes  head  age  freck beard red  colour brows lips glass tilt crook chin length
const FACE = {
  roz:   [-0.7, -0.2, 0.5, -0.4, 0.5, 0.2, -0.1, 0.1, 0.86, 0, 0, 0.35, 0.75, 0.55, 0.75, 2, 0.2, 0.5, -0.2, 0.1],
  teddy: [0.5, 0.8, 0.0, 0.8, 0.9, 0.3, 0.6, 0.4, 0.12, 0, 1, 0.1, 0.1, 0.7, 0, 0, 0.3, -0.4, 0.2, -0.2],
  imani: [-0.7, 0.5, -0.4, 1.0, -0.3, -0.7, 0.9, -0.2, 0.05, 0, 0, 0.1, 0.05, 0.5, 0.6, 0, 0.8, 0.35, -0.5, 0.2],
  vic:   [0.7, 0.4, 0.8, 0.0, 0.3, 0.8, -0.2, 0.2, 0.55, 0, 3, 0.2, 0.08, 0.95, 0, 0, -0.4, 0.4, 0.3, 0.3],
  lou:   [0.4, 0.2, 0.2, -0.2, 1.1, 0.3, -0.4, 0.4, 0.78, 0.4, 0, 0.8, 0.9, 0.6, 0, 0, -0.2, -0.6, 0.3, -0.3],
  pell:  [-0.1, -0.5, 0.9, -0.8, -0.8, 0.5, -0.5, -0.4, 0.62, 0, 0, 0.15, 0.85, 0.5, 0, 1, -0.5, 0.35, 0.4, 0.9],
  jo:    [-0.9, -0.4, 0.3, 0.2, -0.1, -0.5, 1.0, -0.1, 0.95, 0.2, 0, 0.3, 0.95, 0.35, 0.95, 0, 0.7, -0.5, -0.4, 0.3],
  may:   [-0.6, 0.1, -0.5, 0.2, 0.2, -0.6, 0.1, 0.0, 0.1, 0, 0, 0.2, 0.1, 0.4, 0.35, 0, 1.0, 0.3, -0.5, -0.1],
};
/** The eight, dressed for the month (0 to 11). */
export function crew(month) {
  const hot = month >= 4 && month <= 8, T = (cold, warm) => (hot ? warm : cold), jean = ['#25344a', 1], dark = ['#1d1f23'], black = ['#120f0e', 3], brown = ['#4a3020', 3], white = ['#dddcd6'];
  const L = [
    { duty: 'roz', ...T(F('coat', 'slacks', 'boot', 'bob', { old: true, scarf: 1, bag: 'tote' }), F('shirt', 'slacks', 'dress', 'bob', { old: true, loose: 1, bag: 'tote' })), own: own(1, 0, 1, '#a5a29d', T(['#24262b', WOOL], ['#8f2f4c', SHIRT]), dark, black, '#9b2b4a', '#e2e0da', ['#3d2618', 0], FACE.roz) },
    { duty: 'teddy', ...T(M('jacket', 'jeans', 'sneaker', 'afro', { open: 1, hood: 1, wide: 1 }), M('tee', 'jeans', 'sneaker', 'afro', { wide: 1 })), own: own(6, 0, 0, '#0d0b0a', T(['#2b4a6e', OPEN], ['#3f6a96', TEE]), jean, white, '#17181b', '#8b8f92', null, FACE.teddy) },
    { duty: 'imani', ...T(F('puffer', 'jeans', 'sneaker', 'braids'), F('tee', 'shorts', 'sneaker', 'braids', { neckline: 1 })), own: own(6, 0, 1, '#15110f', T(['#b0641c', DOWN], ['#c9852f', TEE]), ['#15171b', 1], ['#8a2f28'], '#17181b', '#17181b', null, FACE.imani) },
    { duty: 'vic', ...T(M('jacket', 'slacks', 'dress', 'swept', { wide: 1 }), M('shirt', 'slacks', 'dress', 'swept', { wide: 1 })), own: own(4, 4, 0, '#2a2725', T(['#4c3a2a', CLOSED], ['#b9c7d3', SHIRT]), ['#33363b'], brown, '#17181b', '#c9ced6', null, FACE.vic) },
    { duty: 'lou', ...T(F('parka', 'jeans', 'boot', 'long', { hat: 'beanie' }), F('tee', 'jeans', 'sneaker', 'tail', { neckline: 1 })), own: own(2, 0, 1, '#93836b', T(['#b58a1f', PARKA], ['#1d3350', TEE]), ['#1c212b', 1], brown, '#1d2b45', '#dcdcd6', null, FACE.lou) },
    { duty: 'pell', ...T(M('coat', 'slacks', 'dress', 'swept'), M('shirt', 'slacks', 'dress', 'swept')), own: own(0, 0, 0, '#6f6c68', T(['#101114', WOOL], ['#d8dbdd', SHIRT]), ['#16171a'], ['#0e0c0b', 3], '#4a4c50', '#e2e0da', null, FACE.pell) },
    { duty: 'jo', ...T(F('coat', 'slacks', 'boot', 'bun', { old: true, open: 1, loose: 1 }), F('shirt', 'skirt', 'dress', 'bun', { old: true })), own: own(1, 0, 1, '#d6d2ca', T(['#1f5a49', OPENCOAT], ['#2a7560', SHIRT]), dark, ['#4a2327', 3], '#8d6d49', '#d9b86a', null, FACE.jo) },
    { duty: 'may', ...T(F('coat', 'jeans', 'sneaker', 'bob', { bag: 'tote' }), F('shirt', 'jeans', 'sneaker', 'bob', { loose: 1, bag: 'tote' })), own: own(1, 0, 1, '#0d0b0a', T(['#b3a48c', WOOL], ['#e0e3e6', SHIRT]), jean, white, '#33433a', '#e2e0da', ['#b5a78c', 1], FACE.may) },
  ];
  for (const l of L) Object.defineProperty(l, 'own', { value: l.own, enumerable: false }); return L; // looks travel to a worker, functions cannot
}
