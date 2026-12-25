// Who somebody is: worked out from how he looks and from the number he was made of, so that the same person is always the same. Nothing here needs a browser.
import { crowd } from '../../people/cast.js';
import { year } from '../../../year.js';

const F = 'Rosa,Denise,Mei,Tanya,Ingrid,Yolanda,Priya,Colleen,Fatima,Bea,Nadia,Lorraine,Sook-hee,Marisol,Joyce,Ayesha,Deb,Carmen,Wanda,Talia,Ngozi,Simone,Paulette,Keiko,Ana,Ruth,Destiny,Svetlana,Maureen,Ximena,Hannah,Odette,Gloria,Shanice,Linh,Teresa,Zora,Francine,Iris,Dolores'.split(',');
const M = 'Sal,Marcus,Hector,Dmitri,Kwame,Lou,Ravi,Declan,Omar,Chen,Tito,Walter,Andre,Yusuf,Benny,Ignacio,Moshe,Terrence,Pavel,Junior,Amir,Gus,Leon,Rashid,Eddie,Minh,Clyde,Stavros,Felix,Ruben,Isaiah,Vito,Tariq,Norm,Jamal,Oleg,Curtis,Rafael,Desmond,Artie'.split(',');
const FROM = ['Ohio', 'Lyon', 'Osaka', 'Leeds', 'Minnesota', 'Turin', 'Sao Paulo', 'Kansas', 'Bergen', 'Seoul', 'Texas', 'Hamburg', 'Adelaide', 'Valencia', 'Nova Scotia', 'Nashville'];
const part = (r, k) => { const v = Math.sin(r * 9173.13 + k * 77.7) * 43758.5453; return v - Math.floor(v); };
let LOOKS = null; const lookOf = (p) => (LOOKS ||= crowd(year.date.getMonth()))[p.look] || {};
export const KINDS = { tourist: 'visitor', commuter: 'commuter', student: 'student', retired: 'retired', parent: 'parent', courier: 'courier', office: 'office worker', musician: 'musician', dogs: 'dog owner', jogger: 'runner', vendor: 'street vendor', news: 'newsstand', doorman: 'doorman' };

/** p: somebody from the crowd. hot: how much of a sight this place is, 0 .. 1; hour: 0 .. 24; look: what he wears, when it is known.
 * -> { kind, name, temper 'sweet' | 'gruff' | '', talks: is he in the mood at all, brave: 0 .. 1, tall, female, from } */
export function persona(p, { hot = 0, hour = 12, look = lookOf(p), kind = p.job } = {}) {
  if (p.who && (!kind || p.who.kind === kind)) return p.who; const r = p.r ?? p.seed ?? 0.5, a = part(r, 1), b = part(r, 2), c = part(r, 3), d = part(r, 4), female = !!(p.female ?? look.female), old = !!look.old, office = look.shoes === 'dress' || look.bottom === 'slacks';
  let k = kind || (p.with?.kind === 'dog' ? 'dogs' : p.with ? 'parent' : p.style === 'run' || p.move === 'run' ? 'jogger' : p.busy === 'guitar' ? 'musician' : p.move === 'photo' || p.move === 'pose' || p.move === 'gaze' ? 'tourist' : old && a < 0.75 ? 'retired' : null);
  if (!k) { const W = [['tourist', 0.05 + 0.5 * hot * (look.bag === 'backpack' ? 1.6 : 1)], ['office', office ? 0.7 : 0.06], ['student', look.bag === 'backpack' ? 0.5 : 0.1], ['commuter', hour > 6 && hour < 10 || hour > 16 && hour < 20 ? 0.5 : 0.3], ['courier', look.hat === 'cap' || look.top === 'hoodie' ? 0.28 : 0.03], ['musician', look.phones ? 0.3 : 0.06], ['parent', office ? 0.05 : 0.14], ['retired', old ? 1 : 0]]; let s = 0; for (const w of W) s += w[1]; let v = b * s; for (const w of W) if ((v -= w[1]) <= 0) { k = w[0]; break; } k ||= 'commuter'; }
  const works = k === 'vendor' || k === 'news' || k === 'doorman', q = { kind: k, name: (female ? F : M)[Math.floor(c * 40) % 40], temper: works ? (d < 0.25 ? 'gruff' : d > 0.6 ? 'sweet' : '') : k === 'tourist' ? (d > 0.45 ? 'sweet' : '') : d < 0.24 ? 'gruff' : d > 0.72 ? 'sweet' : '', talks: works || p.busy || part(r, 5) > (k === 'jogger' ? 0.4 : k === 'courier' ? 0.25 : k === 'tourist' ? 0.03 : 0.13), brave: part(r, 6), female, from: FROM[Math.floor(part(r, 7) * FROM.length)], met: 0 };
  q.knows = k === 'tourist' ? 0.15 : k === 'office' || k === 'student' ? 0.6 : 0.9; p.who = q; return q;
}
/** How somebody takes a shove: 'fight', 'back' (one shove back), 'run' or 'moan'. */
export const nerve = (q) => (q.kind === 'parent' || q.kind === 'retired' ? (q.brave > 0.93 ? 'back' : 'moan') : q.brave > (q.temper === 'gruff' ? 0.45 : q.temper === 'sweet' ? 0.93 : 0.8) ? 'fight' : q.brave > 0.55 ? 'back' : q.brave < 0.28 ? 'run' : 'moan');
export { part };
