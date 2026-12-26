// A picture for every tick of the screen. The loop of the page asks the map for a picture, but its turn comes before the map's own: whoever asks while the last request still waits is not heard, and with nobody else asking
// (below ground the city, which asks as well, is hidden) every second tick went by without a picture. So the next one is asked for right after each picture, when the map listens again.
/** wanted(): is there anything on that moves in every tick? On a still map there is not, and its battery lasts. Gives back what ends it. */
export function everyPicture(map, wanted) { const next = () => { if (wanted()) map.triggerRepaint(); }; map.on('render', next); return () => map.off('render', next); }
