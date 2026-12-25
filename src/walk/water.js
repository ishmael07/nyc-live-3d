// The rivers, the harbour and the lakes in the parks: one wide surface at the height of the tide, cut out by the city's shoreline.
// Close by the quays of the ground mesh stand in front of it; farther out a coarse picture of the shore (metres to land, 27 m per point) says where land begins.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { GLSL_SEEN as GLSL_SKY } from './gfx/atmo.js'; // the picture of the finished sky with its clouds

export const TIDE = -1.45;
const VERT = 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }';
const FRAG = /* glsl */ `
uniform sampler2D uShore, tSky; uniform vec4 uShoreB; uniform float uNear;
${GLSL_SKY}
// value and slope of a smooth noise
vec3 wn(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.-2.*f), d=6.*f*(1.-f); float a=hash2(i), b=hash2(i+vec2(1.,0.)), c=hash2(i+vec2(0.,1.)), e=hash2(i+vec2(1.,1.)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y, d*vec2(b-a+(a-b-c+e)*u.y, c-a+(a-b-c+e)*u.x)); }
void main(){
  vec3 to=uEyeW-vWpos; float dist=length(to); vec3 V=to/dist; vec2 t=vec2(vWpos.x-uShoreB.x,uShoreB.y-vWpos.y)/uShoreB.zw; float s=t.x<0.||t.y<0.||t.x>1.||t.y>1.?200.:(texture2D(uShore,t).r-.502)*510.;
#ifdef POND
  s=0.;
#else
  if(s<mix(-40.,0.,smoothstep(uNear*.6,uNear,dist))) discard; // where the ground mesh is loaded, it cuts the edge itself
#endif
  float px=sqrt(length(dFdx(vWpos.xy))*length(dFdy(vWpos.xy))), open=smoothstep(4.,120.,s), T=uTime, wind=(.55+.45*open)*(1.+.5*uRain);
#ifdef POND
  wind*=.42;
#endif
  vec2 w=vWpos.xy, q=mat2(.8,.6,-.6,.8)*w, g=vec2(0.); float lost=0.;
  // four sizes of waves, from the swell to the ripples; what is too small for the picture makes the surface rough instead
  #define WAVE(P,F,A,D,LIM) { float k=1.-smoothstep(LIM*.35,LIM,px); vec3 n1=wn(P*F+T*D); g+=n1.yz*A*k; lost+=A*A*(1.-k); }
  WAVE(q,.031,.10,vec2(.05,.03),26.) WAVE(w,.11,.15,vec2(-.13,.10),8.)
#ifndef FEW
  WAVE(q,.37,.20,vec2(.33,.20),2.4) WAVE(w,1.15,.20,vec2(-.6,.72),.8) if(px<.3){ WAVE(q,3.1,.15,vec2(.9,1.1),.28) } else lost+=.0225;
#else
  WAVE(q,.42,.24,vec2(.33,.20),2.2) lost+=.03;
#endif
  g*=wind; if(uRain>.05&&dist<30.) g+=(wn(w*9.+T*7.).yz)*.12*uRain; float sg2=lost*wind*wind*.42+.0009, rough=clamp(sqrt(sqrt(sg2*2.)),.07,.62); vec3 N=normalize(vec3(-g*.62,1.));
  float nv=max(dot(N,V),.04), sg=sqrt(sg2), F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); // rough water mirrors less at a flat angle (Bruneton 2010)
  vec3 R=reflect(-V,N); R.z=abs(R.z)+sg*.55; R=normalize(R); vec3 up=vec3(0.,0.,1.), far=skyAt(R), m;
#ifndef FEW
  // lights stand in the water as long streaks; at night lamps and windows are far brighter than a screen shows them
  m=vec3(0.); float j0=ignW(gl_FragCoord.xy), lod=mix(sqrt(rough)*.75*uEnvP.w,.6,uDark); for(int i=0;i<4;i++){ vec3 r=normalize(vec3(R.xy+g.yx*.05*uDark,R.z*(.08+(float(i)+j0)*.36)+.004)), c=textureLod(uEnvC,r,lod).rgb; if(uDark>.05) c+=max(c-skyAt(r)*1.4,0.)*7.*uDark; m+=c; } m*=.25;
#else
  m=textureLod(uEnvC,R,sqrt(rough)*uEnvP.w).rgb;
#endif
  m=mix(m,far,smoothstep(.35,.8,R.z)*.6);
  float sun=sunVis(vWpos+vec3(0.,0.,.3),up); vec3 E=volE(vWpos+vec3(0.,0.,1.),up)+lampE(vWpos,up)*.6, deep=mix(vec3(.030,.040,.026),vec3(.016,.030,.030),open); // the green-brown of the tidal rivers
  vec3 H=normalize(V+uSunV); float nh=max(dot(N,H),0.), a=max(rough*rough,.006), a2=a*a, dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), nl=max(dot(N,uSunV),0.), vh=max(dot(V,H),0.), G=.5/mix(2.*nl*nv,nl+nv,a);
  vec3 body=deep*(E+uSunE*max(uSunV.z,0.)*sun)*.3183*(1.4+3.*max(0.,g.x*uSunV.x+g.y*uSunV.y)), spark=uSunE*nl*sun*min(D*G,30.)*(.02+.98*pow(max(1.-vh,0.),5.));
  gl_FragColor=vec4(body*(1.-F)+m*F+spark,0.);
  #ifdef TWO
    gB=vec4(octN(up),rough,0.);
  #endif
}`;

export function createWater({ low, base, sky }) {
  const U = { ...W, uShore: { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) }, uShoreB: { value: new THREE.Vector4(0, 0, 1, 1) }, uNear: { value: 1 }, tSky: sky }; U.uShore.value.needsUpdate = true;
  const defines = {}; if (low) { defines.OUT2_OFF = 1; defines.FEW = 1; }
  const mat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: VERT, fragmentShader: OUT2 + HEAD + FRAG }), mesh = new THREE.Mesh(new THREE.RingGeometry(0.01, 15000, 48, 1), mat), group = new THREE.Group(), still = new THREE.ShaderMaterial({ uniforms: U, defines: { ...defines, POND: 1 }, vertexShader: VERT, fragmentShader: OUT2 + HEAD + FRAG }); mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh); mesh.visible = false; let dead = false;
  // the map of the shores: without it the rivers stay empty, so it is asked for until it is there
  const load = (wait = 4000) => { if (!dead) fetch(`${base}data/map/water.json`).then((r) => { if (!r.ok) throw new Error(`water.json: ${r.status}`); return r.json(); }).then((m) => new THREE.TextureLoader().loadAsync(`${base}data/map/water.png`).then((t) => { if (dead) return t.dispose(); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.format = THREE.RedFormat; U.uShore.value = t; U.uShoreB.value.set(m.x0, m.y1, m.w, m.h); mesh.visible = true; })).catch(() => setTimeout(load, wait, Math.min(60000, wait * 1.6))); }; load();
  return {
    group, mat,
    add(c) { if (!c.pond) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pond.pos, 3)); g.setIndex(new THREE.BufferAttribute(c.pond.idx, 1)); g.computeBoundingSphere(); const m = (c.pool = new THREE.Mesh(g, still)); m.position.set(c.ox, c.oy, 0); m.renderOrder = 6; group.add(m); c.pond = null; },
    drop(c) { if (c.pool) { c.pool.removeFromParent(); c.pool.geometry.dispose(); c.pool = null; } },
    /** reach: how far around the player the ground mesh stands. */
    update(ctx, reach) { mesh.position.set(ctx.player.x, ctx.player.y, TIDE); U.uNear.value = reach; },
    dispose() { dead = true; mesh.geometry.dispose(); mat.dispose(); still.dispose(); U.uShore.value.dispose(); },
  };
}
