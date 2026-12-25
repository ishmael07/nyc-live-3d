// The film: how the light of a frame becomes a picture. Three steps, the way a good camera works:
// 1. EVEN: a small picture of how bright each part of the view is, which follows edges (guided filter: He, Sun, Tang 2010). With it sky and shade are drawn towards each other without halos, and what is small keeps its contrast.
// 2. EYE: the opening. It tries openings until the developed picture has the brightness a photo of this hour has, looking mostly at what the player looks at, and moves there calmly.
// 3. The print: one table of colours (curve, colour, tint of the hour), worked out here in plain numbers, so that tests develop with the very same film. The picture reads it once per pixel, on every device.
// Curve: T. Lottes, "Advanced techniques and optimization of HDR color pipelines", GDC 2016, public formula; layers that bleed into each other as in AgX (T. Sobotka); own numbers.
import * as THREE from 'three';
import { GLSL_CLOUD_AT } from './clouds.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LUT = 33, SHAPE = 200, REACH = 24; const SPAN = Math.log2(1 + SHAPE * REACH); // light 0..24 (0.18 = middle grey) lies on the table in steps that are even to the eye
export const shaped = (x) => Math.log2(1 + SHAPE * clamp(x, 0, REACH)) / SPAN, light = (u) => (2 ** (u * SPAN) - 1) / SHAPE;
/** x^a/(x^(a d) b + c): a = contrast, d = how long the shoulder is, mid = where middle grey comes out, top = the light that turns pure white. Kept as a table over the root of the light: 36000 colours go through it. */
export function curve(a, d, mid, top) {
  const m = 0.18, ma = m ** a, mad = m ** (a * d), h = top ** a, hd = top ** (a * d), k = (hd - mad) * mid, b = (-ma + h * mid) / k, c = (hd * ma - h * mad * mid) / k, N = 1500, T = new Float64Array(N + 2), S = N / Math.sqrt(top); for (let i = 0; i <= N + 1; i++) { const z = Math.min((i / S) ** 2, top) ** a; T[i] = z / (z ** d * b + c); }
  return (x) => { if (!(x > 0)) return 0; if (x >= top) return 1; const u = Math.sqrt(x) * S, i = u | 0; return T[i] + (T[i + 1] - T[i]) * (u - i); };
}
/** The print for a moment: 0..1 each. */
export function printOf({ night = 0, golden = 0, cloud = 0, inside = 0 } = {}) {
  const day = 1 - night, dull = step(0.5, 0.95, cloud) * day, low = golden * day * (1 - dull), of = (d, g, o, n, i) => mix(mix(d + (g - d) * low + (o - d) * dull, n, night), i, inside);
  return { a: of(1.72, 1.66, 1.62, 1.62, 1.5), d: of(0.975, 0.97, 0.975, 0.965, 0.97), mid: of(0.18, 0.178, 0.18, 0.17, 0.18), top: of(5.5, 7, 5, 9, 7), bleed: of(0.11, 0.13, 0.10, 0.08, 0.12), back: of(0.085, 0.10, 0.085, 0.083, 0.09), keep: of(0.35, 0.45, 0.35, 0.52, 0.4), life: of(0.42, 0.34, 0.45, 0.9, 0.25), grey: of(0.74, 0.8, 0.8, 0.97, 0.9), warm: of(0.012, 0.035, 0, 0.012, 0), cool: of(0.014, 0.022, 0.006, 0.02, 0), black: of(0.0016, 0.0018, 0.002, 0.0012, 0.0014), sky: of(0.17, 0.12, 0.17, -0.22, 0) };
}
/** What the eye aims at in this light. V: how far lights and shade are drawn towards each other (EVENING); goal: how bright the finished picture shall be, 0..1, as measured on photos of the same hour; open: the opening for a sunny street, say: how much that counts, room: how many stops the picture may be darker than that; lo, hi: smallest and largest opening. */
export function eyeOf({ night = 0, golden = 0, inside = false, rain = 0, white = 0, fog = 0, boost = 1, open = 3, square = 0 } = {}, o = { V: [0, 0, 0, 0] }) {
  const n = inside ? 0 : night ** 1.5, by = (d, k, i) => (inside ? i : mix(d, k, n)); o.V[0] = by(0.21, 0.22, 0.25); o.V[1] = by(0.18, 0.1, 0.12); o.V[2] = 0.14; o.V[3] = by(0.22, 0.25, 0.25);
  o.goal = (inside ? 0.42 : mix(0.53 - 0.02 * golden + 0.03 * white - 0.03 * rain + 0.02 * fog, 0.21 + 0.03 * white, night ** 2.2)) * (boost > 1 ? 1.12 : boost); o.lo = 0.3 * 0.35 ** n; o.hi = inside ? 5 : 64 * (8 / 64) ** n; o.open = inside ? 2 : 2 ** mix(Math.log2(open), Math.log2(1.6), n); o.say = by(0.08, 0.25, 0); o.room = by(1.3 + 10 * n * (1 - n), 2.8, 4); /* at dusk the lamps burn while the sky says it is dark: there the eye may close further */ o.dusk = n;
  if (square > 0) { const k = square * n; o.goal += 0.06 * k; o.lo *= 0.3 ** k; o.room += 2 * k; } return o; // among great screens the eye closes by up to two stops more, and photos of the square are brighter than those of other streets at night: 76 to 104 of 255 in the mean
}
const WR = 0.2126, WG = 0.7152, WB = 0.0722, SRGB = Float64Array.from({ length: 1202 }, (_, i) => { const v = (i / 1200) ** 2; return v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; }), shown = (v) => { if (!(v > 0)) return 0; if (v >= 0.99999) return 1; const u = Math.sqrt(v) * 1200, i = u | 0; return SRGB[i] + (SRGB[i + 1] - SRGB[i]) * (u - i); };
/** One colour through the film. r, g, b: light after opening and white balance (0.18 = middle grey); p: printOf(); f: curve() of p. Writes sRGB 0..1 into o. */
export function develop(r, g, b, p, f, o) {
  const s = p.bleed, li = 0.28 * r + 0.57 * g + 0.15 * b, k = 1 / (1 - p.back); let R = f(mix(r, li, s)), G = f(mix(g, li, s)), B = f(mix(b, li, s)), l = WR * R + WG * G + WB * B; R = (R - l * p.back) * k; G = (G - l * p.back) * k; B = (B - l * p.back) * k; // each layer by itself: strong light turns white, as on film
  { const top = Math.max(r, g, b), n = mix(top, WR * r + WG * g + WB * b, 0.4); if (n > 1e-6) { const q = f(n), z = q / n, w = step(0.45, 1.05, q); const x = mix(r * z, q, w), y = mix(g * z, q, w), v = mix(b * z, q, w), t = Math.max(x, y, v), u = t > 1 ? (t - 1) / Math.max(t - q, 1e-4) : 0; R = mix(R, mix(x, q, u), p.keep); G = mix(G, mix(y, q, u), p.keep); B = mix(B, mix(v, q, u), p.keep); } } // a share that keeps its hue, so that a low sun is not yellow and a blue sign not violet
  R = Math.max(R, 0); G = Math.max(G, 0); B = Math.max(B, 0);
  // colour: the contrast of the curve would tint asphalt and concrete in the shade, so what is nearly grey is held back; brick, paint and coats come alive, what is loud already gains nothing, skin little (Oklab, B. Ottosson 2020, public domain)
  { const L0 = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), M0 = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), S0 = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B), L = 0.2104542553 * L0 + 0.7936177850 * M0 - 0.0040720468 * S0; let a = 1.9779984951 * L0 - 2.4285922050 * M0 + 0.4505937099 * S0, c = 0.0259040371 * L0 + 0.7827717662 * M0 - 0.8086757660 * S0; const C = Math.sqrt(a * a + c * c), skin = step(0.87, 0.985, (a * 0.5817 + c * 0.8134) / Math.max(C, 1e-6)) * step(0.02, 0.05, C) * (1 - step(0.11, 0.16, C)), e = mix(p.grey, 1, Math.max(step(0.01, 0.05, C), step(0.62, 0.86, L))) + p.life * step(0.025, 0.07, C) * (1 - step(0.10, 0.24, C)) * (1 - 0.55 * skin); a *= e; c *= e;
    { const sky = step(0.6, 0.98, -(a * 0.208 + c * 0.978) / Math.max(C * e, 1e-6)) * step(0, 0.04, C) * (1 - step(0.12, 0.26, C)), t = 0.13 * sky, m = 1 + p.sky * sky, u = a + c * t, v = c - a * t; a = u * m; c = v * m; } // the blue of the sky lies a little nearer to cyan on photos than its light does (hue 211, not 217: 40 photos of the city)
    let x = L + 0.3963377774 * a + 0.2158037573 * c, y = L - 0.1055613458 * a - 0.0638541728 * c, z = L - 0.0894841775 * a - 1.2914855480 * c; x *= x * x; y *= y * y; z *= z * z; R = 4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z; G = -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z; B = -0.0041960863 * x - 0.7034186147 * y + 1.7076147010 * z; }
  l = WR * R + WG * G + WB * B; const hi = l * (1 - l) * 4 * step(0.12, 0.6, l), sh = (1 - step(0.0, 0.16, l)); R *= 1 + p.warm * hi - p.cool * sh; B *= 1 - p.warm * hi + p.cool * sh; // the print: lights a breath warmer, shadows a breath cooler
  const top = Math.max(R, G, B); if (top > 1) { const u = (top - 1) / Math.max(top - Math.min(l, 1), 1e-4); R = mix(R, l, u); G = mix(G, l, u); B = mix(B, l, u); } const bot = Math.min(R, G, B); if (bot < 0) { const u = -bot / Math.max(l - bot, 1e-6); R = mix(R, l, u); G = mix(G, l, u); B = mix(B, l, u); }
  const k0 = p.black, k1 = 1 - k0; o[0] = shown(k0 + R * k1); o[1] = shown(k0 + G * k1); o[2] = shown(k0 + B * k1); return o;
}
/** Fills slices from..to of the table (blue is the third axis). */
export function fill(data, p, from = 0, to = LUT) { const f = curve(p.a, p.d, p.mid, p.top), o = [0, 0, 0], X = fill.x ||= Float64Array.from({ length: LUT }, (_, i) => light(i / (LUT - 1))); for (let k = from; k < to; k++) for (let j = 0; j < LUT; j++) for (let i = 0; i < LUT; i++) { develop(X[i], X[j], X[k], p, f, o); const q = ((k * LUT + j) * LUT + i) * 4; data[q] = o[0] * 255 + 0.5; data[q + 1] = o[1] * 255 + 0.5; data[q + 2] = o[2] * 255 + 0.5; data[q + 3] = 255; } return data; }

/** Keeps the table for the light of the moment. Another hour or weather is worked out a few slices per frame and put in place when it is complete, so no frame has to wait for it. */
export function createFilm() {
  const bytes = () => new Uint8Array(LUT ** 3 * 4), tex = new THREE.Data3DTexture(fill(bytes(), printOf()), LUT, LUT, LUT), keys = ['night', 'golden', 'cloud', 'inside']; tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping; tex.unpackAlignment = 4; tex.needsUpdate = true;
  let has = { night: 0, golden: 0, cloud: 0, inside: 0 }, next = null, back = bytes(), at = 0;
  return { tex, get busy() { return !!next; }, /** now: 0..1 each, see printOf(); all: at once, for the first picture of a new place. */ set(now, all = false) {
    if (!next) { let far = 0; for (const k of keys) far = Math.max(far, Math.abs((now[k] || 0) - has[k])); if (far < 0.015) return; next = { night: now.night || 0, golden: now.golden || 0, cloud: now.cloud || 0, inside: now.inside || 0 }; next.p = printOf(next); at = 0; } else if (all) { for (const k of keys) next[k] = now[k] || 0; next.p = printOf(next); at = 0; }
    const to = all ? LUT : Math.min(LUT, at + 2); fill(back, next.p, at, to); at = to; if (at < LUT) return; const d = tex.image.data; tex.image.data = back; back = d; tex.needsUpdate = true; has = next; next = null;
  }, dispose() { tex.dispose(); } };
}

// ------------------------------------------------------------------ on the card
export const DEC = 'vec3 dec(vec3 c){ c*=c; return c/max(1.-max(c.r,max(c.g,c.b)),.004); }'; // the past frames keep light as sqrt(c/(1+max)): upscale.js
const LUM = 'float lg(vec3 c){ return clamp(log2(dot(c,vec3(.25,.6,.15))+1e-5),-12.,8.); }';
/** How bright the surroundings are, as a line through every spot: brightness of the surroundings = r * own brightness + g (log2). Where little changes r is small, across an edge it is near one, so the edge stays where it is. */
export const EVEN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; ${LUM}
void main(){ float s=0., v=0., w=0.; for(int i=0;i<24;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/24.); vec2 o=vec2(cos(a),sin(a))*r*7.; float k=exp(-r*r*1.6), l=lg(texture2D(t,vUv+o*uPx).rgb); s+=l*k; v+=l*l*k; w+=k; } s/=w; v=max(v/w-s*s,0.); float a=v/(v+.45); gl_FragColor=vec4(a,(1.-a)*s,s,1.); }`;
export const SOFT = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<16;i++){ float a=float(i)*2.39996+.6, r=sqrt((float(i)+.5)/16.), k=exp(-r*r*1.4); s+=texture2D(t,vUv+vec2(cos(a),sin(a))*r*4.6*uPx).rgb*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`;
/** Stops by which a part of the picture is taken back or lifted, m = how many stops its surroundings lie above middle grey. uV: share of the lights, of the shade, small contrast, share of what is far too bright. */
const EVENING = 'float ev(float m){ float a=m-.6, b=-m-.6, c=m-2.6; return -uV.x*.5*(a+sqrt(a*a+.5))-uV.w*.5*(c+sqrt(c*c+1.))+uV.y*.5*(b+sqrt(b*b+.5)); }';
/** The eye. uK: speed (1 = at once), how bright the finished picture shall be (0..1), smallest and largest opening. uA: the opening for this light whatever stands in the picture, its say, room for darker and brighter than that (stops), how bright screens and lamps stand on the picture.
 *  uSun: where the sun stands on the picture, how strong its glare is (0: none), what is known of it when it stands beside the picture. Out: r = opening, g = brightness of the middle (log2), b = the last of uA, a = how much of the sun is free, calmed over a few frames, so that twigs make it glitter and not flash. */
export const EYE = `uniform sampler2D t, tO, tDepth; uniform vec4 uK, uA, uV, uSun; uniform vec2 uDisc; uniform vec3 uSunV; ${GLSL_CLOUD_AT} ${LUM} ${EVENING}
void main(){ float v[96], k[96], s=0., w=0.; for(int j=0;j<8;j++) for(int i=0;i<12;i++){ int n=j*12+i; vec2 q=(vec2(float(i),float(j))+.5)/vec2(12.,8.); k[n]=1.-.72*smoothstep(.12,.62,length((q-vec2(.5,.42))*vec2(.95,1.15))); v[n]=lg(texture2D(t,q).rgb); s+=k[n]*v[n]; w+=k[n]; } s/=w;
  float lo=log2(uK.z), hi=log2(uK.w); for(int g=0;g<9;g++){ float e=(lo+hi)*.5, b=0.; for(int n=0;n<96;n++){ float m=v[n]+e+2.474; m+=ev(m); b+=k[n]/(1.+exp(.17-m*(.80+.028*m))); } if(b/w<uK.y) lo=e; else hi=e; } // 2.474: middle grey is 0.18; the fraction is what the print makes of m stops
  float want=(lo+hi)*.5, at=log2(uA.x); want=clamp(mix(want,at,uA.y),at-uA.z,at+9.); vec4 o=texture2D(tO,vec2(.5)); bool now=uK.x>=1.||o.r<=0.; float is=log2(max(o.r,1e-4)); if(uK.x>1.5&&o.r>0.) want=clamp(is,want-1.2,want+1.2); /* out of a door: the first look is a little too bright or too dark */ float d=want-is, far=smoothstep(.06,.5,abs(d)); // small changes are left alone: walking past a white van must not make the street breathe
  float f=0.; if(uSun.z>0.){ float c=0.; for(int i=0;i<16;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/16.); vec2 q=uSun.xy+vec2(cos(a),sin(a))*r*uDisc; if(min(q.x,q.y)>0.&&max(q.x,q.y)<1.){ f+=step(.9999999,texture2D(tDepth,q).r); c+=1.; } } f=mix(uSun.w,f/max(c,1.),c/16.)*(1.-clAt(uSunV).a); }
  gl_FragColor=vec4(exp2(now?want:is+d*min((1.-pow(1.-min(uK.x,1.),d<0.?1.5:.6))*far,1.)),now?s:mix(o.g,s,uK.x),uA.w,now?f:mix(o.a,f,min(uK.x*5.,1.))); }`;
/** What the lens does when the sun shines into it: a veil that falls off with the square of the angle (the glare formula of the CIE, a good lens has about a third of what an eye has), faint rays, and three weak reflections of the aperture across the middle. All of it is light and lies under the film. */
const LENS = `vec3 lens(vec2 uv,float free){ vec2 k=vec2(uK.z,uK.w)*2., p=(uv-uSun.xy)*k; float r2=dot(p,p), r=sqrt(r2), a=atan(p.y,p.x), v=.00010/(r2+.00016)+.0007/(r+.05)*exp(-r*2.2);
  float st=pow(.5+.5*cos(a*7.+.7),24.)+.7*pow(.5+.5*cos(a*5.-1.3),40.)+.5*pow(.5+.5*cos(a*9.+2.1),60.); v+=.0019*st*exp(-r*9.)/(r+.03); vec3 c=uSunC*v; vec2 m=uSun.xy-.5; float on=smoothstep(.75,.45,max(abs(m.x),abs(m.y)));
  if(on>0.) for(int i=0;i<3;i++){ float g=i==0?.42:i==1?.95:1.6, R=i==0?.035:i==1?.10:.055; float q=length((uv-(.5-m*g))*k)/R; c+=uSunC*(i==0?vec3(.5,1.,.8):i==1?vec3(1.,.72,.45):vec3(.55,.7,1.))*(.00055*on)*smoothstep(1.,.86,q)*(.45+.55*q*q); } return c*free; }`;
/** Rain on the lens. The drops lie far out of focus: soft discs in which the blurred picture stands upside down, brighter towards the rim that catches the sky. They dry within seconds, the heavy ones creep down first. xy: how far to look aside, z: how much of the drop. */
const DROPS = `vec4 h4(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec3 drops(vec2 uv,float asp,float t,float k){ vec3 r=vec3(0.); for(int l=0;l<2;l++){ vec2 g=vec2(uv.x*asp,uv.y)*(l==0?3.1:6.7)+float(l)*17.3, c=floor(g); vec4 h=h4(c+float(l)*41.); float T=t*(.05+.05*h.z)+h.x*7., age=fract(T); vec4 e=h4(c+floor(T)*vec2(3.7,9.1)+float(l)*41.); if(e.w>k*(l==0?.07:.24)) continue;
  float R=(l==0?.15:.12)*(.5+e.z), big=step(.62,e.z); vec2 f=g-c-vec2(mix(.27,.73,e.x),mix(.45,.75,e.y)-big*.3*age*age); f.y*=1.-.22*big; float q=length(f)/R; if(q>=1.) continue; float a=smoothstep(1.,.66,q)*smoothstep(0.,.015,age)*smoothstep(1.,.5,age); if(a>r.z) r=vec3(-f/R*vec2(1./asp,1.)*(.08+.15*q*q),a); } return r; }`;
/** uP: glow, sharpen, time, vignette; uV: see EVENING; uD: focus distance, blur strength, how bright a glow can be on the screen, rain on the lens. */
export const LAST = /* glsl */ `varying vec2 vUv; uniform sampler2D t,tB,tE,tG,tDepth,tM; uniform highp sampler3D tF; uniform vec2 uPx; uniform vec4 uP,uV,uD,uK,uSun; uniform vec3 uWB,uSunC; uniform float uTime; ${DEC} ${LUM} ${EVENING}
${LENS}
${DROPS}
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
void main(){ vec3 e=texture2D(t,vUv).rgb, a=texture2D(t,vUv+vec2(uPx.x,0.)).rgb, b=texture2D(t,vUv-vec2(uPx.x,0.)).rgb, c=texture2D(t,vUv+vec2(0.,uPx.y)).rgb, d=texture2D(t,vUv-vec2(0.,uPx.y)).rgb;
  vec3 mn=min(min(min(a,b),min(c,d)),e), mx=max(max(max(a,b),max(c,d)),e), w=-sqrt(clamp(min(mn,1.-mx)/max(mx,.001),0.,1.))*uP.y; e=clamp((e+(a+b+c+d)*w)/(1.+4.*w),0.,.998); // contrast-adaptive sharpening (after AMD's CAS): the neighbours count against the pixel, least where it is nearly black or white already, so that no rims appear
  vec3 x=dec(e);
  { vec2 mv=texture2D(tM,vUv).xy*.5; float L=length(mv/uPx); if(L>5.){ // what rushes by is smeared as on film: past frames cannot help there and it would look torn
    vec2 st=mv*min(.34,26./L)*smoothstep(5.,11.,L); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uP.z*17.,vec2(.06711056,.00583715))))-.5, k=1.; vec3 s=x; for(int i=-6;i<=6;i++){ if(i==0) continue; vec2 q=vUv+st*(float(i)+j)/6.5; vec2 o=texture2D(tM,q).xy*.5-mv; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||length(o/uPx)>L*.4) continue; s+=dec(texture2D(t,q).rgb); k+=1.; } x=s/k; } }
  if(uD.y>0.){ float z=lin(texture2D(tDepth,vUv).r), r=clamp(abs(z-uD.x)/max(z,.3)*uD.y,0.,1.)*9.; if(r>.7){ vec3 s=x; float k=1.; for(int i=0;i<22;i++){ float g=float(i)*2.39996, q=sqrt((float(i)+.5)/22.)*r; vec3 y=dec(texture2D(t,vUv+vec2(cos(g),sin(g))*q*uPx*1.6).rgb); float m=1.+max(max(y.r,y.g),y.b); s+=y*m; k+=m; } x=s/k; } }
  if(uD.w>0.){ vec3 o=drops(vUv,uPx.y/uPx.x,uTime,uD.w); if(o.z>0.) x=mix(x,texture2D(tB,vUv+o.xy).rgb*(1.+.6*max(-o.y,0.)),o.z*.5); }
  vec4 ee=texture2D(tE,vec2(.5)); float ex=ee.r, own=lg(x); vec2 ab=texture2D(tG,vUv).rg; float bs=ab.x*own+ab.y; // brightness of the surroundings
  vec3 gl=texture2D(tB,vUv).rgb*ex; float gm=max(gl.r,max(gl.g,gl.b)); x+=gl*(uP.x*gm/((gm+3.)*(1.+gm/uD.z)*max(ex,1e-3))); // only what is really bright glows: a white sky lays no veil over the street
  if(uSun.z>0.&&ee.a>.002) x+=lens(vUv,ee.a);
  vec2 q=vUv-.5; x*=uWB*ex*exp2(ev(bs+log2(ex)+2.474)+uV.z*clamp(own-bs,-2.,2.))*(1.-uP.w*dot(q,q));
  x=texture(tF,log2(1.+${SHAPE}.*min(x,vec3(${REACH}.)))*${((LUT - 1) / LUT / SPAN).toFixed(7)}+${(0.5 / LUT).toFixed(7)}).rgb; // the print
  float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+uP.z*61.,vec2(.06711056,.00583715)))); gl_FragColor=vec4(x+(g-.5)*.008,1.); }`;
