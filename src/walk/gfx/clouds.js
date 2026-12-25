// Clouds with volume. Layered noise gives them their shape; a march through it, lit by the sun and the sky of gfx/atmo.js, paints the upper half of the world into a picture, a strip per frame,
// and the sky ball blends the last two finished pictures, moved by the wind. The same noise looked at along the sun gives the shadows of the clouds on the city.
// (Shape after Schneider 2015, "The Real-time Volumetric Cloudscapes of Horizon Zero Dawn"; light scattered many times after Wrenninge et al. 2013; own code.)
import * as THREE from 'three';

const mix = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, along = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const [a, u] = T[i], [b, v] = T[i + 1]; return mix(u, v, clamp((x - a) / (b - a), 0, 1)); };
export const SPAN = 8; // km: size of the picture of the shadows, which repeats
const COVER = [[0, 0], [0.12, 0.12], [0.25, 0.29], [0.5, 0.43], [0.7, 0.58], [0.85, 0.68], [0.95, 0.8], [1, 0.9]];
/** What stands in the sky in this weather. cover 0..1; kind: 0 single heaps, 1 one closed sheet; base, thick: km; veil: ice high up; plain, even: how far the sheet takes the even light of the grey sky, and how much of it, so that the sky one sees is as bright as the one that lights the streets; ice: more veil than that | front: a storm that comes up; cast: strength of the shadows; far: how open the horizon is: only through that gap can a low sun shine on a deck from below, and rain or snow closes it; gap: how much brighter a gap is than the average sun that skyOf() hands out for this cover. */
export function cloudsOf({ cloud = 0.22, rain = 0, snow = 0, fog = 0, ice = 0, front = 0 } = {}, o = {}) {
  const k = step(0.42, 0.95, cloud); o.cover = along(COVER, cloud); o.kind = 0.88 * k; o.water = mix(1, 0.35, step(0.3, 0.8, cloud)) + 0.15 * rain; o.base = mix(1.2, 0.95, k) - 0.4 * rain - 0.2 * snow; o.thick = mix(1.5, 0.75, k) + 0.4 * rain + 0.5 * front; o.front = front;
  o.veil = Math.max(mix(0.12, 0.6, step(0.05, 0.5, cloud)), ice) * (1 - k); o.plain = step(0.6, 0.97, cloud); o.even = 4.4 + 2.5 * rain; o.show = 1 - step(0.15, 0.8, fog); o.cast = (1 - step(0.86, 0.97, cloud)) * (1 - rain) * (1 - snow) * (1 - fog); o.gap = Math.min(2.4, 1 / (1 - 0.97 * Math.min(1, cloud * 1.05) ** 1.6)); o.far = (1 - 0.98 * Math.max(rain, snow)) * (1 - fog) * (1 - 0.8 * step(0.66, 0.98, cloud)); return o;
}
export const NOISE = /* glsl */ `varying vec2 vUv; uniform float uZ, uKind;
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(ivec3 c, ivec3 p, uint s){ c=(c+p*4)%p; return vec3(pcg(uvec3(c)+s*uvec3(17u,59u,83u))>>8u)/16777216.; } // never below zero: the remainder of a negative number is anybody's guess
float gr(vec3 x, ivec3 p, uint s){ ivec3 i=ivec3(floor(x)); vec3 f=fract(x), u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int k=0;k<8;k++){ ivec3 o=ivec3(k&1,(k>>1)&1,k>>2); vec3 g=rnd(i+o,p,s)*2.-1., v=vec3(o), w=mix(1.-u,u,v); r+=dot(normalize(g+1e-4),f-v)*w.x*w.y*w.z; } return r; }
float wo(vec3 x, int p, uint s){ ivec3 i=ivec3(floor(x)); vec3 f=fract(x); float d=9.; for(int k=0;k<27;k++){ ivec3 o=ivec3(k%3,(k/3)%3,k/9)-1; vec3 r=vec3(o)+rnd(i+o,ivec3(p),s)-f; d=min(d,dot(r,r)); } return clamp(1.-sqrt(d),0.,1.); }
void main(){ vec3 p=vec3(vUv,uZ); float v;
  if(uKind<.5){ float n=0., a=.5; int f=5; for(int i=0;i<5;i++){ n+=a*gr(p*float(f),ivec3(f),uint(i)); a*=.5; f*=2; } n=clamp(n*1.15+.5,0.,1.); float w=.62*wo(p*8.,8,11u)+.26*wo(p*16.,16,12u)+.12*wo(p*32.,32,13u); v=clamp((mix(w,1.,n)-.38)/.58,0.,1.); gl_FragColor=vec4(v,.58*wo(p*4.,4,61u)+.27*wo(p*8.,8,62u)+.15*wo(p*16.,16,63u),0.,1.); return; }
  else if(uKind<1.5){ v=.6*wo(p*4.,4,21u)+.27*wo(p*8.,8,22u)+.13*wo(p*16.,16,23u); v=clamp((v-.2)/.6,0.,1.); }
  else { // ice: long fibres drawn out by the wind, combed a little to and fro, and where they gather
    vec2 q=vUv, w=vec2(gr(vec3(q*3.,.5),ivec3(3),31u),gr(vec3(q*3.,.5),ivec3(3),32u))*.055+vec2(gr(vec3(q*9.,.5),ivec3(9),33u),gr(vec3(q*9.,.5),ivec3(9),34u))*.012; q+=w; float n=0., a=.5; ivec2 f=ivec2(3,14); for(int i=0;i<5;i++){ float g=gr(vec3(q*vec2(f),.5),ivec3(f,1),uint(41+i)); n+=a*(i<2?1.-abs(g)*2.4:.5+g*1.3); a*=.55; f*=2; }
    float c=0.; a=.5; int h=4; for(int i=0;i<4;i++){ c+=a*gr(vec3(vUv*float(h),.5),ivec3(h),uint(51+i)); a*=.5; h*=2; } float k=.4*wo(vec3(q*9.,.5),9,71u)+.28*wo(vec3(q*19.,.3),19,72u)+.19*wo(vec3(q*41.,.7),41,73u)+.13*wo(vec3(q*83.,.1),83,74u); gl_FragColor=vec4(clamp((n-.35)*1.35,0.,1.),clamp(c*1.5+.5,0.,1.),clamp((k-.45)*2.2+.5,0.,1.),1.); return; } // b: small round knobs for the outlines, see clMap
  gl_FragColor=vec4(v); }`;
// uCl: cover, kind, water, front: 1 when the weather comes up from the west and the east is still open; uLay: height of the base and thickness, km; uWind: the eye's place in the drifting field, km, and how far the shapes have changed
export const FIELD = /* glsl */ `varying vec2 vUv; uniform highp sampler3D uN1, uN2; uniform vec3 uSun, uWind; uniform vec4 uCl; uniform vec2 uLay;
float rm(float x, float a, float b){ return clamp((x-a)/max(b-a,1e-4),0.,1.); }
float gD=0., gFine=1.; // how deep inside the plain shape the last point was; how much of the smallest shapes a point of the picture can show at this distance
/** How dense the cloud is at p. m: -1 with all its frills, 0 the plain shape, above 0 the plain shape a little fatter, so that long steps notice what is thin. */
float field(vec3 p, float m){ float h=(p.z-uLay.x)/uLay.y; if(h<=0.||h>=1.) return 0.; vec2 q=p.xy+p.z*vec2(.12,.05); float th=1.-uCl.x-.34*uCl.w*clamp(dot(p.xy-uWind.xy,vec2(-.9,.43))/16.,-1.,.9), c=rm(textureLod(uN1,vec3(q/8.,.13),0.).r*.6+textureLod(uN1,vec3(q/24.,.61),0.).r*.4,th*.92,th*.92+mix(.42,.20,uCl.y)); if(c<=0.) return 0.; vec3 s=vec3(p.xy,p.z+uWind.z);
  if(uCl.y<.35){ // heaps, in km: how far a point lies inside a dome that is the taller the wider it is, less round knobs of 600, 300, 150 metres and, near enough, of 100, 50 and 25, every size as deep as it is wide. That gives heads like a cauliflower on a flat base
    float k=.95*c-.12*(1.-smoothstep(0.,.16,h))-uLay.y*h*(.12+.62*h)*(1.5-c)-1.1*max(h-.72,0.); if(k<=0.) return 0.; k-=(1.-textureLod(uN1,s/2.4,0.).g)*.62*smoothstep(-.05,.35,h+.12)-.08; k+=max(m,0.)*.35; gD=clamp(k*3.,0.,1.); if(k<=0.) return 0.; if(m>=0.) return min(1.,k*9.);
    float e=1.-textureLod(uN2,s/.42,0.).r; k-=mix(1.-e,e,smoothstep(.02,.2,h))*.13*gFine; return rm(k,0.,.05)*smoothstep(0.,.05,h); }
  float P=c*smoothstep(0.,.22,h)*(1.-smoothstep(.45,1.,h)); if(P<=.01) return 0.; P+=max(m,0.);
  float d=rm(textureLod(uN1,s/5.,0.).r,1.-P,1.); gD=d; if(d<=0.||m>=0.) return d;
  float e=mix(textureLod(uN2,s/vec3(.6,.6,.5),0.).r,textureLod(uN2,s/vec3(.15,.15,.2),0.).r,.45); e=mix(1.-e,e,clamp(h*5.,0.,1.)); return min(1.,rm(d,(1.-e)*.28*(1.-d*.55),1.)); }
const float K=55.; // how thick the water stands, per km
`;
/** The upper half of the world folded into a square: r light of the sun, g light from above, b light from the city below, a how much is hidden. Kept as root(light * a): between a point inside and one outside the light then fades as fast as the cloud does, and no dark seam runs round it. */
export const MARCH = FIELD + /* glsl */ `uniform sampler2D tRaw; uniform float uGrain, uUp, uEdge; uniform vec2 uMid; // Up: 1 by day, -1 at night, when the light comes from the city below | Mid: Midtown as seen from the eye, km | Edge: 0 the first round, one ray for every point; else the size of the picture and the second round, which looks at the first one
vec3 hemi(vec2 u){ u=u*2.-1.; vec2 q=vec2(u.x+u.y,u.x-u.y)*.5; return normalize(vec3(q,1.-abs(q.x)-abs(q.y)+1e-4)); }
float hg(float m, float g){ return (1.-g*g)/(12.566*pow(max(1.+g*g-2.*g*m,1e-4),1.5)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 at(vec3 p){ return vec3(p.xy+uWind.xy,p.z+dot(p.xy,p.xy)/12720.); } // the earth is round: far clouds sink behind the houses
/** One ray. k: where between two steps it begins. */
vec4 ray(vec2 uv, float k){ vec3 d=hemi(uv); float b=6360.*d.z, t0=-b+sqrt(b*b+12720.*uLay.x), t1=min(-b+sqrt(b*b+12720.*(uLay.x+uLay.y)),t0+14.), mu=dot(d,uSun), T=1., S=0., A=0., G=0., n=clamp(float(STEPS)*.55+(t1-t0)*6.,24.,float(STEPS)), far=(t1-t0)/n*1.4, near=far*.4, j=fract(ign(gl_FragCoord.xy+uGrain)+k), t=t0+near*j, dt=far, was=0.; int gap=0; // long steps through clear air, short ones inside
  vec3 ph=vec3(mix(hg(mu,.82),hg(mu,-.22),.42),mix(hg(mu,.45),hg(mu,-.12),.42),mix(hg(mu,.2),hg(mu,-.05),.42)); float thick=K*uCl.z;
  if(t0<70.) for(int i=0;i<STEPS*2;i++){ if(t>=t1) break; vec3 q=at(d*t); bool slow=dt<far; gFine=smoothstep(22.,6.,t); float v=field(q,slow?-1.:.12), in1=gD;
    if(!slow){ if(v>0.){ dt=near; gap=0; was=0.; t=max(t-far+near*(.5+j),t0+near*j); continue; } } else if(v<=0.){ if(++gap>5) dt=far; }
    else { gap=0; if(was<=0.){ float a=t-dt, b=t; for(int k=0;k<4;k++){ float m=(a+b)*.5; if(field(at(d*m),-1.)>0.) b=m; else a=m; } t=b; q=at(d*t); v=field(q,-1.); in1=gD; } // the skin itself, else the grain of the steps would lie on it like cloth
      float h=(q.z-uLay.x)/uLay.y, od=0., s=.03, l=0.; for(int k=0;k<LS;k++){ l+=s; od+=field(q+uSun*(l-s*.5),k<LS/2?-1.:0.)*s; s*=GROW; } od*=thick;
      float o1=field(q+vec3(0.,0.,.09*uUp),0.)*.13*thick, o2=field(q+vec3(0.,0.,.26),0.)*.208*thick, low=mix(.26,.16,uCl.y), st=exp(-.5*(v+was)*thick*dt), w=T*(1.-st), fold=1.-in1*mix(.6,.2,uCl.y); // folds that reach into the cloud are darker
      S+=w*mix(1.,fold,.7)*(dot(ph*exp(-od*vec3(1.,.42,.16)),vec3(1.,.8,mix(.45,.7,uCl.y)))+(1.-uCl.y)*.085/(1.+.12*od)); // the last part has been thrown about so often that it comes out at the base from everywhere
      if(uUp>0.){ A+=w*fold*(low+(1.-low)*exp(-(o1+o2)*.55))*mix(.62,1.,h); G+=w*exp(-h*uLay.y*4.); } else { A+=w*fold*mix(low,1.,h*h); G+=w*mix(1.,fold,.65)*(.28+.72*exp(-h*uLay.y*1.25-o1*.09))*(1.-.5*exp(-o2*.12)); } T*=st; /* by night what hangs lowest shines most, and thick parts throw back more than thin ones */ if(T<.01){ T=0.; break; } }
    was=slow?v:0.; t+=dt; }
  if(uUp<0.){ vec2 r=d.xy*min(t0,30.)-uMid, m=vec2(-2.2,-5.4); r-=m*clamp(dot(r,m)/dot(m,m),0.,1.); G*=.45+.55*exp(-dot(r,r)/14.); } // the clouds over Manhattan, from Midtown down to the Battery, glow twice as bright as those over the other boroughs
  return vec4(min(vec3(S*mix(.32,.4,uCl.y),A,G),1.),1.-T); }
// The skin of a heap is thinner than a point of this picture, so one ray per point draws it as stairs. Where neighbours differ (one point in ten to one in seven) the second round sends MORE rays: two on high, one on low. Low also smooths here what high smooths when it reads.
void main(){ vec4 q=vec4(0.), sum=vec4(0.), c=sum; float n=1.; vec2 px=vec2(dFdx(vUv.x),dFdy(vUv.y));
  if(uEdge>0.){ ivec2 p=ivec2(gl_FragCoord.xy), m=ivec2(uEdge-.5); vec2 k=vec2(1.,.5), lo=vec2(9.), hi=vec2(-9.); for(int i=0;i<9;i++){ ivec2 o=ivec2(i%3,i/3)-1; vec4 a=texelFetch(tRaw,clamp(p+o,ivec2(0),m),0); vec2 v=vec2(a.a,a.r+a.g+a.b)*k; lo=min(lo,v); hi=max(hi,v); sum+=a*float((4-3*abs(o.x))*(4-3*abs(o.y)))/36.; if(i==4) c=a; } hi-=lo;
    if(MORE>1) sum=c; if(hi.x<(MORE>1?.25:.4)&&hi.y<(MORE>1?.35:.6)){ gl_FragColor=sum; return; } q=vec4(c.rgb*c.rgb/max(c.a,.02),c.a); n=float(MORE)+1.; }
  for(int i=0;i<MORE;i++){ if(n<2.&&i>0) break; q+=ray(vUv+(n<2.?vec2(0.):MORE<2?vec2(.42):i<1?vec2(.35,.2):vec2(-.2,-.35))*px,n<2.?0.:float(i+1)/n); } q/=n; q=vec4(sqrt(q.rgb*q.a),q.a);
  if(n>1.) q=sum+(q-c)*(MORE>1?1.:.4444); gl_FragColor=q+(ign(gl_FragCoord.yx+7.+uGrain)-.5)/255.*min(1.,q.a*8.); }`;
/** How much of the sun gets through to the ground: a picture that lies in the drifting field, so that a strip stays right while the wind blows. */
export const CAST = FIELD + /* glsl */ `void main(){ vec2 p=vUv*${SPAN}.; p+=${SPAN}.*floor((uWind.xy-p)/${SPAN}.+.5); float od=0., dz=uLay.y/8., s=uLay.x+dz*.5; for(int i=0;i<8;i++){ od+=field(vec3(p+uSun.xy/uSun.z*s,s),0.); s+=dz; } od*=dz/uSun.z*K*uCl.z; gl_FragColor=vec4(mix(.18,1.,exp(-od*.35))); }`;
/** What hides the sky along d. */
export const GLSL_CLOUD_AT = /* glsl */ `uniform highp sampler2DArray tCl; uniform sampler2D tCi; uniform vec4 uClK, uClA, uClL; uniform vec3 uClW; // K: blend of the two pictures, their layers, how much of the clouds is shown | A: how far the wind has moved them since they were made, km | L: height, size of either, half a texel | W: evenness, its strength, how knobbly outlines are
float roofK(float z, float h){ float b=6360.*z; return -b+sqrt(b*b+12720.*h); }
vec4 clMap(vec3 p, vec2 o, float s, float l){ vec3 d=normalize(p+vec3(o,0.)); vec2 q=d.xy/(abs(d.x)+abs(d.y)+d.z), u=clamp(vec2(q.x+q.y,q.x-q.y)*.5+.5,uClL.w/s,1.-uClL.w/s);
  #ifdef CLOSE // the sky ball on high. A point of the picture is four on the screen: read in curves, not in straight lines (cubic B-spline in four reads); small knobs that stick to the picture then cut the outline as finely as the screen shows it
    vec2 z=vec2(textureSize(tCl,0).xy), a=clamp(u*s*z-.5,vec2(1.),s*z-3.); float n=textureLod(tCi,d.xy/(1.+d.z)*2.8,0.).b; // laid on by angles that stay true, or the knobs would be drawn out to hairs
    vec2 i=floor(a), f=a-i, e=1.-f, w0=e*e*e/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., g0=w0+w1, g1=1.-g0, h0=(i-.5+w1/g0)/z, h1=(i+1.5+w3/g1)/z;
    vec4 c=(textureLod(tCl,vec3(h0,l),0.)*g0.x+textureLod(tCl,vec3(h1.x,h0.y,l),0.)*g1.x)*g0.y+(textureLod(tCl,vec3(h0.x,h1.y,l),0.)*g0.x+textureLod(tCl,vec3(h1,l),0.)*g1.x)*g1.y;
    float k=c.a*(1.-c.a)*4., v=clamp(c.a+(n-.5)*k*uClW.z,0.,1.); v=mix(v,v*v*(3.-2.*v),k*uClW.z); return vec4(c.rgb*(1.+(n-.5)*.16*uClW.z),c.a)*(v/max(c.a,.004));
  #else
    return textureLod(tCl,vec3(u*s,l),0.);
  #endif
}
vec4 clAt(vec3 d){ vec3 p=d*roofK(d.z,uClL.x); return mix(clMap(p,uClA.xy,uClL.y,uClK.y),clMap(p,uClA.zw,uClL.z,uClK.z),uClK.x)*uClK.w; }
`;
/** For the sky ball and whoever mirrors the sky: puts the clouds in front of the clear sky c seen along d; gThru: how much of what lies behind them is left. */
export const GLSL_CLOUDS = GLSL_CLOUD_AT + /* glsl */ `uniform vec4 uCi; uniform vec3 uClS, uClT, uClG, uClI; float gThru=1.; // S T G I: light of the sun, of the sky, of the city, of the sun high up | W: evenness | Ci: veil, its drift, how thick the air is
float hgC(float m, float g){ return (1.-g*g)/pow(max(1.+g*g-2.*g*m,1e-4),1.5); }
vec3 cloudy(vec3 d, vec3 c){ gThru=1.; if(d.z<=.004||uClK.w<=0.) return c; vec3 c0=c; float mu=dot(d,uSunV), edge=smoothstep(.004,.05,d.z);
  if(uCi.x>0.){ vec2 p=d.xy*roofK(d.z,9.)+uCi.yz; float g=texture2D(tCi,p*vec2(.011,.014)+.37).g, f=texture2D(tCi,p*.043).r, h=texture2D(tCi,p.yx*.17+.2).g; float t=smoothstep(.36,.80,g)*(.12+f*f*1.25)*(.7+.6*h)*uCi.x; t=1.-exp(-t*1.1/max(d.z,.22)); t*=edge*.8*uClK.w; c=mix(c,uClI*(.06+.018*hgC(mu,.72)+.014*hgC(mu,.2))+uClT*.55,t*.82); gThru*=1.-t*.55; }
  vec4 q=clAt(d); q.rgb*=q.rgb/max(q.a,.02); q.b=mix(q.b,q.a,.12); /* the light of the city also finds its way up inside: no cloud over it is darker than the sky */ q.a*=edge; vec3 k=uClS*q.r*2.5+mix(uClT,c0*uClW.y,uClW.x)*q.g+uClG*q.b; k*=mix(vec3(.88,.98,1.14),vec3(1.),max(uClW.x,smoothstep(.03,.3,q.r))); float air=1.-exp(-roofK(d.z,uClL.x)*uCi.w); gThru*=1.-q.a; return c*(1.-q.a)+mix(k*edge,c0*q.a,air); }
`;
/** For the light in shade.js: how much of the average sun reaches w. By day the slot of the picture of the lamps (uLampM) is free, so this needs no texture unit of its own; whoever uses this text declares it. S: where the picture lies, how much brighter a gap is than the average, strength. */
export const GLSL_CLOUD_SUN = /* glsl */ `uniform vec4 uCloudS;
float cloudSun(vec3 w){ if(uCloudS.w<=0.||uUnder>.5) return 1.; vec2 p=w.xy-uSunV.xy/max(uSunV.z,.06)*max(w.z,0.); float k=smoothstep(${SPAN * 490}.,${SPAN * 330}.,distance(p,uEyeW.xy)); return mix(1.,textureLod(uLampM,p*${(1 / (SPAN * 1000)).toFixed(7)}+uCloudS.xy,0.).r*uCloudS.z,uCloudS.w*k); }
`;
const TRI = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', WRAP = 120 /* km: every noise of the field repeats within it */, V4 = (...a) => ({ value: new THREE.Vector4(...a) }), V3 = () => ({ value: new THREE.Vector3() }), V2 = (...a) => ({ value: new THREE.Vector2(...a) }), wrap = (v, m) => v - Math.floor(v / m) * m;
/** `S`: the uniform uCloudS of the light. */
export function createClouds({ low = false, ultra = false, S = V4() } = {}) {
  const N = low ? 64 : 128, SIZE = low ? 512 : ultra ? 2048 : 1536, STRIPS = low ? 128 : 512, CASTS = low ? 128 : 256, PERIOD = low ? 14 : ultra ? 12 : 16 /* seconds for a picture; the change to it takes four tenths of that, so that most of the time one sees a single sharp one */, L = THREE.LinearFilter, R = THREE.RepeatWrapping, plain = { depthBuffer: false, generateMipmaps: false, minFilter: L, magFilter: L };
  const vol = (n) => { const t = new THREE.WebGL3DRenderTarget(n, n, n, { ...plain, format: n > 32 ? THREE.RGFormat : THREE.RedFormat, type: THREE.UnsignedByteType }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = R; return t; }, n1 = vol(N), n2 = vol(32), ice = new THREE.WebGLRenderTarget(low ? 256 : 512, low ? 256 : 512, { ...plain, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: R, wrapT: R }), maps = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, 3, plain), raw = new THREE.WebGLRenderTarget(SIZE, SIZE, plain) /* the first round of the picture in work */, cast = new THREE.WebGLRenderTarget(CASTS, CASTS, { ...plain, format: THREE.RedFormat, wrapS: R, wrapT: R }); maps.scissorTest = raw.scissorTest = cast.scissorTest = true;
  const field = () => ({ uN1: { value: n1.texture }, uN2: { value: n2.texture }, uSun: V3(), uWind: V3(), uCl: V4(), uLay: V2() }), mat = (fs, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: TRI, fragmentShader: fs, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const noise = mat(NOISE, { uZ: { value: 0 }, uKind: { value: 0 } }), march = mat(MARCH, { ...field(), tRaw: { value: null }, uGrain: { value: 0 }, uUp: { value: 1 }, uEdge: { value: 0 }, uMid: V2() }, { STEPS: low ? 44 : ultra ? 110 : 80, LS: low ? 4 : ultra ? 8 : 6, GROW: low ? '2.6' : ultra ? '1.6' : '1.8', MORE: low ? 1 : 2 }), shade = mat(CAST, field());
  const U = { tCl: { value: maps.texture }, tCi: { value: ice.texture }, uClK: V4(0, 0, 1, 0), uClA: V4(), uClL: V4(1.5, 1, 1, 0.5 / SIZE), uCi: V4(0, 0, 0, 0.03), uClS: V3(), uClT: V3(), uClG: V3(), uClI: V3(), uClW: V3() };
  // what a picture was made for: place in the field, sun, weather. Three of them go round: older, newer, in work
  const slot = () => ({ x: 0, y: 0, z: 0, size: 1, up: 1, mx: 0, my: 0, sun: new THREE.Vector3(), c: cloudsOf({}) }), slots = [slot(), slot(), slot()], now = slot(), last = { x: 0, y: 0 }; let high = [0, 0, 0]; let a = 0, b = 1, c = 2, done = 0, fade = 1, owe = 0, made = false, any = false, hurry = false, wx = 0, wy = 0, wz = 0, below = false, row = 0, turn = 0, drift = 0;
  const load = (m, s) => { const u = m.uniforms; u.uSun.value.copy(s.sun); u.uWind.value.set(wrap(s.x, WRAP), wrap(s.y, WRAP), s.z); u.uCl.value.set(s.c.cover, s.c.kind, s.c.water, s.c.front); u.uLay.value.set(s.c.base, s.c.thick); };
  const begin = (s, size) => { s.x = now.x; s.y = now.y; s.z = now.z; s.mx = -0.46 - last.x; s.my = 2 - last.y; s.up = below ? -1 : 1; s.size = size; s.sun.copy(now.sun); Object.assign(s.c, now.c); }, differs = (s, k) => Math.abs(s.c.cover - now.c.cover) > 0.03 * k || Math.abs(s.c.kind - now.c.kind) > 0.08 * k || Math.abs(s.c.base - now.c.base) > 0.06 * k || s.sun.dot(now.sun) < Math.cos(0.03 * k);
  /** Rows y0..y1 of the picture in work. The second round stays one row behind the first, because it looks at the neighbours. */
  function rows(r, paint, s, layer, y0, y1) { const n = Math.round(SIZE * s.size), u = march.uniforms, a = Math.max(0, y0 - 1), b = y1 >= n ? n : y1 - 1; load(march, s); u.uGrain.value = turn * 17.3; u.uUp.value = s.up; u.uMid.value.set(s.mx, s.my); raw.viewport.set(0, 0, n, n); raw.scissor.set(0, y0, n, y1 - y0); u.uEdge.value = 0; u.tRaw.value = ice.texture /* no picture may be read while it is painted */; paint(r, march, raw); maps.viewport.set(0, 0, n, n); maps.scissor.set(0, a, n, b - a); u.uEdge.value = n; u.tRaw.value = raw.texture; paint(r, march, maps, layer); }
  function under() { const k = mix(1, now.c.far, step(0.36, 0.08, now.sun.z)); U.uClS.value.set(high[0] * k, high[1] * k, high[2] * k); }
  function casts(r, paint, y0, y1) { load(shade, now); shade.uniforms.uSun.value.z = Math.max(shade.uniforms.uSun.value.z, 0.06); cast.scissor.set(0, y0, CASTS, y1 - y0); paint(r, shade, cast); }
  return {
    U, get shadow() { return cast.texture; }, get c() { return now.c; }, size: [SIZE, CASTS], strips: STRIPS, programs: [noise, march, shade],
    /** T: what skyOf() gives, up: sine of the height of the sun, white: snow on the roofs 0..1. */
    light(T, up, white = 0) { const lit = T.lamps ?? T.night; below = lit > 0.35; const n = T.w * T.h * 4, row1 = T.w * 4, ring = Math.round((Math.sqrt(0.12) * 0.5 + 0.5) * (T.h - 1)) * row1, mean = (o) => { const q = [0, 0, 0]; for (let i = 0; i < row1; i += 4) for (let k = 0; k < 3; k++) q[k] += T.data[o + i + k] / T.w; return q; }, top = mean(n - row1), hz = mean(ring); high = T.high || T.sun; under(); U.uClI.value.fromArray(T.ice || T.sun); { const m = hz[0] * 0.25 + hz[1] * 0.6 + hz[2] * 0.15, low = step(0.24, 0.05, up) * (1 - T.night); U.uClT.value.set(...top.map((v, i) => v * mix(0.7, 1.5, low) + mix(hz[i], m * [0.98, 1, 1.12][i], 0.6 * low) * mix(0.4, 0.75, low))); } /* their shade is blue-grey also when the horizon burns on one side */ U.uClG.value.set(...hz.map((v, i) => (T.E[i] + T.sun[i] * Math.max(0, up)) * 0.05 * (1 + 2 * white) * (1 - lit) + v * 3.6 * lit * [1.1, 1, 0.88][i])); } /* by night the lamps of the city */,
    /** One step per frame. sun: where the sun (or the moon) really stands, w: the weather, eye in metres; fresh: a new place or hour. */
    update(r, paint, sun, w, eye, dt, fresh) {
      if (!made) { made = true; for (const [t, n, k] of [[n1, N, 0], [n2, 32, 1]]) for (let z = 0; z < n; z++) { noise.uniforms.uZ.value = (z + 0.5) / n; noise.uniforms.uKind.value = k; paint(r, noise, t, z); } noise.uniforms.uKind.value = 2; paint(r, noise, ice); }
      cloudsOf(w, now.c); now.sun.copy(sun); under(); const ex = eye.x / 1000, ey = eye.y / 1000; if (Math.hypot(ex - last.x, ey - last.y) > 0.3) { wx += ex - last.x; wy += ey - last.y; } last.x = ex; last.y = ey; // who jumps to another place keeps his clouds
      const v = 0.007 + 0.006 * (w.rain || 0) + 0.003 * (w.snow || 0); wx += v * 0.93 * dt; wy -= v * 0.36 * dt; wz = (wz + 0.0012 * dt) % 10; drift = (drift + dt * 0.03) % 1000; now.x = ex - wx; now.y = ey - wy; now.z = wz;
      const jump = !any || (fresh && differs(slots[b], 1)); if (jump) { any = true; hurry = false; begin(slots[c], 0.5); rows(r, paint, slots[c], c, 0, SIZE / 2); const o = a; a = b = c; c = [0, 1, 2].find((i) => i !== a && i !== o) ?? 0; done = owe = 0; fade = 1; turn++; begin(slots[c], 1); } // at once, but at half the size: the next one is finer
      else { const q = hurry ? 3 : 1; if (!hurry && differs(slots[c], 2.5)) { hurry = true; begin(slots[c], 1); done = 0; } fade = Math.min(1, fade + (dt * q * 2.5) / PERIOD); owe = Math.min(low ? 4 : 8, owe + (dt * STRIPS * q) / PERIOD); const n = Math.min(STRIPS - done, owe | 0), h = SIZE / STRIPS; if (n > 0) { owe -= n; rows(r, paint, slots[c], c, done * h, (done + n) * h); done += n; }
        if (done >= STRIPS && fade >= 1) { const o = a === b ? [0, 1, 2].find((i) => i !== b && i !== c) : a; a = b; b = c; c = o; done = fade = 0; turn++; hurry = hurry && differs(slots[a], 2); begin(slots[c], 1); } } // after a change the next round is quick as well, because the two are blended during it
      const A = slots[a], B = slots[b], q = now.c; U.uClK.value.set(fade, a, b, q.show); U.uClA.value.set(now.x - A.x, now.y - A.y, now.x - B.x, now.y - B.y); U.uClL.value.set(q.base + 0.3 * q.thick, A.size, B.size, 0.5 / SIZE); U.uClW.value.set(q.plain, q.even, 1 - q.kind); U.uCi.value.set(q.veil, drift * 0.93, -drift * 0.36, 0.03 + 0.03 * (w.cloud || 0) + 0.05 * (w.rain || 0) + 0.08 * (w.snow || 0));
      const k = q.cast * step(0.05, 0.14, sun.z); if (k > 0) { if (jump || !S.value.w) casts(r, paint, 0, CASTS); else { const h = CASTS / 64; casts(r, paint, row * h, (row + 1) * h); row = (row + 1) % 64; } } S.value.set(wrap(-wx, SPAN) / SPAN, wrap(-wy, SPAN) / SPAN, q.gap, k);
    },
    dispose() { for (const t of [n1, n2, ice, raw, maps, cast]) t.dispose(); for (const m of [noise, march, shade]) m.dispose(); made = any = false; },
  };
}
