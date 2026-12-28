// Who sees the real hills: whoever switched them on or off in the settings, everybody else as BY_DEFAULT says. The address outdoes both, for this visit: ?hills=1 on, ?hills=0 off.
// The ground, houses, rails and bridges are built for one or the other, so a change loads the page again, as another picture does (src/main.js).
import { settings } from './settings.js';
export const BY_DEFAULT = false;
settings.register({ key: 'hills', label: 'Real hills', kind: 'switch', default: BY_DEFAULT, group: 'Picture', note: 'The ground as high as it was measured, with its steps and retaining walls. Off: a level city. The page loads again.' });
/** On or off for this visit. search: location.search */
export function hilly(search = '', list = settings) { const m = /[?&]hills=(0|1)(?=&|$)/.exec(search); return m ? m[1] === '1' : !!list.get('hills'); }
/** The address without its word about the hills, once somebody has used the switch. */
export function without(href) { const u = new URL(href); u.searchParams.delete('hills'); return u; }
/** Once, when the map stands for the first time, or after `most` milliseconds where it does not come to rest: what a phone gets of the hills only then. */
export function afterFirst(map, f, most = 9000) { let done = false; const go = () => { if (!done) { done = true; clearTimeout(t); f(); } }, t = setTimeout(go, most); map.once('idle', go); }
