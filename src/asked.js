// Asking the graphics card for a number makes the page stand still until the card has worked off everything it was given before. three.js asks how picture rows are packed each time it
// changes a part of a picture (the tables of the people: in every frame), although nobody but this page ever sets that. So the numbers are noted where they are set, and the answer comes from here.
export function noted(gl) {
  const keep = new Map(['UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'].map((k) => [gl[k], gl.getParameter(gl[k])])), set = gl.pixelStorei, get = gl.getParameter; keep.delete(undefined);
  gl.pixelStorei = (k, v) => { if (keep.has(k)) keep.set(k, v); set.call(gl, k, v); }; gl.getParameter = (k) => (keep.has(k) ? keep.get(k) : get.call(gl, k));
  gl.canvas?.addEventListener?.('webglcontextrestored', () => { for (const k of keep.keys()) keep.set(k, 0); }, true); return gl;
}
