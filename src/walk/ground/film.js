// What tyres and engines leave on the street, whatever lies there: rubber, oil, drips under parked cars, wet places on the sidewalk. It darkens the finished picture, so it goes over asphalt, paint and iron alike.
import * as THREE from 'three';
import { OUT2, W } from '../shade.js';
import { FILM } from './pieces.js';

export function createFilm(G) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uSurf: G.uSurf, uEyeW: W.uEyeW, uWet: W.uWet, uSnow: W.uSnow },
    vertexShader: 'attribute vec2 loc; attribute vec4 tag; varying vec2 vL, vP; varying vec3 vW; flat varying vec4 vT; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vP=mod(modelMatrix[3].xy,4096.)+position.xy; vL=loc; vT=tag; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${OUT2} precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform vec3 uEyeW; uniform float uWet, uSnow; varying vec2 vL, vP; varying vec3 vW; flat varying vec4 vT;
      vec4 sf(vec2 p, float k){ return texture(uSurf,vec3(p,k)); }
      void main(){
        float v=vL.y*2.-1., k=vT.y/255.*(1.-smoothstep(38.,58.,distance(vW,uEyeW))), sd=vT.z*.137, d=0.; vec3 tone=vec3(.30,.30,.31); vec4 a=sf(vP/3.1,0.), b=sf(vP/37.,0.);
        if(vT.x<${FILM.oil}.5){ vec4 o=sf(vP/2.6,4.); float mid=exp(-v*v*5.5); d=mid*(.22+.55*a.x*b.y)+.75*smoothstep(.18,.6,o.g)*exp(-v*v*3.); tone=vec3(.26,.25,.24); }
        else if(vT.x<${FILM.rubber}.5){ vec4 o=sf(vec2(vL.x*.23+sd,vL.y*.19+sd*.7),4.); float ribs=smoothstep(.15,.45,abs(fract(vL.y*4.)-.5)), edge=1.-smoothstep(.72,1.,abs(v)); d=edge*mix(.45,1.,ribs)*smoothstep(.12,.62,o.r*.75+a.y*.45); }
        else if(vT.x<${FILM.stain}.5){ vec2 q=vec2(vL.x*1.4-1.,v); float r=length(q)+(a.x-.5)*.7; vec4 o=sf(vP/1.9+sd,4.); d=(1.-smoothstep(.15,1.,r))*(.25+.75*smoothstep(.15,.55,o.g*1.2+a.z*.35)); tone=vec3(.30,.28,.26); }
        else { float r=abs(v)+(a.x-.5)*.55+(a.w-.5)*.22; d=(1.-smoothstep(.80,.86,r))*smoothstep(0.,.25,vL.x)*.9; tone=vec3(.52,.50,.48); }
        d*=k*(1.-.85*uSnow)*(vT.x>${FILM.stain}.5?1.-uWet:1.-.45*uWet); if(d<.004) discard; gl_FragColor=vec4(mix(vec3(1.),tone,min(d,.96)),1.);
#ifdef TWO
        gB=vec4(1.); /* this picture is multiplied, so the way the street faces must be multiplied by one: anything else turns it over and it goes black in the shade */
#endif
      }`,
  });
  return {
    /** One block's worth. */
    mesh(q, at, ball) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); g.setAttribute('loc', new THREE.BufferAttribute(q.loc, 2)); g.setAttribute('tag', new THREE.BufferAttribute(q.tag, 4)); g.setIndex(new THREE.BufferAttribute(q.idx, 1)); g.boundingSphere = ball; const o = new THREE.Mesh(g, m); o.position.copy(at); o.renderOrder = 3; o.userData.still = true; o.visible = false; return o; },
    dispose() { m.dispose(); },
  };
}
