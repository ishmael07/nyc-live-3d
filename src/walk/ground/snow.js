// How snow lies in the street, for the ground (glsl.js), for the snow that has a thickness (../snowfield.js) and for whoever asks what is under a foot or a wheel. One rule, once for the graphics card and once in numbers.
//
//   snowLie(P, kd, pd, gr, F, out S)   metres of snow at a place that nobody has stepped on yet; below 0: none.
//       P the place (metres, modulo 4096), kd metres from the kerb (+ on the walk), pd metres from the path (- on it), gr green (> .5 lawn); F what the place has of its own: x dug free 0..1, y corner heap 0..1, z in the shade all winter 0..1, w under a roof 0..1
//       S: x trodden 0..1, y ploughed or thrown 0..1, z dirt 0..1, w wet and grey 0..1
//   snowTone(S, n1, n2, n3)            its colour, linear; n: soft noise of 1 m, 25 cm and 8 cm
// Lawns keep it as it fell. Sidewalks are trodden while it falls and shovelled 4 to 14 hours after, each house its own piece, and what the shovels take away lies along the kerb. Ploughs leave a ridge there and heaps at the corners.
import { PACK, GLSL_PACK } from '../pack.js';
export { PACK };
/** Soft noise out of the table uNoi; nzd also gives its slope. Asks for `uniform highp sampler2D uNoi`. */
export const NOISE = `float nz(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoi,fract(i/256.)+(f+.5)/256.,0.).r; }
vec3 nzd(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f); ivec2 k=ivec2(i); float a=texelFetch(uNoi,k&255,0).r,b=texelFetch(uNoi,(k+ivec2(1,0))&255,0).r,c=texelFetch(uNoi,(k+ivec2(0,1))&255,0).r,d=texelFetch(uNoi,(k+1)&255,0).r,e=a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+e*u.x*u.y,6.*f*(1.-f)*(vec2(b-a,c-a)+e*u.yx)); }
uint uh(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
vec4 h4(vec2 p, float k){ ivec2 i=ivec2(floor(p)); uint h=uh(uint(i.x)*73856093u^uh(uint(i.y)*19349663u^uint(int(k))*83492791u)), g=uh(h^0x9e3779b9u); return vec4(h&65535u,h>>16,g&65535u,g>>16)/65535.; }`;
export const LOTS = 7.62; // metres of sidewalk one house clears
export const GLSL_SNOW = `${GLSL_PACK}
float snFine=1.; /* 0 where the points that ask lie too far apart to carry ripples as wide as a hand: they would come out as dunes */
float snowLie(vec2 P, float kd, float pd, float gr, vec4 F, out vec4 S){
  float d=mix(uPack.x,uPack.y,F.z), n1=nz(P*.42+5.), n2=nz(P*1.35+11.), n3=nz(P*4.3+2.), n4=nz(P*2.1+37.), lawn=smoothstep(.4,.6,gr)*smoothstep(-.12,.16,pd+(n3-.5)*.22); S=vec4(0.);
  // as it fell: it follows the unevenness of the ground, the wind has piled it a little, and where it gets thin the ground shows in patches
  // deep snow is smooth: it fills the hollows, and the unevenness does not grow with its depth
  float un=min(d,.02), h=d-un+un*(.80+.28*n1+.12*mix(.5,n2,snFine))+(n1*.30+mix(.5,n2,snFine)*.46+mix(.5,n3,snFine)*.24-.52)*min(.026,d*.9)*mix(1.,.3,smoothstep(.03,.10,d))+(nz(P*.17+41.)-.5)*min(.10,d*.5);
  if(lawn<1.&&kd>-.2){ // sidewalks, paths and squares
    vec2 lp=P+(vec2(n1,nz(P*.3+71.))-.5)*2.4; vec4 lot=h4(lp/${LOTS.toFixed(2)},71.); float path=smoothstep(.4,.6,gr), when=mix(4.+10.*lot.x*lot.x,3.+3.*lot.x,path), done=smoothstep(when,when+1.2,uPlow.x), outer=mix(2.7+3.6*lot.y+step(.55,lot.z)*6.,99.,path), inner=mix(.95+.35*lot.w,-1.,path);
    float at=path>.5?-pd:kd, way=smoothstep(inner-.10,inner+.10,at+(n3-.5)*.20+(n2-.5)*.24)*smoothstep(outer+.12,outer-.12,at+(n3-.5)*.24+(n2-.5)*.4), walked=smoothstep(.7,1.3,at+(n2-.5)*.6)*smoothstep(4.8,3.0,at+(n1-.5)*1.6)*(1.-path)+path*smoothstep(-.1,.4,at);
    float soft=h*mix(1.,.30+.30*n2+.12*n3,walked)+walked*(n3-.5)*min(.016,d*.3), crust=(n1*.5+n2*.5-.66)*.10; // before the shovel, and what it leaves: flat ice in a few places
    float thrown=(1.-path)*done*smoothstep(1.15,.75,at+(n2-.5)*.3)*smoothstep(-.15,.25,at)*min(.42,d*1.9)*(.65+.6*n2+.3*n3)*(1.-F.x), cleared=mix(h+thrown,crust,way), side=mix(mix(soft,cleared,done),-.03,F.x*smoothstep(.0,3.,uPlow.x));
    S.x=(1.-lawn)*max(walked*(1.-done),way*done); S.y=(1.-lawn)*smoothstep(.02,.10,thrown)*(1.-way); S.w=(1.-lawn)*way*done*.5; h=mix(side,h,lawn); }
  if(kd<=1.6){ // the plough has been here: a ridge along the kerb, as steep as broken snow will stand, and heaps at the corners
    float b=uPlow.y*(.45+.95*n1*n1*1.4+.25*n2)*(1.-F.x), big=F.y*min(1.7,uPlow.y*5.5), x=abs(kd+.10+(n1-.5)*.22), lump=(n4-.5)*.55+(n3-.5)*.34+(nz(P*9.1+3.)-.5)*.13; float r=max(b*(1.+lump*.8)-x*.80,big*(1.+lump*.28)-(1.-F.y)*.15);
    if(kd<-.02) h=-.03; if(r>h){ S.y=smoothstep(h-.01,h+.05,r); S.x*=1.-S.y; h=mix(h,r,S.y); } }
  S.z=clamp(uPack.w*(.20+S.y*1.35+S.x*.9)+S.y*.16,0.,1.); h=mix(h,-.03,smoothstep(.35,.65,F.w)); return h; }
// soles in trodden snow, one over the other: how deep, and the slope
vec3 dents(vec2 P){ vec3 o=vec3(0.); for(int i=0;i<3;i++){ float t=float(i)*1.9+.4; vec2 q=mat2(cos(t),-sin(t),sin(t),cos(t))*P*(2.3+.35*float(i))+float(i)*7.7, c=floor(q); vec4 r=h4(c,47.+float(i)); vec2 f=(q-c-.5-(r.xy-.5)*.4)/(2.3+.35*float(i)); float a=r.z*6.28+t, ca=cos(a), sa=sin(a); vec2 u=vec2(f.x*ca+f.y*sa,f.y*ca-f.x*sa), e=vec2(.145,u.x>.01?.052:.040), g=u/(e*e); float d=length(u/e), k=1.-smoothstep(.45,1.25,d); if(r.w>.75) continue; float s=exp(-pow((d-.86)/.34,2.))*(.35+.65*r.z); vec2 w=normalize(g+1e-5)*s; o+=vec3(k,vec2(w.x*ca-w.y*sa,w.x*sa+w.y*ca))*(1.-.25*float(i)); } return vec3(min(o.x,1.3),o.yz); }
vec3 snowTone(vec4 S, float n1, float n2, float n3){
  vec3 c=mix(vec3(.84,.865,.90),vec3(.70,.71,.73),uPack.z); c*=1.+(n1-.5)*mix(.03,.10,uPack.z); // fresh: even; coarse after some days
  c=mix(c,mix(vec3(.40,.405,.41),vec3(.62,.63,.65),smoothstep(.3,.7,n2*.6+n3*.4)),S.x*.80); // trodden: grey, whiter where the crust has broken
  c=mix(c,mix(vec3(.50,.545,.60),vec3(.75,.76,.77),n2*.5+n3*.5),S.y*.6); // broken by plough and shovel: lumps, blue in the depth between them
  float soot=smoothstep(.95,.25,n2*.45+n3*.35+n1*.2+(1.-S.z)*.62-.06); c=mix(c,mix(vec3(.105,.098,.088),vec3(.23,.22,.205),n3),soot*S.z*.92); // sand, salt and soot stay on top as it melts
  return mix(c,c*vec3(.74,.75,.77),S.w); }`;

// ---- the same in numbers, without the small unevenness
const S1 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Metres of snow at a place nobody has stepped on. F: [dug free, corner heap, shade, roof]; pack and plow: PACK's vectors. */
export function lie(kd, pd, gr, F, pack = PACK.uPack.value, plow = PACK.uPlow.value) {
  const d = mix(pack.x, pack.y, F[2]), lawn = S1(0.4, 0.6, gr) * S1(-0.12, 0.16, pd); let h = d * 1.03; if (F[3] > 0.5) return 0;
  if (lawn < 1 && kd > -0.2) { const path = S1(0.4, 0.6, gr), at = path > 0.5 ? -pd : kd, done = S1(8, 9.2, plow.x), way = S1(1, 1.2, path ? 9 : at) * (path ? 1 : S1(4.7, 4.5, at)), soft = h * mix(1, 0.5, S1(0.7, 1.3, at)); h = mix(mix(soft, mix(h, 0, way), done), h, lawn); if (F[0] > 0.5) h = 0; }
  if (kd < -0.02) h = 0; const r = Math.max(plow.y * 0.9 * (1 - F[0]) - Math.abs(kd + 0.1) * 0.8, F[1] * Math.min(1.7, plow.y * 5.5)); return Math.max(0, h, kd <= 1.6 ? r : 0);
}
/** From high above one sees the mean and not the grain: how the ways that the shovels have cleared look there, linear, and how much of the pavement under them that covers. The street (glsl.js) and the map from above (fromAbove) both ask here. */
export const ABOVE = { way: [0.55, 0.56, 0.58], share: 0.72 };
const HASH = (i) => { let h = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }, SPOTS = Array.from({ length: 160 }, (_, i) => Array.from({ length: 5 }, (_, k) => { if (k > 3) return HASH(i * 41 + 7) * 3.3 - 1.65; const o = i * 41 + k * 6 + 11, u = S1(0, 1, HASH(o + 4)), v = S1(0, 1, HASH(o + 5)); return mix(mix(HASH(o), HASH(o + 1), u), mix(HASH(o + 2), HASH(o + 3), u), v); }));
/** The streets for the map from above, after the same rule as the ground on foot. N: the ground as forecast.js tells it (sun, shade, since, bank).
 *  → way 0..1 how many of the houses have shovelled their sidewalk; rags 0..1 how much of the roadway lies under trodden snow, tone its colour (linear), soak 0..1 how much of the rest is dark with melt water; bloom 0..1 how much is pale with dried salt; ridge 0..1 the bank of the ploughs along the kerb. */
export function fromAbove({ sun = 0, shade = 0, since = 999, bank = 0, salt = 0, wet = 0 }) {
  const d0 = (sun + shade) / 2, o = { way: 0, rags: 0, tone: [0.5, 0.5, 0.5], soak: 0, bloom: 0.2 * salt * (1 - wet), ridge: S1(0.03, 0.22, bank) }; if (d0 < 0.002) return o; const tone = [0, 0, 0], n = SPOTS.length; let rags = 0, soak = 0, way = 0;
  for (const [s1, s2, s3, s4, la] of SPOTS) { // the lines of the roadway in glsl.js, one by one
    const n1 = s1 * 0.55 + s2 * 0.45, ed = Math.abs(Math.abs(la) - 0.8) + (s3 * 0.6 + s4 * 0.4 - 0.5) * 0.26 + (s2 - 0.5) * 0.16, track = mix(0.35 + 0.5 * s2, 1 - S1(0.15, 0.4, ed), 0.8), late = S1(1 + 2 * s1, 1.8 + 2 * s1, since), lay = S1(0.006, 0.05, d0 + (n1 - 0.5) * 0.02) * mix(1, 0.55 * S1(0.45, 0.75, n1) * S1(0.02, 0.09, d0), late);
    const sl = lay * (1 - track) * S1(0.34, 0.6, n1 * 0.4 + s3 * 0.34 + s4 * 0.26 + Math.min(d0, 0.12) * 1.6 - 0.05 + 0.2 * late * (track - 0.6)), a = S1(0.3, 0.78, s2 * 0.3 + s3 * 0.4 + s4 * 0.3), w = S1(0.04, 0.12, d0) * (1 - late) * (1 - track) * 0.8, G = [0.205, 0.195, 0.178], C = [0.6, 0.61, 0.63], D = [0.8, 0.82, 0.85]; for (let k = 0; k < 3; k++) tone[k] += sl * mix(mix(G[k], 0.52, a), mix(C[k], D[k], s3), w); rags += sl; soak += lay * (1 - sl);
    way += S1(4 + 10 * HASH(Math.round(la * 1e4)) ** 2, 5.2 + 10 * HASH(Math.round(la * 1e4)) ** 2, since); }
  o.way = (way / n) * S1(0.006, 0.035, d0); if (rags > 1e-4) for (let k = 0; k < 3; k++) o.tone[k] = tone[k] / rags; o.rags = (rags / n) * 0.94; o.soak = soak / n; return o;
}
/** How far a sole or a tyre sinks: snow is pressed until it weighs 450 kg/m3. depth in metres, age 0..1 as PACK has it. */
export const sink = (depth, age) => depth * (1 - Math.min(1, (90 + 260 * age) / 450));
