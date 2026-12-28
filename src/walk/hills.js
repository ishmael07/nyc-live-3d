// The hills in the picture. Everything that counts, collides and gives light goes on in a flat city, where z is the height above the ground at that place (src/height.js). Only here, at the end of the vertex
// stage, a corner is lifted by the height of the land it stands on. So no shadow map, light volume, wheel or shoe knows of the hills, and what touches in the flat city touches on the slope.
//
// How a thing stands is said by one word before the place where its corners go to the eye, with the numbers it needs (src/walk/gfx/modes.js):
// Without numbers whereOf() reads them out of the sum itself: the place that is handed to viewMatrix is the corner, and the foot is the point a picture turns about, the instance or the thing's own place.
//   /*hill:drape w.xy*/gl_Position=...;         the ground under each corner          w.xy: the corner in the world, metres; a second number: at most so high over the sea
//   /*hill:base w.xy*/gl_Position=...;          the same without what retaining walls do to the ground (climb/earth.js): for meshes whose z was counted from hills.true, and for the ground itself, which brings that along; a third number is added
//   /*hill:stand o.xy*/gl_Position=...;         the ground at the foot                o.xy: the foot
//   /*hill:legs w.xyz o.xy*/gl_Position=...;    near the ground as drape, from the hips up as stand
//   /*hill:tilt o.xyz*/gl_Position=...;         as stand, and it leans with the slope: what stands on wheels
//   /*hill:level H*/gl_Position=...;            H: a height of its own, metres over the sea
// A material of three.js says it in userData.hill: 'stand', 'stand EXPR', 'drape', 'legs', 'tilt' (turns with the slope like a car on its wheels), 'level EXPR'. Without a word a herd (instances, batches) stands and a single mesh is draped.
// A program may also hold lines of its own between #ifdef HILL_AT and #endif: they are read only here. While hills.on is false nothing of this happens: every program is the same text as before, to the letter.
import * as THREE from 'three';
import { W } from './shade.js';
import { local, SLAB, TOP, KERBW } from './ground/pits.js';
import { hills, CELL, CELLS, STEP, RING, MELT, OFFSET } from '../height.js';
import { join, square, block, PART, FINE, UNIT } from './climb/earth.js';

const { floor, max, min, abs, hypot, exp, round } = Math, B = 4, N = CELLS * B; // the window: 4 x 4 street tiles of 192 points, each at a place of its own, so that walking on changes only the tiles at its edge
/** x, y: where the player stands (the far ground begins 1 km from there); z: the height over the sea that counts as 0 in the picture; w: 0 under ground, where there are no hills. */
export const HILL = { uHn: { value: null }, uHf: { value: null }, uHo: { value: new THREE.Vector4() }, uHg: { value: new THREE.Vector4(0, 0, 1, 2) }, uHe: { value: new THREE.Vector4(0, 0, 0, 0) }, uHl: { value: null }, uHw: { value: new THREE.Vector4(0, 0, 0, 1) } /* the window with the walls: its middle, half its side (0: there is none), points per side */, uHr: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
export const GLSL_HILL = /* glsl */ `
#ifndef HILL_AT
#define HILL_AT
uniform highp isampler2D uHn, uHf, uHl; uniform highp vec4 uHo, uHg, uHe, uHw, uHr[2];
int hillT(ivec2 i){ return texelFetch(uHn,i-(i/${N})*${N},0).r; }
ivec4 hillL(ivec2 i){ int n=int(uHw.w); return texelFetch(uHl,i-(i/n)*n,0); }
/* what the walls add, as in climb/earth.js; far out it fades away */
float hillE(vec2 p){ vec2 q=abs(p-uHw.xy); float far=uHw.z-max(q.x,q.y); if(far<=0.) return 0.; vec2 g=(p-uHo.xy)*uHo.z*${PART}.; ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); bool lo=f.x+f.y<1.; vec2 s=lo?f:1.-f.yx; vec3 a=vec3(hillL(lo?i:i+1).xyz), b=vec3(hillL(i+ivec2(1,0)).xyz), c=vec3(hillL(i+ivec2(0,1)).xyz), v=a+(b-a)*s.x+(c-a)*s.y; return (v.z>0.?v.x:v.y)*${UNIT}*min(1.,far*.033); }
/* height of the bare ground over the sea: the same sum as hills.true near the eye */
float hillR(vec2 p){ vec2 r=p-uHr[0].xy; if(uHr[1].z>0.&&abs(dot(r,uHr[0].zw))<uHr[1].x&&abs(dot(r,vec2(-uHr[0].w,uHr[0].z)))<uHr[1].y) return uHr[1].w;
  float m=clamp((distance(p,uHe.xy)-${MELT[0]}.)*${(1 / (MELT[1] - MELT[0])).toFixed(6)},0.,1.), h=0.;
  if(m<1.){ vec2 g=(p-uHo.xy)*uHo.z; ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); float b=float(hillT(i+ivec2(1,0))), c=float(hillT(i+ivec2(0,1))); /* two flat triangles, as the ground is cut */ if(f.x+f.y<1.){ float a=float(hillT(i)); h=a+(b-a)*f.x+(c-a)*f.y; } else { float d=float(hillT(i+ivec2(1,1))); h=d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y); } }
  if(m>0.){ vec2 g=clamp((p-uHg.xy)*uHg.z,vec2(0.),vec2(uHg.w-1.0001)); ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); float c=mix(mix(float(texelFetch(uHf,i,0).r),float(texelFetch(uHf,i+ivec2(1,0),0).r),f.x),mix(float(texelFetch(uHf,i+ivec2(0,1),0).r),float(texelFetch(uHf,i+ivec2(1,1),0).r),f.x),f.y); h=mix(h,c,m); }
  return h*${STEP}; }
bool hillIn(vec2 p){ vec2 r=p-uHr[0].xy; return uHr[1].z>0.&&abs(dot(r,uHr[0].zw))<uHr[1].x&&abs(dot(r,vec2(-uHr[0].w,uHr[0].z)))<uHr[1].y; }
/* and with the walls: hills.h */
float hillAt(vec2 p){ return hillR(p)+(hillIn(p)?0.:hillE(p)); }
/* near the ground as it lies there, from the hips up as at the foot o; never up the step of a wall */
float hillF(vec3 p,vec2 o){ float h=hillAt(o); if(p.z>.95) return h; float m=.06+.55*distance(p.xy,o); return h+clamp(hillAt(p.xy)-h,-m,m)*(1.-smoothstep(.12,.95,p.z)); }
/* its slope, smooth, near the eye only */
vec2 hillG(vec2 p){ vec2 r=p-uHr[0].xy; if(distance(p,uHe.xy)>${MELT[0]}.||uHr[1].z>0.&&abs(dot(r,uHr[0].zw))<uHr[1].x&&abs(dot(r,vec2(-uHr[0].w,uHr[0].z)))<uHr[1].y) return vec2(0.);
  vec2 q=abs(p-uHw.xy); if(max(q.x,q.y)<uHw.z){ vec2 g=(p-uHo.xy)*uHo.z*${PART}.; ivec4 e=hillL(ivec2(floor(g+.5))); if(e.w!=0) return vec2((e.w+32768)>>8,(e.w+32768)&255)/60.-2.13333; } /* beside a wall: the ground without the step */
  vec2 g=(p-uHo.xy)*uHo.z; ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); float a=float(hillT(i)), b=float(hillT(i+ivec2(1,0))), c=float(hillT(i+ivec2(0,1))), d=float(hillT(i+ivec2(1,1)));
  float gx=mix(mix(b-float(hillT(i+ivec2(-1,0))),float(hillT(i+ivec2(2,0)))-a,f.x),mix(d-float(hillT(i+ivec2(-1,1))),float(hillT(i+ivec2(2,1)))-c,f.x),f.y);
  float gy=mix(mix(c-float(hillT(i+ivec2(0,-1))),d-float(hillT(i+ivec2(1,-1))),f.x),mix(float(hillT(i+ivec2(0,2)))-a,float(hillT(i+ivec2(1,2)))-b,f.x),f.y); return vec2(gx,gy)*uHo.w; }
float hillLift(float h){ return uHe.w*(h-uHe.z); }
#endif
`;

// ------------------------------------------------------------------ the gate
const LOOK = [[/\b(uEyeW|uEye)\s*-\s*(vWpos|vW)\b(?!\.)/g, '($1-$2-vec3(0.,0.,vHill))'], [/\b(vWpos|vW)\s*-\s*(uEyeW|uEye)\b(?!\.)/g, '($1-$2+vec3(0.,0.,vHill))'], [/distance\(\s*(uEyeW|uEye)\s*,\s*(vWpos|vW)\s*\)/g, 'length($1-$2-vec3(0.,0.,vHill))'], [/distance\(\s*(vWpos|vW)\s*,\s*(uEyeW|uEye)\s*\)/g, 'length($2-$1-vec3(0.,0.,vHill))'], [/uVP\*vec4\(w,1\.\)/g /* is this window in the picture? gfx/streaks.js */, 'uVP*vec4(w+vec3(0.,0.,vHill),1.)']];
/** The line from a point to the eye: the place of a point (vWpos) stays flat, for the shadows and the light, so the lift comes back in where one looks along it. */
export const looking = (f) => LOOK.reduce((a, [re, to]) => a.replace(re, to), f);
const split = (s) => { const o = []; let d = 0, a = ''; for (const c of s.trim()) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (/\s/.test(c) && !d) { if (a) o.push(a); a = ''; } else a += c; } if (a) o.push(a); return o; };
/** What a word adds, in GLSL: metres. p, o: the corner and the foot in the world, when the word names none. */
export function liftOf(mode, args, p = 'vWpos.xyz', o = 'modelMatrix[3].xy') {
  const a = split(args); if (mode === 'drape') return a[1] ? `hillLift(min(hillAt((${a[0]})),${a[1]}))` : `hillLift(hillAt((${a[0] || `(${p}).xy`})))`; if (mode === 'stand' ) return `hillLift(hillAt((${a[0] || o})))`; if (mode === 'tilt') return `hillLift(hillAt((${a.length ? a.join('') : o}).xy))`;
  if (mode === 'base') return `hillLift(${a[1] ? `min(hillR((${a[0]})),${a[1]})` : `hillR((${a[0] || `(${p}).xy`}))`}${a[2] ? `+${a[2]}` : ''})`;
  if (mode === 'legs') { const q = a[0] || p; return `hillLift(hillF((${q}).xyz,(${a[1] || o})))`; }
  if (mode === 'level') return a[0] ? `hillLift(${a.join('')})` : `hillLift(hillAt(${o}))`; return '';
}
/** Where a corner and the foot of its thing are in the world, read out of the sum that brings it before the eye: [corner, foot], GLSL. v: the text up to that sum. */
export function whereOf(sum, v) {
  const own = 'modelMatrix[3].xy', inst = '(modelMatrix*instanceMatrix[3]).xy', arg = (s, i) => { let d = 0, a = i; for (let j = i; j < s.length; j++) { const c = s[j]; if (c === '(') d++; else if (c === ')') { if (!d) return s.slice(a, j); d--; } else if (c === ',' && !d) return s.slice(a, j); } return null; };
  const read = (s) => { let m; // the matrices before the place tell which frame it is in
    if ((m = /uVP\s*\*\s*(?:vec4\(|(\w+))/.exec(s))) { const q = m[1] ? `${m[1]}.xyz` : arg(s, m.index + m[0].length); return q && [`(${q}+uEyeW)`, null, 'uVP']; }
    if ((m = /modelViewMatrix\s*\*\s*instanceMatrix\s*\*\s*(?:vec4\(|(\w+))/.exec(s))) { const q = m[1] || `vec4(${arg(s, m.index + m[0].length)},1.)`; return [`(modelMatrix*instanceMatrix*${q}).xyz`, inst]; }
    if ((m = /modelViewMatrix\s*\*\s*(?:vec4\(|(\w+))/.exec(s))) { const q = m[1] || `vec4(${arg(s, m.index + m[0].length)},1.)`; return [`(modelMatrix*${q}).xyz`, m[1] && /instanceMatrix/.test(v) ? inst : own]; }
    if ((m = /viewMatrix\s*\*\s*(?:modelMatrix\s*\*\s*vec4\(|vec4\(|(\w+))/.exec(s))) { const mod = /modelMatrix/.test(m[0]), q = m[1] ? `${m[1]}.xyz` : arg(s, m.index + m[0].length), k = m[1] && [...v.matchAll(new RegExp(`\\b${m[1]}\\s*=([^;]*)`, 'g'))].pop()?.[1]; return q && [mod ? `(modelMatrix*vec4(${q},1.)).xyz` : `(${q})`, /instanceMatrix/.test(k || '') || (k && /\bm\b/.test(k) && /m\s*=\s*modelMatrix\s*\*\s*instanceMatrix/.test(v)) ? inst : own]; }
    return null; };
  const at = read(sum); if (at) return at; const c = /projectionMatrix\s*\*\s*(?:vec4\((\w+),1\.\)|(\w+))/.exec(sum), l = c && !c[1] && [...v.matchAll(new RegExp(`\\b${c[2]}\\s*=([^;]*)`, 'g'))].map((q) => q[1]); if (c && (c[1] || l.some((q) => /modelMatrix/.test(q) && !/iew/.test(q)))) return [c[1] ? `(${c[1]})` : `(${c[2]}.xyz)`, own]; /* the map's camera has the view inside its projection */ const m = /projectionMatrix\s*\*\s*\(?\s*(?:vec4\()?(\w+)/.exec(sum); if (!m) return null; // a picture that turns to the eye: its middle went to the eye before
  for (const q of [...v.matchAll(new RegExp(`\\b${m[1]}\\s*=([^;]*)`, 'g'))].reverse()) { const p = read(q[1]); if (p) return [p[0], `(${p[0]}).xy`, p[2]]; } return null;
}
/** A thing on wheels: round its foot it leans as the street does. Not on a deck, whose slope is not that of the ground below. */
const leaning = (w, foot, via) => `{ vec3 hf=${foot}, hq=${w[0]}; vec2 hg=hillG(hf.xy)*uHe.w*(1.-smoothstep(.6,1.4,hf.z)); if(gl_Position.xyz!=vec3(2.)) gl_Position+=${via || 'projectionMatrix*viewMatrix'}*vec4(-hg*(hq.z-hf.z),dot(hg,hq.xy-hf.xy),0.); } `;
const MARK = /\/\*hill:(\w+)([^*]*)\*\/\s*gl_Position\s*=/g;
/** A vertex shader that writes its own gl_Position: the lift goes in right after it. Corners that were thrown out of the picture stay there. */
export function lifted(v) {
  let out = '', at = 0, any = false, m; MARK.lastIndex = 0; while ((m = MARK.exec(v))) {
    const [, mode, args] = m; if (mode === 'none') continue; /* no place in the city */ let i = MARK.lastIndex, d = 0; for (; i < v.length && (d || v[i] !== ';'); i++) if (v[i] === '(') d++; else if (v[i] === ')') d--; const w = whereOf(v.slice(MARK.lastIndex, i), v.slice(0, m.index)) || [], a = args.trim(), via = w[2]; any = true; if (!a && !w[0]) throw new Error(`hills: no place in ${v.slice(m.index, i).slice(0, 120)}`);
    out += `${v.slice(at, m.index)}${v.slice(m.index, i + 1)} ${mode === 'tilt' ? leaning(w, a, via) : ''}{ vHill=${liftOf(mode, a, w[0], w[1] || (w[0] ? `(${w[0]}).xy` : undefined))}; if(gl_Position.xyz!=vec3(2.)) gl_Position+=${via ? `${via.trim()}[2]` : 'projectionMatrix*viewMatrix[2]'}*vHill; }`; at = i + 1;
  } return any ? out + v.slice(at) : null;
}
/** Puts text before the program itself: behind #version, #extension and what three.js wants first. */
const front = (s, t) => (/^\s*precision\b/.test(s) ? s.replace(/^\s*(precision[^;]*;\s*)+/, (q) => `${q}\n${t}`) : `${t}${s}`);
// herds that know their places themselves, not by a matrix: the number that holds the foot
const SEATS = [[/attribute vec4 pA, pC/, 'stand (modelMatrix*vec4(pA.xy,0.,1.)).xy'], [/attribute vec4 sA, sB/, 'stand (modelMatrix*vec4(sA.xy,0.,1.)).xy'], [/attribute vec4 cell, seat, tone/, 'stand (modelMatrix*vec4(seat.xy,0.,1.)).xy'], [/attribute vec4 (aBone, aWeight, aTan, )?aAnim, aBody/, 'legs']];
// nobody lays flags on a bank that no street is as steep as: behind the sidewalk (ground/glsl.js, kd metres from the kerb), and next to the kerb where it is steeper than 40 %, earth, grass and old leaves lie there, as in a wood (gr over 1.05). Up from the kerb a sidewalk may rise less than along the street: from 23 to 29 % on it is a bank
export const BARE = 'gr=max(0.,m.b)', BANK = 'gr=max(max(0.,m.b),1.5*step(mix(.40,.31,smoothstep(3.,4.5,m.r))+(nz(P*.33)-.5)*.04+(nz(P*4.1)-.5)*.012+(nz(P*19.)-.5)*.007,max(length(vHillG),smoothstep(2.6,3.4,m.r)*1.35*abs(dot(vHillG,normalize(vec2(mix(m1.r-m0.r,m3.r-m2.r,mf.y),mix(m2.r-m0.r,m3.r-m1.r,mf.x))+1e-5)))))*step(1.3,m.r+(nz(P*1.3+7.)-.5)*.5))'; // at once and not by and by: half grass is a front garden to that shader, and gets a kerb of stone
// no street climbs 40 %: where the map has one on such a slope it is the street of a bridge over it, and what lies there is earth
export const PAVED = 'road=vKind<.5||(piece&&!onW);', SLOPE = 'road=vKind<.5||(piece&&!onW); if(road&&length(vHillG)>.4+(nz(P*2.1)-.5)*.05){ if(piece) discard; road=false; kd=max(kd,5.); gr=1.5; pz=tr=0.; }';
// a quay as high as its bank: green and black only as high over the water as the tide comes, and the grain of the stone not drawn out
export const WALLS = [['vec4 u=sf(vec2(P.x+P.y,vWpos.z),0.,.23); float qh=vWpos.z+1.45,', 'float qh=vWpos.z+vHill; vec4 u=sf(vec2(P.x+P.y,qh),0.,.23); float'], ['smoothstep(-2.2,-.6,vWpos.z)); gR=mix(.42,.9,qe)', 'smoothstep(-.75,.85,qh)); gR=mix(.42,.9,qe)']];
/** Both texts of a program on the hills, or the same when it has nothing to do with them. */
export function onHills(s, word = '') {
  let v = lifted(s.vertexShader), f = s.fragmentShader; const own = !!v;
  if (!v && s.vertexShader.includes('#include <project_vertex>')) {
    word ||= SEATS.find((q) => q[0].test(s.vertexShader))?.[1] || ''; const [mode = '', ...rest] = word.split(' '), args = rest.join(' '), herd = '(\n#if defined(USE_BATCHING)||defined(USE_INSTANCING)\n 1\n#else\n 0\n#endif\n)'; let how;
    if (!mode) how = `\n#if defined(USE_BATCHING)||defined(USE_INSTANCING)\n vHill=${liftOf('stand', '', 'hq.xyz', 'ho.xy')};\n#else\n vHill=${liftOf('drape', '', 'hq.xyz')}; hs=1.;\n#endif\n`; else how = ` vHill=${liftOf(mode, args, 'hq.xyz', 'ho.xy')};${mode === 'drape' || mode === 'base' ? ' hs=1.;' : ''}${mode === 'tilt' ? ` { vec2 hg=hillG(ho.xy)*uHe.w*(1.-smoothstep(.6,1.4,ho.z)); hd=vec3(-hg*(hq.z-ho.z),dot(hg,hq.xy-ho.xy)); vec3 hn=inverseTransformDirection(vNormal,viewMatrix); vNormal=normalize((viewMatrix*vec4(hn.xy-hg*hn.z,hn.z+dot(hg,hn.xy),0.)).xyz); }` : ''}`;
    v = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 hq=vec4(transformed,1.), ho=vec4(0.,0.,0.,1.); vec3 hd=vec3(0.); float hs=0.;
#ifdef USE_BATCHING
 hq=batchingMatrix*hq; ho=batchingMatrix*ho;
#endif
#ifdef USE_INSTANCING
 hq=instanceMatrix*hq; ho=instanceMatrix*ho;
#endif
 hq=modelMatrix*hq; ho=modelMatrix*ho;${how}
 hd.z+=vHill; vec4 he=viewMatrix*vec4(hd,0.); mvPosition+=he; gl_Position+=projectionMatrix*he; vHill=hd.z; vHillG=hs>0.?hillG(hq.xy)*uHe.w:vec2(0.); }`);
    if (f.includes('#include <lights_physical_fragment>')) f = f.replace('#include <lights_physical_fragment>', '{ vec3 hn=inverseTransformDirection(normal,viewMatrix); normal=normalize((viewMatrix*vec4(hn.xy-vHillG*hn.z,hn.z,0.)).xyz); }\n#include <lights_physical_fragment>'); // ground on a slope looks up at right angles to it: that is what makes a hill lighter on one side
  }
  if (!v) return false; if (f.includes(BARE)) f = WALLS.reduce((t, [a, b]) => t.replace(a, b), f.replace(BARE, BANK).replace(PAVED, SLOPE)); f = looking(f); // a number that goes to the fragments costs one of the few places there: only where it is read
  const need = (n, t) => (new RegExp(`\\b${n}\\b`).test(f) ? `varying ${t} ${n};\n` : ''), A = need('vHill', 'float'), G = need('vHillG', 'vec2'); s.vertexShader = front(v, `${GLSL_HILL}${A || 'float vHill;\n'}${G || (own ? '' : 'vec2 vHillG;\n')}`); s.fragmentShader = front(f, A + G); if (/\buEyeW\b/.test(v) && /#ifdef WALK\b(?:(?!#endif)[^])*uniform\s+vec3[^;]*\buEyeW\b/.test(v)) { s.vertexShader = front(s.vertexShader, '#ifndef WALK\n#define uEyeW uHEye\nuniform vec3 uHEye;\n#endif\n'); s.uniforms.uHEye = W.uEyeW; } /* it has the eye only on foot; on the map it is needed too */ else if (/\buEyeW\b/.test(v) && !/uniform\s+vec3[^;]*\buEyeW\b/.test(v)) { s.vertexShader = front(s.vertexShader, 'uniform vec3 uEyeW;\n'); s.uniforms.uEyeW = W.uEyeW; } Object.assign(s.uniforms, HILL); return true;
}
const done = new WeakSet();
/** Lets one material stand on the hills. After everybody else has had his turn with it: whatever they wrote is read here. */
export function hill(m) {
  if (!hills.on || !m || done.has(m)) return m; done.add(m); const own = Object.prototype.hasOwnProperty, prev = own.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = own.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, word = m.userData?.hill || '';
  m.onBeforeCompile = function (s, r) { const me = this?.isMaterial ? this : m; prev?.call(me, s, r); if (me === m || !done.has(me)) onHills(s, me.userData?.hill || ''); }; /* a copy that wears this and has had its own turn does it itself, at the end */ m.customProgramCacheKey = () => `hill ${word}|${key ? key.call(m) : prev ? prev.toString() : ''}`; m.needsUpdate = true; return m;
}

/** The passes that work out a place from the depth of the picture and ask the flat fields about it (rays in the haze, light that comes back): the ground is taken off again. */
export function hillPass(m) {
  if (!hills.on || !m?.fragmentShader) return m; const f = m.fragmentShader, g = f.replace('w=uEyeW+D*z, P=', 'w=flatAt(uEyeW+D*z), P=').replace('g=seen(w);', 'g=seen(flatAt(w));').replace('envAt(uEye+D*z,', 'envAt(flatAt(uEye+D*z),').replace('tubeAt(uEye+D*z,', 'tubeAt(flatAt(uEye+D*z),');
  if (g !== f) { m.fragmentShader = `${GLSL_HILL}vec3 flatAt(vec3 w){ return w-vec3(0.,0.,hillLift(hillAt(w.xy))); }\n${g}`; Object.assign(m.uniforms, HILL); } return m;
}

// ------------------------------------------------------------------ the numbers of the moment
const texture = (a, n) => { const t = new THREE.DataTexture(a, n, n, THREE.RedIntegerFormat, THREE.ShortType); t.internalFormat = 'R16I'; t.unpackAlignment = 2; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
/** The window of heights round the eye, and the height that is 0 in the picture. */
let alive = null; // one for the map and the walk
/** The window with the walls: four numbers for each point of the finer grid (climb/earth.js) round the player. Cells are worked out a few at a time, the nearest first; a square that is not there yet comes later. */
function wallWindow(low) {
  const n = low ? 256 : 384, C = n / PART, a = new Int16Array(n * n * 4), t = new THREE.DataTexture(a, n, n, THREE.RGBAIntegerFormat, THREE.ShortType), half = (C / 2 - 1) * CELL; t.internalFormat = 'RGBA16I'; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; HILL.uHl.value = t;
  const held = new Float64Array(C * C).fill(-1); let ci = 1e9, cj = 0, todo = [], wait = 0, full = false; const wipe = (s, q) => { for (let v = 0; v < PART; v++) a.fill(0, ((q * PART + v) * n + s * PART) * 4, ((q * PART + v) * n + s * PART + PART) * 4); }, mod = (v) => ((v % C) + C) % C;
  function cell(i, j) { // true when it is settled what lies there
    const s = mod(i), q = mod(j), k = q * C + s, id = i * 4194304 + j; if (held[k] === id) return 1; const X = floor(i / CELLS), Y = floor(j / CELLS), E = square(X, Y); if (held[k] !== -1) { if (held[k] >= 0 && held[k] % 1 === 0) { wipe(s, q); t.needsUpdate = true; } held[k] = -1; } if (!E) return 0; const b = E.born ? block(E, i - X * CELLS, j - Y * CELLS) : -1; if (b < 0) { held[k] = -2; return 1; }
    for (let v = 0; v < PART; v++) a.set(E.a.subarray((b * PART + v) * PART * 4, (b * PART + v + 1) * PART * 4), ((q * PART + v) * n + s * PART) * 4); held[k] = id; t.needsUpdate = true; return 2; }
  return {
    look(x, y, ms = 1) {
      const i = floor((x + OFFSET[0]) / CELL), j = floor((y + OFFSET[1]) / CELL), far = max(abs(i - ci), abs(j - cj)), t0 = performance.now(); if (far >= 4 || (!full && !todo.length && wait-- <= 0)) { const all = far > C / 2, old = ci; todo = []; full = true; for (let q = -C / 2; q < C / 2; q++) for (let p = -C / 2; p < C / 2; p++) if (all || far < 4 || old === 1e9 || abs(p) + abs(q) < 12 || abs(i + p + 0.5 - ci) > C / 2 || abs(j + q + 0.5 - cj) > C / 2) todo.push([p * p + q * q, i + p, j + q]); if (far >= 4) { ci = i; cj = j; } todo.sort((u, v) => v[0] - u[0]); wait = 30; HILL.uHw.value.set(x, y, half - 4 * CELL, n); }
      while (todo.length) { const [, p, q] = todo.pop(); if (!cell(p, q)) full = false; if (performance.now() - t0 > ms) break; }
    },
    get busy() { return todo.length > 0; }, all(x, y) { do this.look(x, y, 1e9); while (todo.length); }, dispose() { t.dispose(); HILL.uHw.value.z = 0; },
  };
}
export function createHills({ base, on, shared = false, low = false }) {
  hills.start({ base, on }); if (alive && hills.on && (shared || alive.shared)) { if (!shared) alive.low = low; return alive; } let walls = null; if (hills.on && !HILL.uHl.value) { const t = new THREE.DataTexture(new Int16Array(4), 1, 1, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.needsUpdate = true; HILL.uHl.value = t; } const cells = hills.on ? new Int16Array(N * N) : null, slots = new Array(B * B).fill(''), near = hills.on ? texture(cells, N) : null, SIZE = CELL * CELLS; let far = null, ax = 1e9, ay = 0, last = null, lx = 0, ly = 0, cab = false; if (near) HILL.uHn.value = near; if (near) HILL.uHf.value = texture(new Int16Array(4), 2);
  /** One street tile into its place. A tile that does not exist (open water) gets the far heights. */
  function put(X, Y, t) {
    const sx = ((X % B) + B) % B, sy = ((Y % B) + B) % B, x0 = sx * CELLS, y0 = sy * CELLS; if (t) for (let j = 0; j < CELLS; j++) cells.set(t.h.subarray((j + 1) * RING + 1, (j + 1) * RING + 1 + CELLS), (y0 + j) * N + x0);
    else { const ox = X * SIZE - OFFSET[0], oy = Y * SIZE - OFFSET[1]; for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) cells[(y0 + j) * N + x0 + i] = Math.round(hills.wide(ox + i * CELL, oy + j * CELL) / STEP); } near.needsUpdate = true;
  }
  const R = MELT[1] + 30, lo = (v) => floor((v - R) / SIZE), hi = (v) => floor((v + R) / SIZE);
  let beat = 0;
  function look(x, y) {
    if (!hills.on) return; if (abs(x - ax) + abs(y - ay) > 40 || (++beat > 3 && (beat > 40 || !hills.settled(x, y, 160)))) { beat = 0; /* also where he stands still: only so many squares are kept, and the map and the great bridges ask for those of the whole city */ ax = x; ay = y; hills.around(x, y).catch(() => { ax = 1e9; }); }
    const f = hills.region; if (f && f !== far) { far = f; HILL.uHf.value.dispose(); HILL.uHf.value = texture(f.h, f.n); HILL.uHg.value.set(f.x, f.y, 1 / f.cell, f.n); slots.fill(''); }
    if (!far) return; const X = x + OFFSET[0], Y = y + OFFSET[1], X0 = B * floor((floor(X / SIZE) - 2) / B), Y0 = B * floor((floor(Y / SIZE) - 2) / B); HILL.uHo.value.set(X0 * SIZE - OFFSET[0], Y0 * SIZE - OFFSET[1], 1 / CELL, STEP / (2 * CELL));
    for (let i = lo(X); i <= hi(X); i++) for (let j = lo(Y); j <= hi(Y); j++) { const t = hills.square(i, j), k = (((j % B) + B) % B) * B + (((i % B) + B) % B), id = `${i},${j},${t ? 1 : 0}`; if (slots[k] === id) continue; slots[k] = id; put(i, j, t); }
  }
  /** On foot the walls are there too; the map is too far away for them. */
  const afoot = () => { if (!hills.joined) join(); return (walls ||= wallWindow(api.low)); }, stood = (x, y, r) => { for (let i = floor((x + OFFSET[0] - r) / SIZE); i <= floor((x + OFFSET[0] + r) / SIZE); i++) for (let j = floor((y + OFFSET[1] - r) / SIZE); j <= floor((y + OFFSET[1] + r) / SIZE); j++) if (hills.square(i, j) && !square(i, j)) return false; return true; };
  const WELL = [0, 0], api = {
    shared, look, low, /** The map has the picture now. */ map() { if (!walls) return; walls.dispose(); walls = null; hills.join(null); }, /** Everything about the walls at once (tests, a jump). */ walls(x, y) { afoot().all(x, y); },
    /** Is the ground known for r metres round a place? */
    ready: (x, y, r = 120) => !hills.on || (!!hills.region && hills.settled(x, y, r) && (afoot(), stood(x, y, r))),
    /** Before the picture, after whoever holds the camera has placed it over a flat city: which height is 0 (the ground under the player, eased just as player.js eases his height, so that the sum is even on a deck over a bank),
     *  and the lens stays out of the slope behind him. ride: he sits in something that is drawn rigid around the eye. under: in a station, where there are no hills. well: the stairs to the subway in whose opening he stands: there the lens is in the hill, and may be. */
    follow(me, cam, dt, { ride = false, under = false, well = null } = {}) {
      if (!hills.on) return; look(me.x, me.y); afoot().look(me.x, me.y); hills.eye(me.x, me.y); const h = hills.h(me.x, me.y), e = HILL.uHe.value; if (last === null || ride || cab || under || hypot(me.x - lx, me.y - ly) > 6) last = h; else last += hills.drop(lx, ly, me.x, me.y), last += (h - last) * (1 - exp(-(me.grounded ? 14 : 30) * dt)); lx = me.x; ly = me.y;
      e.set(me.x, me.y, last, under ? 0 : 1); if (under) return; if (well) { const p = cam.position; local(well, p.x, p.y, WELL); if (abs(WELL[1]) < well.half + KERBW && WELL[0] > well.a && (WELL[0] < well.end || p.z < TOP - SLAB)) return; } const g = hills.h(cam.position.x, cam.position.y) - last + (ride ? 0.2 : 0.38); if (cam.position.z < g && me.z > -1 && cam.position.z > g - 4) { cam.position.z = g; cam.updateMatrixWorld(true); }
    },
    /** A room behind a door: d its frame (play/rooms/doors.js), W wide, D deep. d.lift: the ground before its door; without one the level of the house it lies in. null: he is out again. */
    room(d, W = 0, D = 0, level = null) { if (!hills.on) return; if (!d) { hills.room = null; HILL.uHr.value[1].z = 0; return; } const v = D / 2 + 0.02, a = d.area /* a roof: the whole house */, x = a ? a.x : d.ox + (d.tx * W) / 2 - d.ty * v, y = a ? a.y : d.oy + (d.ty * W) / 2 + d.tx * v, h = d.lift ?? level ?? hills.true(x, y), tx = a ? 1 : d.tx, ty = a ? 0 : d.ty, hw = a ? a.hx : W / 2 + 0.05, hd = a ? a.hy : D / 2; hills.room = { x, y, tx, ty, hw, hd, h }; HILL.uHr.value[0].set(x, y, tx, ty); HILL.uHr.value[1].set(hw, hd, 1, h); },
    /** The train or bus he rides in, above the ground, or null: its floor is level from end to end and rides at the height of its middle, however the street lies under its wheels. P: x, y, h, room (vehicles). Right before follow(). */
    cabin(P) { if (!hills.on || (!P && !cab)) return; cab = !!P; if (!P) { hills.room = null; HILL.uHr.value[1].z = 0; return; } hills.room = null; const h = hills.h(P.x, P.y), r = P.room, tx = Math.cos(P.h), ty = Math.sin(P.h), hw = (r.len ? r.len / 2 : max(-r.x0, r.x1)) + 0.3, hd = r.hw + 0.3; hills.room = { x: P.x, y: P.y, tx, ty, hw, hd, h }; HILL.uHr.value[0].set(P.x, P.y, tx, ty); HILL.uHr.value[1].set(hw, hd, 1, h); },
    /** He moves in the flat city; who flies or walks on a deck keeps his height over the sea. */
    carry(me, x, y) { if (hills.on && (!me.grounded || abs(me.z) > 0.5)) me.z += hills.h(x, y) - hills.h(me.x, me.y); },
    dispose() { api.map(); alive = null; hills.room = null; HILL.uHr.value[1].z = 0; near?.dispose(); HILL.uHf.value?.dispose(); },
  }; if (hills.on) alive = api; return api;
}

// ------------------------------------------------------------------ what is in the picture
let was = null; const C = new THREE.Vector3();
/** While `on`, whoever asks a camera's frustum asks about the hills: the ball round a thing is lifted by the ground under it, and grows by the slope. three.js itself asks through here. */
export function seeing(on) {
  if (!hills.on || !HILL.uHe.value.w) on = false; if (on && !was) { was = THREE.Frustum.prototype.intersectsSphere; THREE.Frustum.prototype.intersectsSphere = function (s) { if (!(s.radius < 1e6)) return true; C.copy(s.center); const e = HILL.uHe.value, r = s.radius; C.z += hills.h(C.x, C.y) - e.z; const P = this.planes, R = r * 1.25 + 0.5; for (let i = 0; i < 6; i++) if (P[i].distanceToPoint(C) < -R) return false; return true; }; }
  else if (!on && was) { THREE.Frustum.prototype.intersectsSphere = was; was = null; }
}
/** By how much a thing at x, y stands higher in the picture than in the flat city. */
/** ... and by how much a mesh that is drawn as 'base'. */
export const liftBare = (x, y) => { const e = HILL.uHe.value; return e.w ? hills.true(x, y) - e.z : 0; };
export const liftAt = (x, y) => { const e = HILL.uHe.value; return e.w ? hills.h(x, y) - e.z : 0; };
/** The same for a box, given by its middle and half its sides: [lowest, highest]. A street tile on a hillside reaches 70 m higher than the ground in its middle, a block of houses 30 m. Kept, because the houses ask in every picture; worked out again when the fine ground has come. */
const spans = new Map(), span = (x, y, hx, hy) => {
  const k = ((round(x * 2) + 262144) * 1048576 + round(y * 2) + 262144) * 2 + (hx > 100 ? 1 : 0); let r = spans.get(k); if (r && (r[2] || r[3] === hills.turn)) return r; if (spans.size > 30000) spans.clear(); let lo = 1e9, hi = -1e9, all = 1; const n = hx > 100 ? 14 : 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = x + hx * ((2 * i) / n - 1), v = y + hy * ((2 * j) / n - 1), h = hills.land(u, v); if (Number.isNaN(hills.near(u, v))) all = 0; if (h < lo) lo = h; if (h > hi) hi = h; } spans.set(k, (r = [lo - 1.5, hi + 1.5, all, hills.turn])); return r; };
/** How high the lens is over the sea: it counts from the ground under the player, not from that under itself. Looked at from above (above.js) the two lie a hundred metres apart. */
export const overSea = (p) => p.z + (hills.on ? (HILL.uHe.value.w ? HILL.uHe.value.z : hills.h(p.x, p.y)) : 0);
/** The highest ground in such a box, over the sea. */
export const highest = (x, y, hx, hy) => (hx + hy > 12 ? span(x, y, hx, hy)[1] : hills.h(x, y) + (hx + hy) * 0.06);
export function liftIn(x, y, hx, hy, o) { const e = HILL.uHe.value; if (!e.w) { o[0] = o[1] = 0; return o; } const r = span(x, y, hx, hy); o[0] = r[0] - e.z; o[1] = r[1] - e.z; return o; }
