// How the street things look: one picture for all of them (colour and openness, bends and roughness), and what makes every copy its own: tone, chips with rust, dust from the ground up.
// The same sums stand in scripts/things/ray.c (look), so that a picture made there shows what the page will show.
import * as THREE from 'three';
import { GLOW } from '../kit.js';
import { shade } from '../shade.js';
import { EYES, GLSL_SENSOR } from '../lamps.js';

const PARS = THREE.ShaderChunk.batching_pars_vertex.replace('return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );', 'bCode=texelFetch(batchingIdTexture,ivec2(x,y),0).r; return float(bCode&16777215u);').replace('#ifdef USE_BATCHING\n', '#ifdef USE_BATCHING\nuint bCode=0u;\n');
if (!PARS.includes('bCode&16777215u') || !PARS.includes('uint bCode')) console.error('street things: three.js changed its batching code, things/material.js needs a look');
/** Vertex side: what is special about this copy. */
export function copyVertex(v) {
  return v.replace('#include <common>', `#include <common>\nattribute vec4 mixA; uniform highp sampler2D tCopy; varying vec4 vMix, vCp; varying vec3 vTint; varying float vUp; flat varying float vFade; uniform vec2 uEyes; ${GLSL_SENSOR}`).replace('#include <batching_pars_vertex>', PARS)
    .replace('#include <batching_vertex>', '#include <batching_vertex>\n{ int c_=int(getIndirectIndex(gl_DrawID))*2, w_=textureSize(tCopy,0).x; vec4 a_=texelFetch(tCopy,ivec2(c_%w_,c_/w_),0), b_=texelFetch(tCopy,ivec2(c_%w_+1,c_/w_),0); vTint=a_.rgb; vCp=vec4(a_.a,b_.xyz); vMix=mixA; uint f_=(bCode>>24)&63u; vFade=f_==0u?0.:(float(f_)-.5)/63.*(((bCode>>30)&1u)==1u?-1.:1.); vUp=(batchingMatrix*vec4(position,1.)).z-batchingMatrix[3].z; if(mixA.z>.75&&vUp>2.75) vCp.w*=clamp((sensor(batchingMatrix[3].xy)-uEyes.x)/uEyes.y,0.,1.)*(sodium(batchingMatrix[3].xy)?-1.:1.); }'); // glass that hangs high belongs to a street lamp, and each has its own moment
}
export const FRAG_HEAD = 'varying vec4 vMix, vCp; varying vec3 vTint; varying float vUp; flat varying float vFade; uniform float uGlow; uniform sampler2D tGr;';
const DISSOLVE = '#ifdef FADES\n if(vFade!=0.){ float q_=ignW(gl_FragCoord.xy); if(vFade>0.?q_<vFade:q_>=-vFade) discard; }\n#endif\n';
const LOOK = /* glsl */ `
 vec4 tA=texture2D(map,vMapUv), tN=texture2D(normalMap,vNormalMapUv); float tMe=smoothstep(.42,.58,tN.a), tAo=vMix.x*(tN.a>.5?clamp((tN.a-.58)/.42,0.,1.):clamp(tN.a/.42,0.,1.)), tRo=tN.b; 
 #ifdef CUT
   float tK=max(vMix.y,step(.3,vTint.r)*step(vTint.r*2.,vTint.b)); /* old leaves: rules.js gives them a tone that nothing else has */
 #else
   float tK=vMix.y;
 #endif
 vec3 tC=tA.rgb*(1.+(vTint-1.)*tK);
 { vec4 g1=texture2D(tGr,vec2(vMapUv.x*11.+vCp.x,vMapUv.y*5.5+vCp.x*1.7));
 #ifdef RICH
   vec4 g2=texture2D(tGr,vec2(vMapUv.x*43.+vCp.x*3.,vMapUv.y*21.5));
 #else
   vec4 g2=g1.gbra;
 #endif
 #ifdef SOLID
   if(vMix.w>.02){ float e=tA.a+(g1.r-.5)*1.1+(g2.g-.5)*.5+(vCp.y-.5)*.7, k=smoothstep(.86,.94,e)*vMix.w, h=smoothstep(.62,.92,e)*vMix.w; tC=mix(tC,tC*vec3(.72,.55,.42),h*.55); tC=mix(tC,mix(vec3(.055,.026,.014),vec3(.17,.066,.024),g2.r),k); tRo+=(.88-tRo)*k; tMe*=1.-k; }
 #endif
   float du=smoothstep(.34,0.,vUp+(g1.r-.5)*.3)*.5*vCp.z+.10*vCp.z*g1.b; tC=mix(tC,vec3(.16,.145,.125),du*.75); tRo+=(.93-tRo)*du; tRo=clamp(tRo+(g2.b-.5)*.14,.04,1.); tC*=.93+.14*g1.b; }
`;
/** layer: 0 solid, 1 cut out of the picture, 2 clear. files: { a, n, g } textures. */
export function thingMaterial(layer, files, pool, rich) {
  const m = new THREE.MeshStandardMaterial({ map: files.a, normalMap: files.n, roughness: 1, metalness: 1, side: layer ? THREE.DoubleSide : THREE.FrontSide, transparent: layer === 2, depthWrite: layer !== 2 });
  if (layer === 1) m.alphaToCoverage = true; // shade() takes that as the word for thin things: wires finer than a pixel show in some frames
  if (layer === 2) { m.forceSinglePass = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } // what a pane mirrors is not dimmed by how clear it is
  const copy = { get value() { return pool.more; } };
  m.defines = { ...m.defines, ...(layer === 0 ? { SOLID: 1 } : {}), ...(layer === 1 ? { CUT: 1 } : {}), ...(rich ? { RICH: 1, FADES: 1 } : {}) };
  m.userData.hill = 'legs'; /*hill:legs*/ m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlow: GLOW, uEyes: EYES, tGr: { value: files.g }, tCopy: copy }); s.vertexShader = copyVertex(s.vertexShader);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`).replace('#include <map_fragment>', `${DISSOLVE}${LOOK} diffuseColor=vec4(tC,${layer ? 'tA.a' : '1.'});`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=tMe; roughnessFactor=max(.045,roughnessFactor*tRo);')
      .replace('#include <normal_fragment_maps>', 'vec3 tM=vec3(tN.xy*2.-1.,0.); tM.z=sqrt(max(0.,1.-dot(tM.xy,tM.xy))); normal=normalize(tbn*tM);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(vMix.z>.75?tA.rgb*uGlow*7.:vMix.z>.25?tA.rgb*vTint:vec3(0.))*(vCp.w<0.?-vCp.w*vec3(1.3,.62,.13):vec3(vCp.w));')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=tAo; reflectedLight.indirectSpecular*=mix(1.,tAo,.8); reflectedLight.directDiffuse*=mix(1.,tAo,.25);');
    if (layer === 2) f = f.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', 'vec3 outgoingLight = totalDiffuse*diffuseColor.a + totalSpecular + totalEmissiveRadiance; diffuseColor.a=max(diffuseColor.a,min(.9,dot(totalSpecular,vec3(.33))/(dot(totalSpecular,vec3(.33))+.6)*.5));');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `things${layer}${rich ? 'r' : ''}`; return shade(m, { wet: 0.55, up: true });
}
/** The shadow of a layer. The list of what throws one belongs to each map and is made right before it is drawn: `list(camera)`. */
export function thingShadow(layer, files, list) {
  const m = new THREE.MeshDepthMaterial(layer ? { map: files.a, alphaTest: 0.45 } : {});
  m.onBeforeRender = (r, scene, camera, geometry, object) => { const l = list(camera); object.show(l, object); }; return m;
}
