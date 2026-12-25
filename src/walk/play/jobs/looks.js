// What the people of the story look like: always the same face, hair and coat, so that one knows them again from across the street. Each is a look of its own for the crowd (people/index.js), fetched when the person is first wanted.
import { LOOKS } from '../../people/looks.js';

/** Chooses one of them: pass it as `look` to play.cast.add(). */
export const is = (who) => Object.assign((l) => l.duty === who, { duty: who });
/** Who they are: woman, bodies in the cold and in the warm months, best first, and the colours of what they wear where the body is not made for them. */
const WHO = {
  roz: [1, ['roz', 'Business_Female_02'], ['roz-warm', 'Business_Female_02'], { top: '#5a2030' }, { old: 1 }], // seventy, grey bob, glasses, a red scarf over a dark coat
  teddy: [0, ['teddy', 'Male_Adult_04'], ['teddy-warm', 'Male_Adult_04'], { top: '#2b4a6e' }], // big, afro, blue jacket with a hood
  imani: [1, ['imani', 'Business_Female_01'], ['imani-warm', 'Female_Party_02'], {}], // young, braids, an orange puffer
  vic: [0, ['vic', 'Male_Adult_05', 'Male_Adult_17'], ['vic-warm', 'Male_Adult_05'], { top: '#4c3a2a' }], // full beard, brown jacket
  lou: [1, ['lou', 'Female_Adult_04'], ['lou-warm', 'Female_Adult_01'], { top: '#a8801f' }], // broad, mustard parka, navy beanie
  pell: [0, ['pell', 'Male_Adult_14', 'Male_Adult_03'], ['pell-warm', 'Male_Adult_14'], { top: '#1b1c20' }, { old: 1 }], // thin and pale, black coat, grey hair
  jo: [1, ['jo', 'Female_Adult_09'], ['jo-warm', 'Female_Adult_09'], { top: '#1f5a49' }, { old: 1 }], // eighty, white bun, a green coat
  may: [1, ['may', 'Female_Adult_05', 'f-belted-phones'], ['may-warm', 'Female_Adult_05'], { top: '#b3a48c' }], // young, black bob, beige coat
};
/** The eight, dressed for the month (0 to 11). */
export function crew(month) {
  const hot = month >= 4 && month <= 8; return Object.entries(WHO).map(([duty, [f, cold, warm, wear, more = {}]]) => { const ids = hot ? [...warm, ...cold] : [...cold, ...warm], id = ids.find((q) => LOOKS.some((l) => l.id === q)), l = LOOKS.find((q) => q.id === id) || LOOKS.find((q) => !!q.female === !!f) || LOOKS[0]; return { ...l, ...more, id: duty, duty, share: 0, wear: id === duty || id === `${duty}-warm` ? {} : { ...wear } }; });
}
