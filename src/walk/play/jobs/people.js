// The people one meets again. seed: always the same face; look: clothes, hair and face of their own (looks.js); voice: how they talk, for whoever writes the next chapter.
import { is } from './looks.js';
export const PEOPLE = {
  roz: { name: 'Roz Achterberg', short: 'Roz', seed: 0.3171, look: is('roz'), color: '#e0567a', role: 'Dispatcher, retired. She says.', voice: 'short sentences, no greeting, always right, never says so twice' },
  teddy: { name: 'Teddy Okafor', short: 'Teddy', seed: 0.6412, look: is('teddy'), color: '#4a90d9', role: 'Moves pianos, delivers cakes, gets married', voice: 'apologizes to furniture, hopeful, numbers when nervous' },
  imani: { name: 'Imani Baptiste', short: 'Imani', seed: 0.1183, look: is('imani'), color: '#f2a33c', role: 'Bass drum, The Second Avenue Local', voice: 'fast, dry, everything is rhythm' },
  vic: { name: 'Vic Sandhu', short: 'Vic', seed: 0.7741, look: is('vic'), color: '#e0b400', role: 'Drives a cab and thinks about it', voice: 'slow, precise, one thought per red light' },
  lou: { name: 'Captain Lou Ferrante', short: 'Lou', seed: 0.4528, look: is('lou'), color: '#3aa6a0', role: 'Captain of the Second Wind, Staten Island', voice: 'loud on water, quiet on land' },
  pell: { name: 'Desmond Pell', short: 'Pell', seed: 0.9034, look: is('pell'), color: '#8c93a0', role: 'Acts for the owner. Umbrella', voice: 'polite to the point of threat, then only polite' },
  jo: { name: 'Josephine Marsh', short: 'Jo', seed: 0.2659, look: is('jo'), color: '#b07cff', role: 'Your great-aunt', voice: 'grand, naughty, changes the subject' },
  may: { name: 'May Lin', short: 'May', seed: 0.5377, look: is('may'), color: '#7ddc7a', role: 'Marries Teddy, bakes the cake', voice: 'calm like a kitchen at five in the morning' },
};
export const nameOf = (k) => (k === 'you' ? 'You' : PEOPLE[k]?.short || '');
/** Everybody else: strangers with a line or two. */
export const FIRST = ['Alma', 'Ray', 'Priya', 'Dominic', 'Fatou', 'Mrs. Kowalski', 'Hector', 'June', 'Samir', 'Bea', 'Otis', 'Yuki', 'Carmen', 'Leon', 'Ngozi', 'Walt', 'Irina', 'Marcus', 'Dee', 'Mr. Alvarez', 'Ines', 'Tobias', 'Shirley', 'Kwame'];
