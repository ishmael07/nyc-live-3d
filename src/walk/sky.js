// Sky, sun, moon, stars and clouds as one ball around the eye. Colours come from the table in gfx/atmo.js, which also lights the streets; the clouds from gfx/clouds.js; what stands behind them from gfx/heavens.js.
import * as THREE from 'three';
import { GLSL_SKY, moonLux, through } from './gfx/atmo.js';
import { lift, starsAt, planetsAt, toGround, days, tint } from './gfx/heavens.js';
import { GLSL_CLOUDS, createClouds } from './gfx/clouds.js';
import { W, OUT2 } from './shade.js';
import { STRUCK } from './gfx/daylight.js';

export const DOME = /* glsl */ `varying vec3 vD; uniform sampler2D tSky; uniform vec3 uSunV, uSunE; uniform float uLive; uniform vec4 uFlash; // uLive: how much livelier than the table: a photo of a blue sky is, one of a sunset is colourful enough. uFlash: where lightning lights the clouds from within, how strongly
uniform vec4 uSunD, uMoon; uniform vec3 uSunC, uMoonS, uMoonN, uMoonC; uniform vec2 uMoonK; // the sun one sees: where, how flat the air has pressed it, how bright | the moon: where, half its width; towards its sun; its north; how bright; the light the earth throws on its dark side, how flat
${GLSL_SKY}
${GLSL_CLOUDS}
#ifdef DISC
float blob(vec2 q, vec2 c, vec2 r){ q=(q-c)/r; return exp(-dot(q,q)*1.4); }
// the face of the moon as one sees it without a glass: the dark seas, and the bright rays in the south
float seas(vec2 q){ float s=blob(q,vec2(-.27,.52),vec2(.33,.28))+blob(q,vec2(.29,.46),vec2(.18))+blob(q,vec2(.47,.14),vec2(.25,.19))+blob(q,vec2(.83,.29),vec2(.08,.12))+.8*blob(q,vec2(.77,-.09),vec2(.12,.2))+.7*blob(q,vec2(.55,-.27),vec2(.11))+blob(q,vec2(-.74,.22),vec2(.22,.42))+.9*blob(q,vec2(-.6,-.41),vec2(.12))+.8*blob(q,vec2(-.22,-.33),vec2(.26,.19))+.5*blob(q,vec2(0.,.83),vec2(.5,.06)); return 1.-.42*min(s,1.)+.16*blob(q,vec2(-.14,-.68),vec2(.12)); }
#endif
void main(){
  #ifdef TWO
    gB=vec4(.5,.5,1.,0.);
  #endif
  vec3 d=normalize(vD), c=skyAt(d); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,uLive),0.); c=cloudy(d,c); if(uFlash.w>0.){ float n=texture2D(tCi,d.xy/(.35+d.z)*.31).r, k=${STRUCK}*(.35+1.1*n*n); c+=(c*2.+vec3(.78,.86,1.05)*(1.-.8*gThru))*uFlash.w*k; }
  #ifdef DISC
  float mu=dot(d,uSunD.xyz);
  if(uSunC.x>0.&&mu>.97){ vec3 r=normalize(vec3(-uSunD.y,uSunD.x,0.)), u=cross(uSunD.xyz,r); u*=sign(u.z); vec2 q=vec2(dot(d,r),dot(d,u)/uSunD.w)/.00465; float e=length(q), w=fwidth(e)*.7; c+=(uSunC*(1.-.45*(1.-sqrt(max(1.-e*e,0.))))*smoothstep(1.+w,1.-w,e)+uSunC*(.008*exp((mu-1.)*12000.)+.0014*exp((mu-1.)*900.)))*gThru*smoothstep(-.006,-.001,d.z); } // the sun itself and the glow close around it
  float mm=dot(d,uMoon.xyz); if(uMoonC.y>0.&&mm>.9998){ vec3 r=cross(uMoon.xyz,uMoonN); vec2 q=vec2(dot(d,r),dot(d,uMoonN))/uMoon.w; q.y/=uMoonK.y; float e2=dot(q,q), e=sqrt(e2), w=fwidth(e)*.7, k=smoothstep(1.+w,1.-w,e); if(k>0.){ vec3 n=q.x*r+q.y*uMoonN-uMoon.xyz*sqrt(max(1.-e2,.0)); float l=dot(n,uMoonS), f=max(l,0.)/(max(l,0.)+.35*sqrt(max(1.-e2,.02))); c+=uMoonC*(f*1.35*smoothstep(-.02,.05,l)+uMoonK.x)*seas(q)*k*gThru; } } // dust scatters light back to where it came from: the full moon is a flat disc, not a ball
  #endif
  gl_FragColor=vec4(c,1.);
}`;
// Stars and planets as points. Their light is true: a star of the first magnitude, spread over two points of the picture, against the glow of the city; so over Midtown a handful are left, over the harbour in winter eighty.
const STAR = { vs: /* glsl */ `attribute vec4 aC; uniform mat3 uTurn; uniform float uPt, uLight, uT; varying vec3 vC; uniform vec3 uSunV;
${GLSL_CLOUDS}
void main(){ vec3 d=uTurn*position; float z=max(d.z,.02), X=1./(z+.025*exp(-11.*z)); d.z+=.0003/(z+.06); vC=vec3(0.); gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; if(d.z>.01){ cloudy(d,vec3(0.)); float tw=1.+.22*smoothstep(.5,.1,d.z)*step(aC.w,8.)*sin(uT*(7.+aC.w)+aC.w*40.); // low stars twinkle
    float f=uLight*exp(-.26*X)*tw*gThru; vC=aC.rgb*f*vec3(1.,1.-.012*X,1.-.035*X); if(max(vC.r,vC.b)>.002){ vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); /*hill:none*/gl_Position=p.xyww; gl_Position.z*=.9999998; gl_PointSize=uPt; } } }`,
  fs: /* glsl */ `varying vec3 vC; void main(){
  #ifdef TWO
    gB=vec4(.5,.5,1.,0.);
  #endif
  vec2 q=(gl_PointCoord-.5)*6.; gl_FragColor=vec4(vC*exp(-dot(q,q)*.9),0.); }` };
// The finished sky with its clouds as one picture (the upper half folded into a square), for whoever mirrors it: one look instead of six.
const SEEN = /* glsl */ `varying vec2 vUv; uniform sampler2D tSky; uniform vec3 uSunV, uSunE; uniform float uLive;
${GLSL_SKY}
${GLSL_CLOUDS}
void main(){ vec2 u=vUv*2.-1., q=vec2(u.x+u.y,u.x-u.y)*.5; vec3 d=normalize(vec3(q,1.-abs(q.x)-abs(q.y)+1e-4)), c=skyAt(d); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,uLive),0.); c=cloudy(d,c); gl_FragColor=vec4(max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,.83333),0.),1.); }`; // as pale as the table: who reads either of them makes it livelier himself
export function createSky(low, ultra = false) {
  const air = [1, 1, 1], clouds = createClouds({ low, ultra, S: W.uCloudS }), V4 = (...a) => ({ value: new THREE.Vector4(...a) }), V3 = (...a) => ({ value: new THREE.Vector3(...a) }), U = { tSky: { value: null }, uSunV: W.uSunV, uSunE: W.uSunE, uT: { value: 0 }, uLive: { value: 1.2 }, uFlash: W.uFlash, uSunD: V4(0, 0, 1, 1), uSunC: V3(), uMoon: V4(0, 0, -1, 0.0045), uMoonS: V3(1, 0, 0), uMoonN: V3(0, 0, 1), uMoonC: V3(), uMoonK: { value: new THREE.Vector2(0, 1) }, ...clouds.U };
  const vs = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); /*hill:none*/gl_Position=p.xyww; gl_Position.z*=.9999999; }';
  const mat = (defines, two) => new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: vs, fragmentShader: (two ? OUT2 : '') + DOME, side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const geo = new THREE.SphereGeometry(1, 48, 24).rotateX(Math.PI / 2), dome = new THREE.Mesh(geo, mat(low ? { DISC: 1 } : { DISC: 1, CLOSE: 1 }, true)); dome.frustumCulled = false; dome.renderOrder = 50;
  // the stars: places in the sky's own frame, which one turn brings over the city
  let starT = 0, turnT = 0; const SU = { ...U, uTurn: { value: new THREE.Matrix3() }, uPt: { value: 6 }, uLight: { value: 0 } }, list = starsAt(new Date()), NS = list.length + 5, sg = new THREE.BufferGeometry(), SP = new Float32Array(NS * 3), SC = new Float32Array(NS * 4); sg.setAttribute('position', new THREE.BufferAttribute(SP, 3)); sg.setAttribute('aC', new THREE.BufferAttribute(SC, 4));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: SU, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: STAR.vs, fragmentShader: OUT2 + STAR.fs, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, toneMapped: false })); stars.frustumCulled = false; stars.renderOrder = 51; stars.visible = false; dome.add(stars); const vp = new THREE.Vector4();
  stars.onBeforeRender = (r, _, cam) => { r.getCurrentViewport(vp); const a = 2 / (cam.projectionMatrix.elements[5] * vp.w), px = Math.max(5, vp.w / 150); SU.uPt.value = px; SU.uLight.value = (14 * 2.54e-6 * light) / (a * a * (px / 6) ** 2 * 3.49); }; let light = 0; // the light of a star of magnitude 0, in lux, over the points of the picture that it is spread over. Six times what a camera would catch: eyes that have got used to the dark see more
  function chart(t) { if (Math.abs(t - starT) > 3 * 86400000 || !starT) { starT = t; const D = new Date(t); [...starsAt(D), ...planetsAt(D)].forEach((q, i) => { const c = tint(q.bv), f = 10 ** (-0.4 * q.mag); SP.set(q.dir, i * 3); SC.set([c[0] * f, c[1] * f, c[2] * f, q.name ? 9 : (i * 0.618) % 1 * 6], i * 4); }); sg.attributes.position.needsUpdate = sg.attributes.aC.needsUpdate = true; } if (Math.abs(t - turnT) > 1500) { turnT = t; const G = toGround(days(new Date(t))); SU.uTurn.value.set(...G[0], ...G[1], ...G[2]); } }
  const probe = new THREE.Scene(), pd = new THREE.Mesh(geo, mat({}, false)); pd.frustumCulled = false; probe.add(pd);
  const P = low ? 512 : 1024, seen = new THREE.WebGLRenderTarget(P, P, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }), picture = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: SEEN, depthTest: false, depthWrite: false, toneMapped: false })); seen.scissorTest = true; U.tSeen = { value: seen.texture }; let row = 0, first = true;
  return { dome, probe, U, clouds, picture, programs: [...clouds.programs, picture.material], stars,
    dusk: clouds.dusk,
    /** One step per frame of the clouds and of the picture for the mirrors. sun: where it really stands. */
    update(r, paint, sun, w, eye, dt, fresh) { const F = U.uFlash.value, f = w.flash || 0; if (f > 0.002) { const q = w.flashAt; F.set(q.x, q.y, 1400 + 0.25 * q.far, 0).normalize(); F.w = f * w.flashLight; } else F.w = 0; clouds.update(r, paint, sun, w, eye, dt, fresh); const n = P / 16, all = first || fresh; seen.scissor.set(0, all ? 0 : row * n, P, all ? P : n); paint(r, picture.material, seen); row = (row + 1) % 16; first = false; },
    /** For every picture: where sun, moon and stars stand and how bright they look. env: as in env.js; beam: light of the free sun; unit: the picture's units per lux; */
    place(env, beam, unit) {
      const a = env.altDeg, h = ((a + lift(a)) * Math.PI) / 180, l = beam[0] * 0.2126 + beam[1] * 0.7152 + beam[2] * 0.0722, k = 60 * Math.min(1, 1.1 / Math.max(l, 1e-6)) * clouds.c.far /* behind a deck that rains nobody sees it, not even low in the west */; U.uSunD.value.set(Math.cos(env.az) * Math.cos(h), Math.sin(env.az) * Math.cos(h), Math.sin(h), Math.max(0.78, 1 + (lift(a + 0.2) - lift(a - 0.2)) / 0.4)); U.uSunC.value.set(beam[0] * k, beam[1] * k, beam[2] * k);
      const m = env.moon, alt = (m.alt * 180) / Math.PI, up = lift(alt); if (alt > -0.9 && m.size > 0) { const z = alt + up, c = Math.cos((z * Math.PI) / 180), v = U.uMoon.value.set(Math.cos(m.az) * c, Math.sin(m.az) * c, Math.sin((z * Math.PI) / 180), m.size), n = U.uMoonN.value.set(...m.north), d = n.x * v.x + n.y * v.y + n.z * v.z; n.set(n.x - v.x * d, n.y - v.y * d, n.z - v.z * d).normalize(); U.uMoonS.value.set(...m.sun); const t = through(alt, air), x = ((moonLux(60, m.k) / Math.max(m.k, 0.02) / 6.6e-5) * unit * t[1]) / 1, s = x / (1 + x / 1.15) / Math.max(t[1], 0.02); U.uMoonC.value.set(t[0] * s, t[1] * s, t[2] * s); U.uMoonK.value.set(0.006 * (1 - m.k) * env.night, Math.max(0.78, 1 + (lift(alt + 0.2) - lift(alt - 0.2)) / 0.4)); } else U.uMoonC.value.set(0, 0, 0);
      light = unit; stars.visible = unit > 0.0012; if (stars.visible) chart(env.t);
    },
    /** T: what skyOf() gives; up: sine of the height of the sun; white: snow on the roofs. */
    set(T, cloud, up = 0, white = 0) { const half = new Uint16Array(T.data.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(T.data[i]); let t = U.tSky.value; if (!t) { t = U.tSky.value = new THREE.DataTexture(half, T.w, T.h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; } else t.image.data = half; t.needsUpdate = true; clouds.light(T, up, white); { const a = Math.max(0, Math.min(1, (up - 0.05) / 0.15)); const max0 = (v) => Math.max(0, v); U.uLive.value = 1.02 + 0.18 * a * a * (3 - 2 * a) + 0.38 * max0(2 * T.night - 1) /* by night the blue overhead and the warm glow over the roofs would else run together to grey */; } },
    dispose() { sg.dispose(); stars.material.dispose(); U.tSky.value?.dispose(); U.tSky.value = null; clouds.dispose(); seen.dispose(); first = true; } };
}
