// People on duty: police officers, paramedics and firefighters. The bodies are baked ones (src/walk/people/looks.js) without any sign of a real service; they are only in the street when a part of the game asks for them.
import { LOOKS } from '../../people/looks.js';

/** duty, woman, which body, best first: the clothes of the wardrobe, then the library's own. In the cold and, further down, in shirt sleeves: whoever comes is dressed for the day (people/index.js). */
const WHO = [['police', 0, ['police-m', 'duty-police-m', 'Police_Male_03']], ['police', 1, ['police-f', 'duty-police-f', 'Security_Female_01']], ['medic', 0, ['medic-m', 'duty-medic-m', 'Medical_Male_04']], ['medic', 1, ['medic-f', 'duty-medic-f', 'Medical_Female_01']], ['fire', 0, ['fire-m', 'duty-fire-m', 'Fire_Male_06']],
  ['police', 0, ['police-m-warm'], '-warm'], ['police', 1, ['police-f-warm'], '-warm'], ['medic', 0, ['medic-m-warm'], '-warm'], ['medic', 1, ['medic-f-warm'], '-warm']];
const least = (f) => LOOKS.find((l) => !!l.female === !!f && !l.hat) || LOOKS[0];
export const DUTY = WHO.map(([duty, f, ids, warm = '']) => { const l = ids.map((id) => LOOKS.find((q) => q.id === id)).find(Boolean) || (warm ? null : least(f)); return l && { ...l, id: `${duty}-${f ? 'f' : 'm'}${warm}`, duty, share: 0, wear: {} }; }).filter(Boolean);
/** Chooses somebody on duty: pass it as `look` to play.cast.add(). */
export const onDuty = (duty, female = null) => Object.assign((l) => l.duty === duty && (female == null || !!l.female === female), { duty });
