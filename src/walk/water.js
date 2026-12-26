// The rivers, the harbour and the lakes in the parks: one wide surface at the height of the tide, cut out by the city's shoreline.
// Close by the quays of the ground mesh stand in front of it; farther out a coarse picture of the shore (metres to land, 27 m per point) says where land begins.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { hills } from '../height.js';
import { createBoats } from './icons/bridges/boats.js';
import { GLSL_SEEN as GLSL_SKY } from './gfx/atmo.js'; // the picture of the finished sky with its clouds

export const TIDE = -1.45;
const VERT = 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; /*hill:level 1.45*/gl_Position=projectionMatrix*viewMatrix*q; }';
const BOATS = 4;
const FRAG = /* glsl */ `
uniform sampler2D uShore, tSky; uniform vec4 uShoreB; uniform float uNear, uIce; uniform vec3 uWind; uniform vec4 uBoat[4], uBoatV[4];
#ifndef FEW
uniform sampler2D tPast, tLin; uniform mat4 uPast; uniform float uPastOn;
#endif
${GLSL_SKY}
// value and slope of a smooth noise
vec3 wn(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.-2.*f), d=6.*f*(1.-f); float a=hash2(i), b=hash2(i+vec2(1.,0.)), c=hash2(i+vec2(0.,1.)), e=hash2(i+vec2(1.,1.)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y, d*vec2(b-a+(a-b-c+e)*u.y, c-a+(a-b-c+e)*u.x)); }
float shoreAt(vec2 p){ vec2 t=vec2(p.x-uShoreB.x,uShoreB.y-p.y)/uShoreB.zw; return t.x<0.||t.y<0.||t.x>1.||t.y>1.?200.:(texture2D(uShore,t).r-.502)*510.; }
#ifndef FEW
// what stands on the shore, seen in the water: the last finished picture, looked up along the mirrored ray. a: how sure
vec4 mirrorPast(vec3 P, vec3 R, float j){
  float l=3.+5.*j, last=0., g=1.62; vec4 q; vec2 c; for(int i=0;i<15;i++){ vec3 w=P+R*l; q=uPast*vec4(w,1.); c=q.xy/q.w*.5+.5; if(q.w<.1||c.x<0.||c.x>1.||c.y>1.||c.y<0.) return vec4(0.); float d=textureLod(tLin,c,0.).r, e=q.w-d;
    if(e>0.&&d<9e4&&e<(l-last)*1.3+d*.04+2.){ float a=last, b=l; for(int k=0;k<4;k++){ float m=(a+b)*.5; q=uPast*vec4(P+R*m,1.); if(q.w>textureLod(tLin,q.xy/q.w*.5+.5,0.).r) b=m; else a=m; } q=uPast*vec4(P+R*b,1.); c=q.xy/q.w*.5+.5; vec2 m=smoothstep(vec2(0.),vec2(.10,.05),min(c,1.-c)); return vec4(min(textureLod(tPast,c,0.).rgb,vec3(60.)),m.x*m.y); }
    last=l; l*=g; } return vec4(0.); }
#endif
/** The wall that holds the land: seen where the land beyond hides the water. h: height over the water, u: metres along it. */
vec3 quay(float h, vec2 p, float px){ float u=dot(p,vec2(.7,.71)), k=hash2(floor(p/61.)), f=1.-smoothstep(.1,.5,px); vec3 c=k<.45?vec3(.20,.19,.17):k<.75?vec3(.27,.255,.23):vec3(.105,.085,.066); c*=.8+.35*wn(vec2(u*.35,h*1.3)).x; if(k>=.75) c*=mix(.7,.45+.55*smoothstep(.08,.2,abs(fract(u/.42)-.5)),f); else c*=1.-.35*f*step(abs(fract(u/6.1)-.5),.012);
  float w=wn(vec2(u*.21,3.)).x*.25; c=mix(vec3(.028,.036,.018),c,smoothstep(.42,.72,h-w)); return mix(c*.55,c,smoothstep(.0,.9,h)); } // green and black as high as the tide comes
void main(){
  vec3 to=uEyeW-vWpos; float dist=length(to); vec3 V=to/dist; float s=shoreAt(vWpos.xy), px=sqrt(length(dFdx(vWpos.xy))*length(dFdy(vWpos.xy)));
#ifdef POND
  s=0.;
#else
  float in0=mix(-40.,0.,smoothstep(uNear*.6,uNear,dist)); if(s<in0){ // where the ground mesh is loaded, it cuts the edge itself
    vec2 fl=normalize(-V.xy); float e=6., sl=(shoreAt(vWpos.xy-fl*e)-s)/e, back=-s/max(sl,.08), h=back*V.z/max(length(V.xy),1e-3); if(sl<.02||h>1.42||in0<-2.) discard;
    vec3 n=vec3(-fl,.15), c=quay(h,vWpos.xy-fl*back,px), E2=volE(vWpos+vec3(-fl*back,1.),vec3(0.,0.,1.))*.62+uSunE*max(dot(normalize(n),uSunV),0.)*.7+lampE(vWpos,vec3(0.,0.,1.))*.4; gl_FragColor=vec4(c*E2*.3183,.6);
    #ifdef TWO
      gB=vec4(octN(normalize(n)),.8,0.);
    #endif
    return; }
#endif
  float open=smoothstep(4.,120.,s), T=uTime, U=uWind.z*(1.+.5*uRain), sh=clamp(s,0.,1e3);
#ifdef POND
  open=0.; U*=.36;
#endif
  vec2 w=vWpos.xy, wd=uWind.xy, q=vec2(dot(w,wd),dot(w,vec2(-wd.y,wd.x))), g=vec2(0.); float lost=0., crest=0.;
  // gusts darken the water in fields, slicks lie smooth between them; the tide draws both out
  float gust=wn(q*vec2(.011,.0052)+vec2(-T*.045,0.)).x, slick=smoothstep(.62,.80,wn(q.yx*vec2(.0031,.017)+vec2(T*.004,7.)).x), calm=mix(1.,.30,slick*(1.-smoothstep(9.,14.,U))), amp=(.42+.58*open)*mix(.62,1.32,gust)*calm;
  // waves from the swell to the ripples, each as fast as waves of its length run; two trains of every size cross at a narrow angle, so that nothing slides as a whole. What is too small for the picture makes the surface rough instead
  #define WAVE(F,A,C,R1,LIM) { float k=1.-smoothstep(LIM*.3,LIM,px); if(k>.003){ mat2 r1=mat2(R1,.35,-.35,R1); vec2 a=r1*q, b=q*r1; vec3 n1=wn(vec2(a.x-C*T,a.y*.42)*F), n2=wn(vec2(b.x-C*T*.93,b.y*.42)*F*1.07+19.); vec2 d=vec2(n1.y,n1.z*.42)*r1+r1*vec2(n2.y,n2.z*.42); g+=d*A*k; crest+=(n1.x+n2.x-1.)*k*A; } lost+=A*A*.52*(1.-k*k); }
  float big=clamp((U-2.)*.11,.12,1.)*open; vec2 g0;
  WAVE(.045,.055*big,5.6,.94,22.) WAVE(.16,.085*(.3+.7*big),3.1,.94,7.) g0=g;
#ifndef FEW
  WAVE(.52,.105,1.75,.94,2.2) WAVE(1.6,.10,1.0,.90,.75) if(px<.26) WAVE(5.1,.095,.62,.88,.24) else lost+=.0047; if(px<.07) WAVE(15.,.07,.5,.80,.066) else lost+=.0025;
#else
  WAVE(.62,.125,1.7,.94,2.0) lost+=.008;
#endif
  vec2 pb=floor(gl_FragCoord.xy*.5), pq=floor(gl_FragCoord.xy)-pb*2.; float pk=pq.x+2.*pq.y, j0=fract(hash2(pb)+pk*.25+uCsmZ.w*.6180), j1=fract(hash2(pb.yx+57.)+pk*.25+(pk<.5?0.:pk>2.5?.5:.25)+uCsmZ.w*.7549), /* loose groups of four dots (an even pattern would show as a weave on the water); the four share the facets between them, so that they even out to a smooth streak and not to grain */  str=clamp(.38+U*.105,.3,1.5)*amp; g=vec2(g.x*wd.x-g.y*wd.y,g.x*wd.y+g.y*wd.x)*str; float foam=0.;
#ifndef POND
  // the wake of a boat: two arms of steep short waves at 19.5 degrees, waves across between them, white water behind the stern. uBoat: x, y, length, how fast; uBoatV: its heading, half its width
  for(int i=0;i<BOATS;i++){ vec4 b=uBoat[i], v=uBoatV[i]; if(b.w<.4) continue; vec2 r=w-b.xy; float a=-dot(r,v.xy)+b.z*.5, o=dot(r,vec2(-v.y,v.x)); if(a<-2.||a>1100.||abs(o)>a*.42+v.z*2.+4.) continue; float fade=exp(-a/(90.+b.w*42.)), lam=b.w*b.w*.64, L=max(lam*.34,1.6), arm=a*.354+v.z*.7, da=(abs(o)-arm)/(1.6+a*.045), ph=6.2832*(a*.62+abs(o)*.88)/L, near=1.-smoothstep(L*.12,L*.42,px); vec2 out1=normalize(vec2(-v.y,v.x)*sign(o)-v.xy*.7);
    float A=exp(-da*da)*fade*min(b.w*.030,.22), B=smoothstep(arm,arm*.4,abs(o))*fade*min(b.w*.012,.07); g+=out1*cos(ph)*A*near-v.xy*cos(6.2832*a/max(lam,3.)-o*o*.02/max(L,1.))*B*(1.-smoothstep(lam*.1,lam*.4,px)); lost+=(A*A+B*B)*.5*(1.-near);
    float st=smoothstep(v.z*1.15+a*.035,v.z*.35+a*.012,abs(o))*exp(-max(a-b.z,0.)/(16.+b.w*13.))*step(b.z*.86,a), bow=exp(-da*da*2.6)*exp(-a/(b.z*1.7+4.))*step(0.,a), fn=wn(w*.8+vec2(T*.2)).x*.55+wn(w*2.7).x*.45; foam=max(foam,(smoothstep(.25,.75,fn+st*.75-.42)*st+bow*smoothstep(.35,.7,fn+.15))*min(1.,b.w*.22)); lost*=1.-.55*st; }
  // wash at the foot of the walls, crests that break when it blows, lines of froth
  { float n1=wn(w*.23+vec2(T*.06,-T*.05)).x, n2=wn(w*1.7-vec2(T*.13,0.)).x, lap=.5+.5*sin(T*.9+n1*9.), e=in0>-2.?1.-smoothstep(.2,1.3+1.6*lap*n1,sh):0.;
#ifndef FEW
    if(uPastOn>.5&&dist<140.){ float a0=j0*1.5708; for(int i=0;i<4;i++){ float a=a0+float(i)*1.5708; vec4 q=uPast*vec4(vWpos+vec3(vec2(cos(a),sin(a))*(.25+1.1*lap*n1+.5*j1),.32),1.); vec2 c=q.xy/q.w*.5+.5; if(q.w>.1&&min(c.x,c.y)>0.&&max(c.x,c.y)<1.){ float d=textureLod(tLin,c,0.).r; e+=.4*step(d,q.w-.04)*step(q.w-1.6-q.w*.02,d); } } e=min(e,1.)*(1.-smoothstep(90.,140.,dist)*step(in0,-2.)); }
#endif
    foam=max(foam,e*smoothstep(.45,.8,n1*.4+n2*.6+.12)*.55); foam=max(foam,smoothstep(.028,.05,crest*amp*step(6.5,U))*smoothstep(.55,.85,n2)*min(1.,(U-6.5)*.22)); foam=max(foam,(1.-smoothstep(.02,.09,abs(wn(q.yx*vec2(.012,.05)+3.).x-.5)))*smoothstep(.62,.9,n2)*smoothstep(1.2,.1,px)*.24*open*mix(.5,smoothstep(.42,.68,wn(w*8.3).x*.6+wn(w*21.).x*.4),smoothstep(.2,.05,px))); }
#endif
  if(uRain>.05){ if(px<.045){ for(int i=0;i<2;i++){ vec2 p=w*(3.2+float(i)*1.9)+float(i)*7.7, c=floor(p); vec2 h=vec2(hash2(c),hash2(c+31.)); float t=fract(T*1.35+h.x*17.), r; vec2 d=fract(p)-.25-.5*h.yx; r=length(d); float a=step(fract(h.x*91.7+floor(T*1.35+h.x*17.)*.37),uRain*.8); g+=d/max(r,1e-3)*sin((r-t*.42)*70.)*exp(-abs(r-t*.42)*26.)*(1.-t)*.62*a; } } lost+=.010*uRain; }
  float white=0.;
#ifdef POND
  white=uIce; if(uIce>0.){ float rim=wn(w*.17).x*.7+wn(w*.9).x*.3; white=smoothstep(.25,.5,uIce*1.25-rim*.5); g*=1.-white*.97; lost*=1.-white*.9; } // a thin skin of ice
#endif
  float sg2=lost*str*str+.0006, gx=length(g); vec3 N=normalize(vec3(-g,1.));
  float nv=max(dot(N,V),.03), sg=sqrt(sg2), F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); // rough water mirrors less at a flat angle (Bruneton 2010)
  float rough=clamp(sqrt(sqrt(sg2*2.)),.05,.62); vec3 up=vec3(0.,0.,1.), R=reflect(-V,N); R.z=abs(R.z)+sg*.35; R=normalize(R); vec3 far=skyAt(R), m;
#ifndef FEW
  // every frame other facets of the rough water, blended by the past frames: that draws lights and towers out into long streaks. At night lamps and windows are far brighter than a screen shows them
  m=vec3(0.); float sure=0.; for(int i=0;i<RAYS;i++){ float a=6.2832*fract(j0+float(i)*.618), r=sqrt(-2.*log(max(1.-fract(j1+float(i)*.755),.02)))*sg; vec3 n=normalize(vec3(-g+vec2(cos(a),sin(a))*r,1.)), r3=reflect(-V,n); if(r3.z<.004) r3.z=.004+abs(r3.z)*.5; r3=normalize(r3); vec4 h=vec4(0.); if(uPastOn>.5&&r3.z<.75) h=mirrorPast(vWpos+vec3(0.,0.,.05),r3,fract(j0*7.+float(i)*.5)); vec3 c=textureLod(uEnvC,r3,mix(1.2,.6,uDark)).rgb, sk=skyAt(r3); c=mix(c,sk,smoothstep(.30,.75,r3.z)); c=mix(c,sk,smoothstep(.03,.14,r3.z)*smoothstep(260.,900.,dist)); c=min(c,mix(vec3(90.),sk*2.5+.10,uDark*smoothstep(30.,140.,dist))); /* the lamps round the walker do not shine in water far off */ c=mix(c,h.rgb,h.a); c+=max(c-sk*1.4-.02,0.)*.35*uDark; m+=c*min(1.,mix(90.,mix(3.2,1.3,smoothstep(80.,600.,dist)),uDark)/max(max(c.r,max(c.g,c.b)),1e-3)); /* held back as a whole: every lamp keeps its colour */ }
  m/=float(RAYS);
#else
  m=min(textureLod(uEnvC,R,sqrt(rough)*uEnvP.w).rgb,mix(vec3(90.),far*2.5+.10,uDark*smoothstep(30.,140.,dist))); m=mix(m,far,smoothstep(.35,.8,R.z)*.6); m+=max(m-far*1.4,0.)*.6*uDark;
#endif
  float sun=sunVis(vWpos+vec3(0.,0.,.3),up); vec3 E=volE(vWpos+vec3(0.,0.,1.),up)+lampE(vWpos,up)*.6, deep=mix(vec3(.052,.056,.030),vec3(.020,.036,.032),smoothstep(0.,70.,sh)); // the green-brown of the tidal rivers, muddy close to the land
#ifdef POND
  deep=vec3(.030,.036,.018);
#endif
  deep*=.86+.28*wn(w*.013+T*.006).x; float a=max(rough*rough,.004), a2=a*a, nl=max(dot(N,uSunV),0.); vec3 H=normalize(V+uSunV); float nh=max(dot(N,H),0.), dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), vh=max(dot(V,H),0.), G=.5/mix(2.*nl*nv,nl+nv,a);
#ifndef FEW
  { float c=px*.7, tw=wn(vec2(q.x*1.9-T*2.2,q.y*.8)/max(1.,c*3.)).x*wn(vec2(q.x*2.3-T*1.3,q.y*1.1)/max(1.,c*3.)+5.).x; D*=mix(1.,smoothstep(.16,.52,tw)*3.4,(1.-smoothstep(2.,14.,px))*.8); } // the sun on the water comes from single facets that flash
#endif
  float thin=pow(clamp(1.-nv,0.,1.),2.)*max(0.,dot(normalize(vec3(uSunV.xy,.25)),-V))*smoothstep(.02,.16,gx); vec3 body=deep*(E+uSunE*max(uSunV.z,0.)*sun)*.3183*(1.25+2.2*max(0.,dot(g,uSunV.xy)))+vec3(.010,.030,.018)*uSunE*thin*sun*.6, spark=uSunE*nl*sun*min(D*G,40.)*(.02+.98*pow(max(1.-vh,0.),5.));
  vec3 col=body*(1.-F)+m*F+spark, dry=(E+uSunE*max(uSunV.z,0.)*sun)*.3183; float al=.4;
#ifdef POND
  if(white>0.) col=mix(col,mix(col,vec3(.42,.46,.48)*dry,.42+.3*wn(w*1.3).x+.5*uSnow),white);
#endif
  foam=min(foam,1.); col=mix(col,vec3(.62,.64,.62)*dry,foam*.8); gl_FragColor=vec4(col,0.);
  #ifdef TWO
    gB=vec4(octN(up),max(rough,.45),0.);
  #endif
}`;

export function createWater({ low, ultra = false, base, sky, view = null }) {
  const U = { ...W, uShore: { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) }, uShoreB: { value: new THREE.Vector4(0, 0, 1, 1) }, uNear: { value: 1 }, tSky: sky, uIce: { value: 0 }, uWind: { value: new THREE.Vector3(0.83, -0.56, 4.6) }, uBoat: { value: Array.from({ length: BOATS }, () => new THREE.Vector4()) }, uBoatV: { value: Array.from({ length: BOATS }, () => new THREE.Vector4()) }, tPast: { value: null }, tLin: { value: null }, uPast: { value: new THREE.Matrix4() }, uPastOn: { value: 0 } }, was = new THREE.Matrix4(), blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; U.tPast.value = U.tLin.value = blank; let calm = 4.6; U.uShore.value.needsUpdate = true;
  const defines = { BOATS, RAYS: ultra ? 4 : 2 }; if (low) { defines.OUT2_OFF = 1; defines.FEW = 1; }
  const text = hills.on ? FRAG.replace('h>1.42', 'h>9.') : FRAG, /* banks are higher on the hills; the land that stands behind them hides what is too much */ mat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: VERT, fragmentShader: OUT2 + HEAD + text }), mesh = new THREE.Mesh(new THREE.RingGeometry(0.01, 15000, 48, 1), mat), group = new THREE.Group(), still = new THREE.ShaderMaterial({ uniforms: U, defines: { ...defines, POND: 1 }, vertexShader: VERT.replace('level 1.45', 'drape q.xy'), fragmentShader: OUT2 + HEAD + FRAG }); mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh); mesh.visible = false; let dead = false, fleet = null;
  // the map of the shores: without it the rivers stay empty, so it is asked for until it is there
  const load = (wait = 4000) => { if (!dead) fetch(`${base}data/map/water.json`).then((r) => { if (!r.ok) throw new Error(`water.json: ${r.status}`); return r.json(); }).then((m) => new THREE.TextureLoader().loadAsync(`${base}data/map/water.png`).then((t) => { if (dead) return t.dispose(); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.format = THREE.RedFormat; U.uShore.value = t; U.uShoreB.value.set(m.x0, m.y1, m.w, m.h); mesh.visible = true; })).catch(() => setTimeout(load, wait, Math.min(60000, wait * 1.6))); }; load();
  const api = {
    group, mat, get fleet() { return fleet; },
    add(c) { if (!c.pond) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pond.pos, 3)); g.setIndex(new THREE.BufferAttribute(c.pond.idx, 1)); g.computeBoundingSphere(); const m = (c.pool = new THREE.Mesh(g, still)); m.position.set(c.ox, c.oy, 0); m.renderOrder = 6; group.add(m); c.pond = null; },
    drop(c) { if (c.pool) { c.pool.removeFromParent(); c.pool.geometry.dispose(); c.pool = null; } },
    /** reach: how far around the player the ground mesh stands. */
    update(ctx, reach) {
      mesh.position.set(ctx.player.x, ctx.player.y, TIDE); U.uNear.value = reach; const w = view?.weather, want = 4.6 + 4 * (w?.rain || 0) + 3 * (w?.cloud || 0) * (1 - (w?.fog || 0)) - 2.6 * (w?.fog || 0); calm += (want - calm) * 0.01; U.uWind.value.z = calm; U.uIce.value = w && w.white > 0.3 ? Math.min(1, (w.white - 0.3) * 1.6) : 0;
      fleet?.update(ctx.player.x, ctx.player.y); if (low || !view) return; const P = view.parts, at = P.RT?.lin, h = P.hist?.[0]; U.uPast.value.copy(was); U.uPastOn.value = at && h && !view.off.past && was.elements[15] !== 1 ? 1 : 0; U.tLin.value = at?.texture || blank; U.tPast.value = h?.texture || blank; was.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); // the picture of the last frame and the eye it was taken with
    },
    /** Boats that draw a wake: [x, y, heading, length, half its width, speed] each, the nearest first. */
    boats(L) { for (let i = 0; i < BOATS; i++) { const b = L[i]; if (!b) { U.uBoat.value[i].w = 0; continue; } U.uBoat.value[i].set(b[0], b[1], b[3], b[5]); U.uBoatV.value[i].set(Math.cos(b[2]), Math.sin(b[2]), b[4], 0); } },
    dispose() { dead = true; fleet?.dispose(); mesh.geometry.dispose(); mat.dispose(); still.dispose(); U.uShore.value.dispose(); blank.dispose(); },
  };
  fleet = createBoats({ low, water: api, tide: TIDE }); group.add(fleet.group); return api;
}
