// What everything in the walk mode shares: sun with real shadows, the light between the houses, mirror light, street lamps, wet and snowy weather.
import * as THREE from 'three';
import { RM, RM_HEAD, RM_TAIL } from './play/rooms/light.js';
import { DAY } from './gfx/daylight.js';
import { TUBE } from './gfx/tube.js';
import { LAMPS, LAMP_TAN, LAMP_NEAR, LAMP_FAR } from './gfx/lamplight.js';
import { GLSL_CLOUD_SUN } from './gfx/clouds.js';
export { LAMP_TAN, LAMP_NEAR, LAMP_FAR };
import { NIGHT } from './gfx/lamplight.js'; // the picture of the lights with their direction, shop fronts, people and cars close by

const v4 = (...a) => ({ value: new THREE.Vector4(...a) }), v3 = (...a) => ({ value: new THREE.Vector3(...a) }), tex = () => ({ value: null });
export const W = { // one set of uniforms for all materials
  // the shadow atlas: turn into the light's frame | per map: centre x, y, half size, metres per texel | depth scale, offset, number of maps, frame noise
  uCsm: tex(), uBlk: tex(), uCov: v4(0, 0, 40, 0), uCsmR: { value: new THREE.Matrix4() }, uCsmS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 1)) }, uCsmZ: v4(1, 0, 0, 0), uCsmO: v4(0.5, 0.5, 0.5, 0.5), // O: depth offset of each map (Z has the one of the last)
  // uBlk: the same maps in blocks of 8 x 8 points: how high the things are that throw shadows there (gfx/blocks.js)
  // uFld: what stands and hangs around takes light away (gfx/field.js): near, far, overhead: middle x, y, 1 / half size, on | the same three: where they lie in the picture uBlk
  uFld: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4()) },
  // uCov: the same picture also holds a small map seen straight from above (centre x, y, half size, on): what is under a shed, an awning or a tree gets less sky
  // light between the houses: 3D texture, its corner, 1/size and strength | the sky without houses, per colour a0 and the slope toward x, y, z
  uVol: tex(), uVolB: v4(0, 0, 1 / 256, 0), uVolC: v4(0, 0, 1 / 64, 0), uGl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uGlB: v4(), // Gl: sun thrown back by windows (volume.js: mirrors)
  uOpen: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uEnvC: tex(), uEnvP: v4(0, 0, 3, 6), uEnvS: v4(1, 0, 0, 0), uEnvH: { value: new THREE.Vector2() }, /* the street that the panorama stands in: gfx/daylight.js */ uSunE: v3(), uSunV: v3(0, 0, 1), // what windows mirror, where it was taken and its mip levels; sunlight, its direction
  uLamp: tex(), uLampB: v4(0, 0, 0.005, 0), // light of street lamps and shop windows seen from above: corner, 1/size, strength
  // the few lights that throw shadows (lamps.js picks them, gfx/atlas.js draws their maps): place, reach | colour, faded in | direction of its road (z = 1) or of the wall, half width of the wall | how many, size of a map in the atlas
  uLs: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 9, 20)) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uLd: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 0)) }, uLn: { value: 0 }, uLt: { value: 0.25 },
  uBeac: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uBeacC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uSpot: v4(0, 0, 0, 0), uSpotD: v4(0, 0, -1, 1), // blinking lamps of up to three police cars and the searchlight of a helicopter: place and strength, colour | direction and edge (play/law/lights.js)
  uCab: { value: new THREE.Matrix4() }, uCabB: v4(), uCabX: { value: 1e4 }, // the bus one rides in: into its own metres; half width, half length, ceiling, strength of its lamps; where they end
  uCabW: v4(), // the bus or train one rides in by day, for its windows (daylight.js: aboard)
  uHaze: v4(0.6, 0.7, 0.8, 0), uHazeK: v4(60, 1 / 5200, 0, 0), // colour, start, 1/scale, -, -
  // uSheen: a rainy sky is many times brighter than the street; its mirror image on wet ground is held back so that the ground stays darker than when dry
  uEyeW: v3(), uTown: v3(0.045, 0.039, 0.032), uWet: { value: 0 }, uSheen: { value: 1 }, uVeil: { value: 0 }, uSnow: { value: 0 }, uRain: { value: 0 }, uUnder: { value: 0 }, uTime: { value: 0 }, uSunW: v3(0, 0, 1), uDark: { value: 0 }, uHi: { value: new THREE.Vector2() }, uWallE: v3(), // uHi: the city looked at from above as the map (above.js), 0 on foot .. 1 | how strong lit rooms must be there to look as they do on the map. uWallE: the light on a wall that stands free, in the sky and in the light the ground throws back
};
W.uUnderG = W.uUnder; Object.assign(W, RM); // RM: the room one is in
Object.assign(W, NIGHT, TUBE);
W.uFlash = v4(0, 0, 1, 0); W.uCloudS = v4(0, 0, 1, 0); // shadows of the clouds: gfx/clouds.js
// The picture is drawn at two thirds of the size and put together from many frames: textures may be as fine as the finished picture and a little finer. FINE is set on high (view.js); who asks for a level of his own keeps it
const FINE = `#ifdef FINE
vec4 fine2(highp sampler2D s, vec2 u){ return texture(s,u,log2(FINE)); }
vec4 fine2(highp sampler2D s, vec2 u, float b){ return texture(s,u,b); }
vec4 fineG(highp sampler2D s, vec2 u, vec2 x, vec2 y){ return textureGrad(s,u,x*FINE,y*FINE); }
vec4 fineG(highp sampler2DArray s, vec3 u, vec2 x, vec2 y){ return textureGrad(s,u,x*FINE,y*FINE); }
#undef texture2D
#define texture2D fine2
#define textureGrad fineG
#endif
`;
/** What every opaque material writes besides its colour. gB: normal, roughness, reflectivity. gC: a < .5: the colour of its paint as sqrt (black: nobody said), for the light that comes back from what stands around (gfx/rays.js); a: how much of the panorama things close by have taken from it already;
 *  a = 1: what it shows of the panorama already, as sqrt(c / (1 + c)), so that a real mirror image can take its place. Goes in front of HEAD. */
export const OUT2 = FINE + '#ifndef OUT2_OFF\n#define TWO\nlayout(location=1) out highp vec4 gB;\nlayout(location=2) out highp vec4 gC;\n#define main() main1(); void/**/main(){ gC=vec4(0.); main1(); } void main1()\n#endif\n'; // whoever says nothing about the third output has said "nothing": a program that leaves it out draws nothing at all in some browsers
export const HEAD = /* glsl */ `
#ifdef PLY /* the houses give main a name of their own (city/material.js) and end in the function lit, which fills all three outputs */
#undef main
#endif
#define LSP ${LAMP_TAN.toFixed(3)}
const vec2 LFN=vec2(${((LAMP_FAR + LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR)).toFixed(6)},${((2 * LAMP_FAR * LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR)).toFixed(6)});
uniform highp sampler2DShadow uCsm; uniform highp sampler2D uBlk; uniform vec4 uFld[6]; uniform mat4 uCsmR; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uCov, uFlash, uVolB, uVolC, uGl[4], uGlB, uOpen[3], uEnvP, uLampB, uHaze, uHazeK; uniform highp sampler3D uVol; uniform samplerCube uEnvC; uniform sampler2D uLamp;
uniform vec4 uLs[4], uLc[4], uLd[4]; uniform mat4 uCab; uniform vec4 uCabB, uCabW; uniform float uCabX;
uniform vec3 uSunE, uSunV, uEyeW, uSunW, uTown; uniform float uLn, uLt, uWet, uSheen, uVeil, uSnow, uRain, uUnder, uTime, uDark; uniform vec2 uHi; uniform vec3 uWallE;
varying vec3 vWpos;
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
float ignW(vec2 p){ return fract(52.9829189*fract(dot(p+uCsmZ.w*5.588238,vec2(.06711056,.00583715)))); }
${RM_HEAD}
#undef sunVis
#define sunVis sunVisC
#define citySun citySunC
${DAY}
#undef sunVis
#undef citySun
#define sunVis sunVis0
vec2 envAB(float NV, float r){ vec4 a=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float k=min(a.x*a.x,exp2(-9.28*NV))*a.x+a.y; return vec2(-1.04,1.04)*k+a.zw; }
vec2 octN(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return n.xy*.5+.5; }
${LAMPS}
${GLSL_CLOUD_SUN}
float sunVis(vec3 w, vec3 n){ float s=sunVisC(w,n); return s>0.?s*cloudSun(w):0.; } // whatever asks for the sun gets the shadows of the clouds with it
float citySun(vec3 w){ float s=citySunC(w); return s>0.?s*cloudSun(w):0.; }
${RM_TAIL}
float hazeAt(float d){ float t=max(0.,(d-uHazeK.x)*uHazeK.y); return 1.-exp(-t*sqrt(t)-t*.35); }
// Light that comes through cloth, paper or a leaf onto the side one sees: the sun from behind and the sky beyond it. t = share that comes through, with its colour. Ask before lit(), which must be the last to call volE.
vec3 through(vec3 w, vec3 n, vec3 t){ float b=max(-dot(n,uSunV),0.); return t*.31831*((b>0.?uSunE*b*sunVis(w+uSunV*.08,-n):vec3(0.))+volE(w-n*.9,-n)*(uUnder>.5?0.:1.)); }
// all light on one opaque point, written to the outputs. n in world space, glow = added light
// what volE has already kept away from a place at the foot of a thing, the occlusion worked out from the picture must not take a second time
float seen(){ return 1.-.85*smoothstep(0.,.45,gOc); }
// Sun: a round half degree of it is mirrored (so glass and chrome flash, however smooth they are), blurred by the grain and by how much the surface turns within one pixel (Kaplanyan and others 2016: no crawling sparks).
// Rough ground, brick and stone throw more light back to where it came from than a chalk ball does (Oren and Nayar 1994, in the short form of Y. Fujii). What a surface mirrors it does not scatter; light that a rough metal throws from grain to grain is not lost.
vec3 freeE(vec3 E, vec3 n){ return uHi.x>0.&&uUnder<.5?mix(E,max(E,uWallE),uHi.x*smoothstep(-.6,-.2,n.z)):E; } // houses looked at from above, as on the map: walls in the shade are to be seen, snow on their roofs is white, and half as much of it for the street
void lit(vec3 alb, vec3 n, float rough, float metal, float ao, float glow){
  vec3 V=normalize(uEyeW-vWpos), H=normalize(V+uSunV), dx=dFdx(n), dy=dFdy(n); float ns=dot(n,uSunV), nl=max(ns,0.), nv=max(dot(n,V),1e-3), nh=max(dot(n,H),0.), vh=max(dot(V,H),0.), rs=max(rough,uVeil), a2=min(rs*rs*rs*rs+min(.5*(dot(dx,dx)+dot(dy,dy)),.18)+6e-6,1.), a=sqrt(a2), dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), G=.5/mix(2.*nl*nv,nl+nv,a);
  vec2 ab=envAB(nv,rough); vec3 f0=mix(vec3(.04),alb,metal), dif=alb*(1.-metal)*(1.-.04*ab.x-ab.y), F=f0+(1.-f0)*pow(max(1.-vh,0.),5.), sun=nl>0.?uSunE*nl*sunVis(vWpos,n):vec3(0.), more=1.+f0*(1./max(ab.x+ab.y,.3)-1.); float sg=.3*rough, st=dot(V,uSunV)-ns*nv, on=(1.+sg*st/(st>0.?max(nl,nv):1.))/(1.+.288*sg);
  vec3 E=volE(vWpos,n); E=freeE(E,n); E+=(lampE(vWpos,n)-gLd)*(1.-.75*gOc); vec3 ind=(dif*E*.31831+envL(vWpos,reflect(-V,n),rough)*(f0*ab.x+ab.y)*more)*ao, dir=sun*(dif*.31831*on+F*more*min(D*G,2e3))+dif*gLd*.31831*mix(1.,ao,.5), c=ind+dir+alb*glow;
  #ifdef HAZE
    c=mix(c,uHaze.rgb,hazeAt(distance(vWpos,uEyeW)));
  #endif
  vec3 lu=vec3(.3,.6,.1); gl_FragColor=vec4(c,clamp(dot(ind,lu)/max(dot(ind+dir,lu),1e-4),0.,1.)*seen());
  #ifdef TWO
    gB=vec4(octN(n),rough,mix(.04,1.,metal)*ab.x+ab.y+(ignW(gl_FragCoord.xy+5.)-.5)*.0039); /* eight bits show as rings where a mirror image takes the place of a bright sky: grain hides them */ if(gC.a<.5) gC=vec4(sqrt(clamp(dif,0.,1.)),.48*gCov);
  #endif
}
//lit
`;
/** For a program that calls lit() in many places. Whatever is called is written out in full at every place, here with all lamps, shadows and the sky (a program with twelve of them holds 95,000 operations: minutes for the compiler). With once() lit() only notes
 *  what it is asked for, and the light is worked out one time, when main() is through. What main() adds to gl_FragColor after lit() is kept; it must not read what lit() wrote. f: the whole program, HEAD in it. */
export const once = (f) => f.replace('//lit\n', () => 'vec3 nA,nN; vec4 nP; bool nO;\nvoid note(vec3 alb, vec3 n, float rough, float metal, float ao, float glow){ nA=alb; nN=n; nP=vec4(rough,metal,ao,glow); nO=true; gl_FragColor=vec4(0.); }\n#define lit note\n#undef main\n#define main surface\n')
  + '\n#undef lit\n#undef main\nvoid main(){\n#ifdef TWO\n gC=vec4(0.);\n#endif\n nO=false; surface(); if(nO){ vec3 more=gl_FragColor.rgb; lit(nA,nN,nP.x,nP.y,nP.z,nP.w); gl_FragColor.rgb+=more; } }';
/** Lets a program that was not written for the walk mode fill the second output as well: WebGL drops a draw that leaves one out. `ind` = share of its light that corners may darken. */
export function second(f, ind = 0.5) {
  if (/out\s+highp\s+vec4\s+gB\b/.test(f)) return f; const at = f.lastIndexOf('}');
  return (OUT2 + f.slice(0, at).replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (m) => `${m}\n#ifdef TWO\n gB=vec4(.5,.5,1.,0.);\n#endif\n`) + `\n#ifdef TWO\n gl_FragColor.a=${ind.toFixed(2)};\n#endif\n}` + f.slice(at + 1));
}
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition )', 'normalize( ( viewMatrix * vec4( uEyeW - vWpos, 0. ) ).xyz )') // the map's camera has its place baked in: only world positions tell where the eye is
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color=uSunE*sunVis(vWpos,inverseTransformDirection(geometryNormal,viewMatrix));\n#ifdef USE_NORMALMAP\n directLight.color*=smoothstep(-.06,0.,dot(nonPerturbedNormal,directLight.direction));\n#endif\n#ifdef STANDARD\n gRk.x=material.roughness; material.roughness=max(gRk.x,uVeil);\n#ifdef USE_CLEARCOAT\n gRk.y=material.clearcoatRoughness; material.clearcoatRoughness=max(gRk.y,uVeil);\n#endif\n#endif\n#endif')
  .replace(/(NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?RE_Direct\( [^;]*;)/, '$1\n#if UNROLLED_LOOP_INDEX == 0 && defined( STANDARD )\n material.roughness=gRk.x;\n#ifdef USE_CLEARCOAT\n material.clearcoatRoughness=gRk.y;\n#endif\n#endif'); // behind clouds there is no small bright disc to be mirrored
if (!LIGHTS.includes('uSunE*sunVis') || !LIGHTS.includes('material.roughness=gRk.x') || !LIGHTS.includes('uEyeW')) console.error('walk mode: three.js changed its light code, shade() needs a look');
const mats = new WeakSet();
export const shaded = (m) => mats.has(m);
/** `wet`: how much rain darkens and polishes it (0 for things under a roof), `up`: takes snow on top, `thru`: share of the light that comes through it from behind (cloth 0.2, paper 0.3, a leaf 0.4), or that share for red, green and blue. */
export function shade(m, { wet = 0.6, up = false, thru = 0 } = {}) {
  if (mats.has(m)) return m; mats.add(m); const thin = !!m.alphaToCoverage; m.alphaToCoverage = false; const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), had = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
  m.onBeforeCompile = (s, r) => {
    if (had) prev.call(m, s, r); Object.assign(s.uniforms, W); if (s.fragmentShader.includes('uCsmR')) return; // a copy of a material that has it all
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpos;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_BATCHING\n wq=batchingMatrix*wq;\n#endif\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWpos=(modelMatrix*wq).xyz; }');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_begin>', LIGHTS);
    // three.js has put the plain light of the sky into irradiance and radiance already: ours takes its place, or all things get a milky shine
    if (thru) f = f.replace('#include <lights_fragment_maps>', `reflectedLight.directDiffuse+=through(vWpos,inverseTransformDirection(geometryNormal,viewMatrix),material.diffuseContribution*vec3(${[].concat(thru, thru, thru).slice(0, 3).map((v) => v.toFixed(3))}));\n#include <lights_fragment_maps>`);
    f = f.replace('#include <lights_fragment_maps>', `{ vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix), wv=normalize(uEyeW-vWpos);
        #if defined(RE_IndirectDiffuse)
          irradiance=volE(vWpos,wn); irradiance=mix(irradiance,freeE(irradiance,wn),.5); vec3 ve=irradiance; irradiance=irradiance+lampE(vWpos,wn); irradiance-=.75*gOc*max(irradiance-ve-gLd,0.); // in this order: lampE asks what volE found overhead
        #endif
        #if defined(RE_IndirectSpecular)
          radiance=(envL(vWpos,reflect(-wv,wn),material.roughness)*mix(1.,uSheen,smoothstep(.75,.95,wn.z))+lampR(vWpos,reflect(-wv,wn),material.roughness))${thin ? '*.2' : ''};
          #ifdef USE_CLEARCOAT
            { vec3 cn=inverseTransformDirection(geometryClearcoatNormal,viewMatrix), q=envL(vWpos,reflect(-wv,cn),mix(material.clearcoatRoughness,.34,.7*max(dot(wv,cn),0.))); // seen from the front lacquer mirrors softly, and never the burning sky of another street
              float most=1.3*max(gVk>0.?dot(vec3(gV[0].x+gV[0].w,gV[1].x+gV[1].w,gV[2].x+gV[2].w),vec3(.3,.6,.1)):0.,dot(irradiance,vec3(.3,.6,.1)))+.2*uSunE.y*uSunV.z+.02, lq=dot(q,vec3(.3,.6,.1)); clearcoatRadiance=q/(1.+max(lq-most*.5,0.)/most); }
            clearcoatRadiance+=lampR(vWpos,reflect(-wv,inverseTransformDirection(geometryClearcoatNormal,viewMatrix)),material.clearcoatRoughness); // street lamps and shop windows run over the lacquer
          #endif
        #endif
      }`);
    if (thin) f = f.replace('#include <roughnessmap_fragment>', 'if(diffuseColor.a<ignW(gl_FragCoord.xy)*.96+.02) discard;\n#include <roughnessmap_fragment>'); // leaves and twigs thinner than a pixel: some frames show them, some do not
    if (wet) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,roughnessFactor*.45,uWet*${wet.toFixed(2)}); diffuseColor.rgb*=1.-.35*uWet*${wet.toFixed(2)};`);
    if (up) f = f.replace('#include <lights_physical_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float sn=${typeof up === 'string' ? up : 'uSnow'}*smoothstep(.45,.8,wn.z+vno(vWpos.xy*7.)*.2-.1); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sn); roughnessFactor=mix(roughnessFactor,.85,sn); }\n#include <lights_physical_fragment>`);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(4e3)); // the sun in a polished bonnet is brighter than the picture can hold: it must not turn into "no number"
      #ifdef OPAQUE
      { vec3 iq=reflectedLight.indirectDiffuse-min(gLd*material.diffuseContribution*.31831,reflectedLight.indirectDiffuse)+reflectedLight.indirectSpecular, lu=vec3(.3,.6,.1); gl_FragColor.a=clamp(dot(iq,lu)/max(dot(outgoingLight,lu),1e-4),0.,1.)*seen()${thin ? '+2.' : ''}; // + 2 marks leaves and twigs for the pass that lays the frames over each other
        #ifdef TWO
          vec2 ab=envAB(max(dot(normal,geometryViewDir),1e-3),material.roughness); gB=vec4(octN(inverseTransformDirection(normal,viewMatrix)),material.roughness,mix(.04,1.,metalnessFactor)*ab.x+ab.y+(ignW(gl_FragCoord.xy+5.)-.5)*.0039); gC=vec4(sqrt(clamp(material.diffuseContribution,0.,1.)),.48*gCov);
          #ifdef USE_CLEARCOAT
            if(material.clearcoat>.3){ vec2 cb=envAB(max(dot(geometryClearcoatNormal,geometryViewDir),1e-3),material.clearcoatRoughness); gB=vec4(octN(inverseTransformDirection(geometryClearcoatNormal,viewMatrix)),material.clearcoatRoughness,material.clearcoat*(.04*cb.x+cb.y)+(ignW(gl_FragCoord.xy+5.)-.5)*.0039); vec3 q=max(clearcoatRadiance,0.); gC=vec4(sqrt(q/(1.+max(q.r,max(q.g,q.b)))),1.); } // lacquer: its mirror image counts, not the paint under it
          #endif
        #endif
      }
      #else
        gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze.rgb*(gl_FragColor.a>0.?1.:0.),hazeAt(distance(vWpos,uEyeW)));
      #endif`);
    s.fragmentShader = (OUT2 + f.replace(/return vec3\(\.5\);(\s*#endif)/, 'return envL(vWpos,w,.3);$1')); // the cabins of the cars ask for scene.environment, which is now the captured panorama
  };
  m.customProgramCacheKey = () => `walk|${wet}|${up}|${thin}|${thru}|${had ? key?.() ?? prev.toString() : ''}`; return m;
}
