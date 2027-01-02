// Graphics programs take their time to build: on some laptops a second each, and there are dozens. They are asked for all at once and built beside the page;
// what wears a program that is not ready yet sits these pictures out instead of holding the whole city up.
const FEW = 3, MS = 5; // asking alone costs the page a millisecond or two each: so many at a time, and in a picture no new ones after so many milliseconds
const LATE = 9000; // ms: then it is drawn, ready or not

/** Which program a thing needs besides its material: three builds one for each of these. */
export const kind = (o) => { const g = o.geometry, a = g?.attributes || {}; return (o.isInstancedMesh ? 1 : 0) | (o.isSkinnedMesh ? 2 : 0) | (o.isBatchedMesh ? 4 : 0) | (o.instanceColor || o._colorsTexture ? 8 : 0) | (a.tangent ? 16 : 0) | (g?.morphAttributes?.position ? 32 : 0) | (o.morphTexture ? 64 : 0) | (a.color?.itemSize === 4 ? 128 : 0) | (o.isPoints ? 256 : 0); };

export function createWarm({ now = () => performance.now() } = {}) {
  const extra = new WeakMap(), named = [] /* told before anybody knew whether this renderer can wait */, soon = [], later = []; const seen = new WeakMap(), fine = new WeakMap(), waiting = new Set(), held = [], out = [], list = [], asked1 = new WeakSet(), doubt = new Map(), failed = []; let able = null, core = null, asked = 0, one = [null];
  /** Does this renderer tell when a program is ready? Without that everything is as it always was: built at the first use. */
  const can = (r) => (able ??= !!r.extensions?.has('KHR_parallel_shader_compile'));
  /** Asks for the programs of a list of { o, m, e }. No picture is touched by this: three only has to believe that it draws into one of ours. */
  function ask(r, scene, cam, L, linear = true) {
    const was = r.outputColorSpace, tone = r.toneMapping, target = r.getRenderTarget?.() || null; r.toneMapping = 0; if (linear && !target) r.outputColorSpace = 'srgb-linear';
    while (L.length) { // one material can be worn by two kinds of things: one of them at a time, so that it is known which program is whose
      const mine = new Set(), go = [], rest = []; for (const q of L) if (mine.has(q.m)) rest.push(q); else { mine.add(q.m); go.push(q); } L = rest;
      const things = go.map((q) => (q.o.material === q.m ? q.o : Object.create(q.o, { material: { value: q.m } }))); r.compile({ traverse: (f) => things.forEach(f), traverseVisible() {} }, cam, scene);
      for (const q of go) { const p = r.properties.get(q.m).currentProgram; q.e.p = p; q.e.t = now(); if (!p || p.isReady()) q.e.ok = true; else waiting.add(q.e); asked++; }
    }
    r.outputColorSpace = was; r.toneMapping = tone;
  }
  const settle = () => { for (const e of waiting) if (e.p.isReady() || now() - e.t > LATE) { e.ok = true; if (e.more) api.news = true; waiting.delete(e); } };
  /** A thing can be taken away while it waits for its turn (a bigger row of trees takes the place of a smaller one): its corners are gone then, and a program asked for with what is left is another one that no card can build. Whoever wears the material next asks again. */
  const whole = (o) => !!o.geometry?.attributes?.position, left = (L) => { for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (q.whole && !whole(q.o)) { L.splice(i, 1); if (q.a.get(q.k) === q.e) q.a.delete(q.k); } } };
  const api = {
    /** The programs that make the picture itself. Nothing can be shown before they are there. passes: [mesh that wears it, material, straight to the screen?] */
    passes(r, scene, cam, mesh, mats, last) { if (core || !can(r)) return; core = []; const was = mesh.material; for (const m of mats) { const e = { p: null, ok: false, t: 0 }; core.push(e); mesh.material = m; ask(r, scene, cam, [{ o: mesh, m, e }], m !== last); } mesh.material = was; },
    /** Every thing of a scene, before a picture: is its program there? */
    see(o) {
      const m = o.material; if (!able || !m || fine.get(o) === m) return; const k = kind(o); let all = true; const L = Array.isArray(m) ? m : ((one[0] = m), one);
      for (const q of L) { let a = seen.get(q); if (!a) seen.set(q, (a = new Map())); let e = a.get(k); if (!e) { a.set(k, (e = { p: null, ok: false, t: 0 })); list.push({ o, m: q, e, a, k, whole: whole(o) }); all = false; } else if (!e.ok) all = false; }
      if (all) fine.set(o, m); else held.push(o);
    },
    /** Has this thing been drawn with the dress it wears? Whoever takes the place of something else asks: until then the other one stays. */
    done: (o) => !able || fine.get(o) === o.material,
    /** A program that is not the thing's own dress: its shadow, a shower over the finished picture, what windows mirror of it. True when it can be drawn without making anybody wait; asked for with the next hold() when nobody has yet. scene: whose lights it knows; linear: false for what goes straight to the screen. */
    extra(o, m, scene, linear = true) {
      if (!able) return true; const k = kind(o); let a = extra.get(m); if (!a) extra.set(m, (a = new Map())); let e = a.get(k); if (!e) { a.set(k, (e = { p: null, ok: false, t: 0, more: true })); soon.push({ o, m, e, scene, linear, a, k, whole: whole(o) }); } return e.ok;
    }, /** The same for whoever makes a material of his own and will need it later (a rare thing, a pass of another file): its program is built with the first ones. o: a mesh of the kind that will wear it. */ name(o, m, scene, linear = true) { if (able === null) named.push([o, m, scene, linear]); else api.extra(o, m, scene, linear); }, /** Some of these have come: shadows that were left out can be drawn now. */ news: false,
    /** After all of a scene were seen: asks for what is new, for about ms and the rest in the next pictures, and takes out of this picture what is not ready. */
    hold(r, scene, cam, ms = MS) {
      if (!can(r)) return 0; const end = now() + ms; for (const q of list.splice(0)) { q.scene = scene; later.push(q); } left(later); left(soon); for (let i = 0; i < later.length; ) { if (later[i].scene !== scene) { i++; continue; } const L = later.splice(i, FEW), rest = L.filter((q) => q.scene !== scene); ask(r, scene, cam, L.filter((q) => q.scene === scene)); later.splice(i, 0, ...rest); if (now() >= end) break; } while (soon.length) { const q = soon[0], L = []; for (let i = 0; i < soon.length; ) if (soon[i].scene === q.scene && soon[i].linear === q.linear) L.push(...soon.splice(i, 1)); else i++; if (!q.linear) r.setRenderTarget(null); ask(r, q.scene, cam, L, q.linear); } if (waiting.size) settle(); let n = 0;
      for (const o of held) { const m = o.material, k = kind(o); if ((Array.isArray(m) ? m : [m]).every((q) => seen.get(q)?.get(k)?.ok)) continue; o.userData.warm = o.layers.mask; o.layers.mask = 0; out.push(o); n++; } held.length = 0; return (api.left = n);
    },
    release() { for (const o of out) { o.layers.mask = o.userData.warm; delete o.userData.warm; } out.length = 0; },
    begin(r) { if (can(r)) for (const q of named.splice(0)) api.extra(...q); held.length = list.length = 0; },
    /** Programs this graphics card could not build, by name: each is asked once, when it is done, and for two milliseconds at most: the answer has to come from the driver (due: there are more to ask). Whatever wears one of them is not in the picture. */
    broken(r) { const gl = r.getContext(), t = now(); api.due = false; for (const p of r.info.programs || []) if (!asked1.has(p) && p.isReady()) { if (now() - t > 2) { api.due = true; break; } asked1.add(p); if (p.program != null && !gl.getProgramParameter(p.program, gl.LINK_STATUS) && !gl.isContextLost()) { /* asked again at the next look: a program that was given back in between, or a driver short of memory for a moment, is no reason to take the good picture away */ const n = (doubt.get(p) || 0) + 1; doubt.set(p, n); if (n < 2) asked1.delete(p); else if (gl.isProgram?.(p.program) ?? true) { if (p.type !== 'ShaderMaterial' || (core || []).some((e) => e.p === p)) api.ruined = true; /* a wall, the road or the picture itself is missing, not only a glow */ failed.push([p.name || p.type || 'program', String(gl.getShaderInfoLog?.(p.fragmentShader) || gl.getShaderInfoLog?.(p.vertexShader) || gl.getProgramInfoLog?.(p.program) || '').slice(0, 300)].filter(Boolean).join(': ')); } } } return failed; },
    get ready() { if (able === false || !core) return able === false; if (waiting.size) settle(); return core.every((e) => e.ok); },
    /** How much of what was asked for is there, 0 to 1. */
    get share() { const all = asked + later.length; return all ? 1 - (waiting.size + later.length) / all : 0; }, get asked() { return asked; }, left: 0, due: false,
  };
  return api;
}
