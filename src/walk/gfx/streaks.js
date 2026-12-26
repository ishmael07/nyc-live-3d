// Lights on wet ground: every lamp, headlight, traffic light and screen drawn out towards the viewer into a long broken streak, as rough wet asphalt does it.
// The ground is drawn once more, only with that shine. The length and the width of a streak are not made up: they follow from how far the small slopes of the wet surface would have to lean to send that light into the eye.
// In standing water the streak goes out: there the sharp mirror image of the picture itself (gfx/passes.js) takes over. And a window or a screen that is in the picture is mirrored there on thin water as well: here only what lies beyond its edges, so that nothing shines twice.
import * as THREE from 'three';
import { W } from '../shade.js';
import { SCREEN, fillScreen } from '../billboards.js';
import { GN, H } from '../build.js';
import { LAMPG } from './lamplight.js';

/** How much of a light arrives at the eye from a wet spot: the numbers the shader works with, for the tests. alpha: roughness; all in metres, ground at height 0. */
export function sheen(eye, L, x, y, alpha = 0.1) { const n = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, E = n([eye[0] - x, eye[1] - y, eye[2]]), D = [L[0] - x, L[1] - y, L[2]], d2 = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, l = n(D), hx = E[0] + l[0], hy = E[1] + l[1], hz = E[2] + l[2], s = (hx * hx + hy * hy) / (hz * hz * alpha * alpha); return 1 / (1 + s) ** 2 / d2 / Math.max(E[2], 0.03); }

/** Slots for the first n of a list. What already has a place keeps it, so that nothing jumps; the new fades in, the old out (s.w). */
export function hold(list, S, key, n) { for (const s of S) s.on = false; let q = 0; for (const o of list) { if (q >= n) break; const s = S.find((p) => p[key] === o) || S.find((p) => !p.on && p.w <= 0 && !list.slice(0, n).includes(p[key])); q++; if (!s) continue; if (s[key] !== o) { s[key] = o; s.w = 0; } s.on = true; } }

export function createStreaks({ walk, view, lights, boards, low }) {
  const NP = low ? 10 : 26, NB = low ? 4 : 12, group = new THREE.Group(), floors = new Map(), V = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  const own = !!boards.uniforms.uShine; // the screens say how bright they are
  const slots = Array.from({ length: NP }, () => ({ l: null, w: 0, on: false })), pans = Array.from({ length: NB }, () => ({ b: null, w: 0, on: false }));
  const U = { uK: { value: 0 }, uN: { value: 0 }, uM: { value: 0 }, lP: { value: V(NP) }, lC: { value: V(NP) }, lD: { value: V(NP) }, b0: { value: V(NB) }, b1: { value: V(NB) }, b2: { value: V(NB) }, b3: { value: V(NB) }, b4: { value: V(NB) }, uVP: { value: new THREE.Matrix4() }, uMir: { value: 0 }, uEyeW: W.uEyeW, uWet: W.uWet, uRain: W.uRain, uTime: W.uTime, uSide: { value: null } /* how low the ground lies, see ground/state.js */, ...boards.uniforms };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: U, vertexShader: 'attribute float kind; varying vec3 vP; varying vec2 vL; varying float vKind; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vL=position.xy; vKind=kind; /*hill:drape*/gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${SCREEN} ${own ? 'uniform float uShine;' : ''}
      uniform sampler2D uSide; uniform vec3 uEyeW; uniform float uK,uWet,uRain; uniform int uN,uM; uniform mat4 uVP; uniform float uMir; uniform vec4 lP[${NP}],lC[${NP}],lD[${NP}],b0[${NB}],b1[${NB}],b2[${NB}],b3[${NB}],b4[${NB}]; varying vec3 vP; varying vec2 vL; varying float vKind;
      float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      ${LAMPG}
      float off(vec3 w){ vec4 c=uVP*vec4(w,1.); if(uMir<=0.||c.w<=.1) return 1.; vec2 q=c.xy/c.w*.5+.5, m=smoothstep(0.,.08,min(q,1.-q)); return 1.-uMir*m.x*m.y; } // what the picture itself can mirror
      float cdf(float x){ return .5+.5*x/sqrt(1.+x*x); }
      void main(){
        vec3 E=uEyeW-vP; float L=length(E), D=length(E.xy); if(E.z<.05||D>112.) discard; E/=L; vec2 g=mod(vP.xy,512.); bool road=vKind<.5; float px=L*.0016/max(E.z,.03); // how long a pixel is on the ground
        float dip=texture2D(uSide,(vL/${H.toFixed(6)}+vec2(.5,${2 * (GN + 1)}.5))/vec2(${GN + 1}.,${3 * (GN + 1)}.)).r+(road?.04:-.02), need=mix(.80,.575,smoothstep(.15,1.,uWet)), pud=smoothstep(.10,.30,uWet)*smoothstep(need-.04,need+.03,dip)*step(.5,abs(vKind-1.)); // the same hollows as in ground/glsl.js
        // the film of water is not even: it leans a little one way here and the other way there, in the distance one sees the waves, at one's feet the grain of the stones. What is too small to see makes the surface rougher instead
        vec2 a1=vec2(vno(g*1.1)-.5,vno(g*1.1+37.)-.5), a2=vec2(vno(g*5.3+11.)-.5,vno(g*5.3+71.)-.5), a3=vec2(vno(g*40.)-.5,vno(g*40.+19.)-.5); float k2=1.-smoothstep(.05,.20,px), k3=1.-smoothstep(.012,.05,px), al=(road?.05:.08)+.02*(1.-k2)+.015*(1.-k3)+.03*uRain; vec2 lean=a1*.05+a2*(.13*k2*mix(.25,1.,smoothstep(.006,.03,px)))+a3*.11*k3; float film=mix(${low ? '.34' : '.60'},1.12,smoothstep(.35,.62,vno(g*.83+5.)*.6+vno(g*3.1)*.4)); film*=1.+1.2*(1.-smoothstep(.004,.016,px))*(vno(g*95.)-.5); if(!road) film*=.4;
        vec3 sum=vec3(0.), win=vec3(0.); float a=al*al; vec3 n=normalize(vec3(-lean,1.)), r=reflect(-E,n); r.z=max(r.z,.02); float rl=length(r.xy); vec2 rd=r.xy/max(rl,1e-3); float m=r.z/max(rl,1e-3);
        // a window is a pane, not a point: what counts is the spot on it that lies nearest to the mirrored line of sight, and its image is never brighter than the glass itself
        for(int i=0;i<uN;i++){ vec3 l=lP[i].xyz-vP; bool pane=lP[i].w>0.; if(pane){ vec2 t=vec2(-lD[i].y,lD[i].x); float c=dot(t,vec2(-rd.y,rd.x)); l.xy+=t*clamp(-dot(l.xy,vec2(-rd.y,rd.x))/(abs(c)<.02?.02:c),-lP[i].w,lP[i].w); l.z=clamp(m*length(l.xy),l.z-lD[i].w,l.z+lD[i].w); } float mine=1.; if(pane){ mine=off(vP+l); if(uMir>0.) mine=max(0.,1.-(1.-mine)/uMir); } /* a window that stands in the picture is left to the picture altogether: only there it is known who stands before it and how bright its glass really is */ if(mine<.02) continue; if(!pane&&lD[i].w>0.) mine=lampG(-l.xy/max(l.z,.1),vec4(lD[i].xy,lD[i].w,0.)); float d2=dot(l,l); l*=inversesqrt(d2); vec3 h=E+l; vec2 s=h.xy/h.z+lean; float x=dot(s,s)/a, e=1.+x, k=1./(e*e); if(k<.0004) continue; if(lD[i].z>0.) k*=.05+.95*pow(max(-dot(l.xy,lD[i].xy)/max(length(l.xy),.01),0.),lD[i].z); if(pane) win+=lC[i].rgb*((1.-sqrt(x/e))*lC[i].w*mine*min(1.,.7/(al*sqrt(d2)))); /* outside its edge a pane fills only the tail of the lobe. With the peak's own curve every shop of a block lit the whole sidewalk, and a dozen of them together lay on it like milk */ else sum+=lC[i].rgb*(k*lC[i].w*mine/(d2+6.)); }
        float cs=max(E.z,.035), F=.02+.98*pow(1.-cs,5.)/(1.+6.*al); /* rough water hides part of itself from flat looks */ sum=sum*(F/(a*cs)*.6)+win*F*1.1;
        // a screen is not a point but a wall: how much of it lies in the spread of directions this spot can send to the eye
        vec3 S=vec3(0.);
        for(int i=0;i<uM;i++){ vec2 t=b1[i].xy, nn=vec2(t.y,-t.x); float dn=dot(rd,nn); if(dn>-.03) continue; float k=dot(b0[i].xy-vP.xy,nn)/dn; if(k<.5) continue; float w=b0[i].w, hh=b1[i].z, sd=2.2*al*max(m,.3)*k/w+.04*min(1.,k/w), s=dot(vP.xy+rd*k-b0[i].xy,t)/w, q=cdf((s+.5)/sd)-cdf((s-.5)/sd); if(q<.01) continue;
          float z0=b0[i].z-hh*.5-vP.z, sv=2.2*al*k, c=m*k; q*=(cdf((z0+hh-c)/sv)-cdf((z0-c)/sv))*off(vP+vec3(rd*k,c)); if(q<.01) continue; vec2 u=mix(vec2(.5),vec2(clamp(s+.5,.06,.94),1.-clamp((c-z0)/hh,.1,.9)),.6); S+=blur(b2[i],b3[i],b4[i],u)*(q*b1[i].w*smoothstep(-.03,-.2,dn)); }
        sum+=S*F*${own ? 'uShine*6.3' : '22.'}; ${low ? '/* without the mirror image of the picture a red screen would paint the whole road red: the skin of water scatters part of it, and the bright patches stay below white */ sum=mix(vec3(dot(sum,vec3(.30,.59,.11))),sum,.80);' : ''} float cap=road?${own ? (low ? '1.3' : '3.') : '1.6'}:.9, y=max(sum.r,max(sum.g,sum.b)); sum*=film*(1.-.82*pud)*uK*smoothstep(110.,60.,D); y=max(sum.r,max(sum.g,sum.b)); sum*=cap/(cap+y); gl_FragColor=vec4(sum,1.); }` });
  const best = []; let pick = 0;
  const near = (q, l) => { const ex = W.uEyeW.value.x, ey = W.uEyeW.value.y, dx = l.x - ex, dy = l.y - ey, t = Math.max(0, Math.min(1, ((q.x - ex) * dx + (q.y - ey) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(q.x - ex - dx * t, q.y - ey - dy * t); };
  /** Before a piece of street is drawn: only the lights whose way to the eye crosses it. */
  function before() { const c = this.userData; U.uSide.value = c.side; let n = 0, b = 0; for (const s of slots) if (s.l && s.w > 0) { const l = s.l; if (near(c, l) > 92) continue; U.lP.value[n].set(l.x, l.y, l.z, l.wide); U.lC.value[n].set(l.r, l.g, l.b, l.k * l.lm * s.w * 9); U.lD.value[n++].set(l.dx, l.dy, l.sharp, l.wide ? l.high : l.kind); }
    for (const s of pans) if (s.b && s.w > 0 && near(c, s.b) < 92 + s.b.w * 0.6) fillScreen(s.b, s.w, U, b++); U.uN.value = n; U.uM.value = b; m.uniformsNeedUpdate = true; }
  return {
    group, slots, pans, update(ctx, fx, fy, wide, dark) {
      U.uVP.value.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); U.uMir.value = low || view?.off?.ssr ? 0 : 0.6;
      const { streets } = walk, P = ctx.player, wet = W.uWet.value, k = W.uUnder.value > 0.5 ? 0 : Math.max(0, Math.min(1, (wet - 0.15) / 0.5)) * (0.05 + 0.95 * dark) * (1 - 0.97 * W.uSnow.value); U.uK.value = k; const on = k > 0.004;
      if (on && (pick -= ctx.dt) < 0) { pick = 0.2; best.length = 0; for (const L of [lights.still, lights.moving]) for (const l of L) if (l.lm > 0) { const d = l.d ?? 1; let f = 1; if (l.sharp) f = 0.05 + Math.max(0, -((l.x - P.x) * l.dx + (l.y - P.y) * l.dy) / (d || 1)) ** l.sharp; l.w = Math.sqrt(l.k * l.lm * f) / (d * d + 120); best.push(l); } best.sort((p, q) => q.w - p.w); if (best.length > NP * 3) best.length = NP * 3; hold(best, slots, 'l', NP); hold(boards.shine(P.x, P.y, fx, fy), pans, 'b', NB); }
      for (const S of [slots, pans]) for (const s of S) s.w = Math.max(0, Math.min(1, s.w + (s.on && on ? ctx.dt : -ctx.dt) * 3));
      for (const [c, f] of floors) if (!on || streets.chunks.get(`${c.i},${c.j}`) !== c || !c.body) { f.removeFromParent(); floors.delete(c); }
      if (on) for (const c of streets.chunks.values()) { if (!c.body || c.ox == null) continue; let f = floors.get(c); const D = Math.hypot(Math.max(c.ox - P.x, 0, P.x - c.ox - 116), Math.max(c.oy - P.y, 0, P.y - c.oy - 116)); if (!f && D < 105) { f = new THREE.Mesh(c.body.geometry, m); f.position.copy(c.body.position); f.renderOrder = 5; f.userData = { x: c.ox + 58, y: c.oy + 58, side: c.sideMap }; f.onBeforeRender = before; f.updateMatrixWorld(); group.add(f); floors.set(c, f); } if (f) f.visible = D < 105; }
    }, dispose() { m.dispose(); },
  };
}
