// A picture for every tick of the screen. The loop of the page asks the map for a picture, but its turn comes before the map's own: whoever asks while the last request still waits is not heard, and with nobody else asking
// (below ground the city, which asks as well, is hidden) every second tick went by without a picture. So the next one is asked for right after each picture, when the map listens again.
/** wanted(): is there anything on that moves in every tick? On a still map there is not, and its battery lasts. Gives back what ends it. */
export function everyPicture(map, wanted) { const next = () => { if (wanted()) map.triggerRepaint(); }; map.on('render', next); return () => map.off('render', next); }
const own = new WeakMap(); // the map's own way to ask
/** While resting() is true, only ask() gets a picture out of the map: houses that arrive or a turning camera would otherwise fill the turns of the screen that were left out on purpose, and the pictures came unevenly again. */
export function quiet(map, resting) { const f = map.triggerRepaint; own.set(map, f); map.triggerRepaint = function () { if (!resting()) f.call(this); }; }
export const ask = (map) => (own.get(map) || map.triggerRepaint).call(map);
