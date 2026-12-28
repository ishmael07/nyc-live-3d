// Who sees the real hills: whoever switched them on or off in the settings, everybody else as BY_DEFAULT says. The address outdoes both, for this visit: ?hills=1 on, ?hills=0 off.
// The ground, houses, rails and bridges are built for one or the other, so a change loads the page again, as another picture does (src/main.js).
import { settings } from './settings.js';
export const BY_DEFAULT = false;
settings.register({ key: 'hills', label: 'Real hills', kind: 'switch', default: BY_DEFAULT, group: 'Picture', note: 'The ground as high as it was measured, with its steps and retaining walls. Off: a level city. The page loads again.' });
/** On or off for this visit. search: location.search */
export function hilly(search = '', list = settings) { const m = /[?&]hills=(0|1)(?=&|$)/.exec(search); return m ? m[1] === '1' : !!list.get('hills'); }
/** The address without its word about the hills, once somebody has used the switch. */
export function without(href) { const u = new URL(href); u.searchParams.delete('hills'); return u; }
/** Once, when all that the map asked for is drawn for the first time, or after `most` milliseconds: what a phone gets of the hills only then. Not at 'idle' alone, which waits for the camera too; and `most` is longer than a slow phone needs, or the hills come in the middle of the start after all. */
export function afterFirst(map, f, most = 30000) { const go = () => { clearTimeout(t); map.off('render', look); map.off('idle', go); f(); }, look = () => { if (map.loaded()) go(); }, t = setTimeout(go, most); map.on('render', look); map.on('idle', go); }
