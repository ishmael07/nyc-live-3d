// Moving harbour water: sky reflection, ripples and sun / moon glitter on top of the flat water polygons.
// A small raw WebGL layer placed right above the water fill, so piers, bridges and labels stay on top of it.
import { hills } from '../height.js';
import { dataUrl as kept } from './source.js';
import { MERC_PER_M, OX, OY } from '../geo.js';

const VS = `#version 300 es
in vec2 p; uniform mat4 M; uniform vec4 B; uniform vec4 G; out vec2 w; out vec2 t;
void main(){ t=p; w=vec2(B.x+p.x*B.z,B.y-p.y*B.w); /*hill:level*/gl_Position=M*vec4(G.y+w.x*G.x,G.z-w.y*G.x,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 w; in vec2 t; out vec4 o;
uniform sampler2D D; uniform vec3 eye,sun,sunC,sky,fog; uniform vec4 K; // time, night, texel, detail
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec3 n(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),e=h(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y,d*vec2(b-a+(a-b-c+e)*u.y,c-a+(a-b-c+e)*u.x)); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031,c)); }
void main(){
  float s=(texture(D,t).r-.502)*510.; float e=smoothstep(0.,26.,s); vec2 b=smoothstep(vec2(0.),vec2(.07),t-vec2(.064,.036))*smoothstep(vec2(0.),vec2(.07),vec2(.955,.932)-t); // fade out before the mapped area ends
  e*=b.x*b.y; if(e<=0.) discard;
  vec3 V=eye-vec3(w,0.); float d=length(V); V/=d;
  float T=K.x; vec2 g=vec2(0.); float px=d*K.z;   // metres per pixel -> fade the ripples that cannot be resolved
  vec2 q=mat2(.8,.6,-.6,.8)*w;
  g+=n(q*.013+T*vec2(.05,.03)).yz*.35*smoothstep(55.,14.,px); g+=n(w*.045+T*vec2(-.12,.1)).yz*.6*smoothstep(30.,6.,px);
  g+=n(q*.17+T*vec2(.35,.2)).yz*.75*smoothstep(8.,1.5,px); g+=n(w*.6+T*vec2(-.6,.7)).yz*.6*smoothstep(2.,.4,px);
  float gust=n(q*vec2(.0042,.0019)+T*vec2(.012,.0)).x, slick=smoothstep(.58,.78,n(q.yx*vec2(.0011,.0068)+T*.0015).x); g*=mix(.65,1.35,gust)*(1.-.7*slick); // gusts darken it in fields, smooth streets lie between them
  vec3 N=normalize(vec3(g*.16,1.)); float nv=max(dot(N,V),0.); float F=.03+.97*pow(1.-nv,5.);
  vec3 R=reflect(-V,N); vec3 S=mix(fog,sky*mix(.85,.6,K.y),smoothstep(0.,.55,max(R.z,0.)));
  S+=vec3(.060,.046,.030)*K.y*(1.-smoothstep(0.,.5,R.z))*(1.-smoothstep(20.,250.,s)); // the glow of the banks at night
  float rough=mix(260.,38.,smoothstep(2.,60.,px)); vec3 H=normalize(V+sun); float spec=pow(max(dot(N,H),0.),rough)*rough*.012*mix(1.,.16,K.y); spec=.75*spec/(1.+1.3*spec);
  float tone=n(w*.0021+T*.004).x; vec3 body=mix(vec3(.028,.075,.095),vec3(.045,.105,.115),tone); body=mix(vec3(.066,.082,.052),body,smoothstep(0.,150.,s))*(1.-K.y*.86); /* muddy green along the banks */
  vec3 c=S*F+sunC*spec*.5; float a=clamp(F*1.1+.25,0.,1.)*e; c+=body*(a-F*.9);
  o=vec4(srgb(max(c/max(a,.01),0.))*a,a)+vec4(srgb(sunC*spec*.2)*.6,0.)*e;
}`;

export function createWater({ env, dataUrl }) {
  let prog, buf, tex, vao, U, map, meta, ready = false; const f3 = (c) => [c.r, c.g, c.b];
  return {
    id: 'city-water', type: 'custom', renderingMode: hills.on ? '3d' : '2d', // among hills a river can be hidden by one
    async onAdd(m, gl) {
      map = m;
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
      U = Object.fromEntries(['M', 'B', 'G', 'D', 'eye', 'sun', 'sunC', 'sky', 'fog', 'K'].map((k) => [k, gl.getUniformLocation(prog, k)]));
      const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING); vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const N = 16, v = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / N, b = y / N, c = (x + 1) / N, d = (y + 1) / N; v.push(a, b, c, b, c, d, a, b, c, d, a, d); }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(prevVao);
      try {
        meta = await (await fetch(kept(dataUrl + 'water.json'))).json(); const img = await createImageBitmap(await (await fetch(kept(dataUrl + 'water.png'))).blob(), { colorSpaceConversion: 'none' });
        this.pending = img; map.triggerRepaint();
      } catch (e) { console.warn('water', e); }
    },
    render(gl, args) {
      if (this.pending) {
        tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.pending); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.pending = null; ready = true;
      }
      if (!ready) return;
      const M = args.defaultProjectionData.mainMatrix, tr = map.transform, eye = this.eye || [0, 0, 5000];
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.D, 0);
      gl.uniformMatrix4fv(U.M, false, M); gl.uniform4f(U.B, meta.x0, meta.y1, meta.w, meta.h); gl.uniform4f(U.G, MERC_PER_M, OX, OY, 0); gl.uniform3fv(U.eye, eye); gl.uniform3f(U.sun, env.sunDir.x, env.sunDir.y, env.sunDir.z);
      gl.uniform3fv(U.sunC, f3(env.sunColor).map((c) => c * env.sunIntensity)); gl.uniform3fv(U.sky, f3(env.skyColor)); gl.uniform3fv(U.fog, f3(env.fogColor));
      gl.uniform4f(U.K, (performance.now() / 1000) % 3600, env.night, 0.67 / (tr?.height || 800), 1);
      if (hills.on && map.terrain) { gl.enable(gl.DEPTH_TEST); gl.depthMask(false); } else gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 16 * 16 * 6); gl.bindVertexArray(null);
    },
    onRemove(m, gl) { gl.deleteProgram(prog); gl.deleteBuffer(buf); gl.deleteTexture(tex); gl.deleteVertexArray(vao); },
  };
}
