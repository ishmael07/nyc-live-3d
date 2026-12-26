// How each shader of the city stands on the hills. z stays what it was everywhere, metres over the ground at that place; the height of the ground is added last, where the corner goes to the eye (src/height.js). For that every program that writes gl_Position says one word:
//
//   in its text, right before the write:      ... /*hill:stand*/gl_Position=projectionMatrix*viewMatrix*w;
//   before a patch of one of three's shaders:  /*hill:legs*/ mat.onBeforeCompile = (s) => { ... };
//
// The word in a shader's text is still there in the published page. The one before a patch is not: the build throws comments away, so it is for the reader and the test, and the material says the word again in userData.hill.
// The words are below. A new shader without one makes test/modes.test.js fail; src/walk/hills.js reads them while the walk runs, with the numbers that may stand behind the word: /*hill:stand o.xy*/. A way out of the picture (gl_Position=vec4(2.,2.,2.,1.)) needs none.
export const MODES = {
  drape: 'the height at each corner: ground, paint, litter, grass, puddles, light and way on the ground',
  base: 'the bare grid at each corner, without the steps of retaining walls: meshes whose z was counted from hills.true, and the ground, which brings the steps along',
  stand: 'the height at the foot of the copy: lamps, trees, signs, things, openings of stairs, cars',
  legs: 'the height at each corner near the ground and at the foot from the hips up: people, benches, sheds, shelters, fences',
  level: 'a height of its own: houses, rooms, the elevated, bridges, tunnels, stations, water, trains',
  tilt: 'the height at the foot, and turned with the slope: cars on their wheels',
  none: 'no place in the city: the whole picture, the sky, maps from above, what brings its heights with it',
};
/** Files whose shaders name no mode, and why. */
export const EXCEPT = {
  'src/walk/hills.js': 'the one that reads the words',
  'src/walk/shade.js': 'the light for everybody: the mode is the one of the material it is given to',
  'src/walk/view.js': 'fits the materials of others, which have their own mode',
  'src/walk/gfx/steam.js': 'looks for the write of somebody else in order to put light before it',
};
/** Every write of gl_Position and every patch in a source text: [{ line, mode: the word or '', text }]. For the test, and to list what there is. */
export function modesIn(src) {
  const out = [], re = /(\/\*hill:(\w*)[^*]*\*\/\s*)?((?:[\w$.\]]+\.)?onBeforeCompile\s*=(?![=>])|gl_Position\s*=(?!=))/g; let m; while ((m = re.exec(src))) { if (/^gl_Position\s*=\s*vec4\(\s*(2\.|0\.\s*,\s*0\.\s*,\s*2\.)[^;?]*\)\s*;/.test(src.slice(m.index + (m[1]?.length || 0)))) continue; out.push({ line: src.slice(0, m.index).split('\n').length, mode: m[2] || '', text: src.slice(m.index, m.index + 60).replace(/\n/g, ' ') }); } return out;
}
