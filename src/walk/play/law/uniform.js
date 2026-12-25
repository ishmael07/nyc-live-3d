// People on duty: what police officers, paramedics and firefighters wear. No signs of any real service: plain words, a shield and stripes.
// Used by src/walk/people: cast.js (looks and colours), shape.js (hats, away from the main thread) and skin.js (what is sewn and printed on).
const { abs, hypot, sin, cos, atan2, max, min } = Math;
/** The kind of cloth that tells the shader about the uniform, see DUTY_GLSL. */
export const CLOTH = { police: 6.2, medic: 6.3, fire: 6.4 };
const M = (duty, hair, o = {}) => ({ top: 'jacket', bottom: 'slacks', shoes: 'boot', hair, duty, ...o });
export const DUTY = [M('police', 'crop', { hat: 'cap', form: 'patrol' }), M('police', 'bun', { female: 1, hat: 'cap', form: 'patrol' }), M('medic', 'short'), M('medic', 'tail', { female: 1 }), M('fire', 'crop', { hat: 'cap', form: 'helmet', wide: 1 })];
/** Chooses somebody on duty: pass it as `look` to play.cast.add(). */
export const onDuty = (duty, female = null) => Object.assign((l) => l.duty === duty && (female == null || !!l.female === female), { duty });
/** The colours of a uniform over what the season would have given: see colours() in people/cast.js. */
export function uniform(l, rows) {
  const k = CLOTH[l.duty], [top, legs, hat, shirt] = { police: ['#151b2b', '#131724', '#121724', '#1b2336'], medic: ['#141a26', '#12151d', '#141a26', '#e2e4e6'], fire: ['#191816', '#191816', '#17120f', '#23262d'] }[l.duty];
  rows[2] = [top, k]; rows[3] = [legs, k]; rows[4] = ['#0e0d0d', 3]; rows[5] = ['#0b0b0b']; rows[6] = [hat, k]; rows[7] = [shirt]; return rows;
}
const clampN = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
/** A thin brim around the head as two skins: a0..a1 the part of the circle, out(a) how wide, drop(a) how far it falls. */
function brim(n, m, a0, a1, rim, out, drop) {
  const pos = [], nor = [], idx = [], at = (u, v) => { const a = a0 + (a1 - a0) * u, c = cos(a), s = sin(a), w = out(a) * v, x = 0.094 * c - 0.012, y = 0.079 * s; return [x + c * w, y + s * w * 0.86, rim(x) + 0.004 - drop(a) * v * v]; };
  for (const side of [1, -1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m, p = at(u, v), a = at(u + 0.004, v), b = at(u, min(1, v + 0.02)), c = v > 0.98 ? at(u, v - 0.02) : null, e1 = a.map((q, k) => q - p[k]), e2 = c ? p.map((q, k) => q - c[k]) : b.map((q, k) => q - p[k]); let q = clampN([e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]]); if (q[2] < 0) q = q.map((k) => -k); q = q.map((k) => k * side); pos.push(...p.map((k, z) => k + q[z] * 0.0018 * (v > 0.98 ? 0.4 : 1))); nor.push(...q);
    if (i < n && j < m) { const o = (side > 0 ? 0 : (n + 1) * (m + 1)) + i * (m + 1) + j, A = o + 1, C = o + m + 1, D = C + 1; if (side > 0) idx.push(o, A, C, A, D, C); else idx.push(o, C, A, A, C, D); } }
  return { pos, nor, idx };
}
/** The hats of shape.js: the police cap with eight corners and a short stiff visor, and the leather helmet of the firefighters with its long brim behind. Coordinates from the middle of the head (HX, HZ), metres. */
export function dutyHat(out, look, { HX, HZ, skull, ell, smin, smax, mat, seed, skin, fine }) {
  const helmet = look.form === 'helmet', rim = helmet ? (x) => 0.026 + x * 0.05 : (x) => 0.030 + (x - 0.03) * 0.10, n = fine ? 1 : 0.6, raw = (b) => { for (let i = 0; i < b.pos.length; i += 3) { b.pos[i] += HX; b.pos[i + 2] += HZ; } out.push({ mat, raw: { ...b, seed }, skin }); };
  if (helmet) {
    out.push({ mat, seed, box: [-0.15, -0.12, 1.66, 0.135, 0.12, 1.85], fine: 1.5, skin, sdf: (X, Y, Z) => { const x = X - HX, z = Z - HZ, a = atan2(Y, x + 0.012), r = hypot(x + 0.012, Y); let d = ell(x + 0.012, Y, z - 0.034, 0.110, 0.094, 0.104); if (abs(d) < 0.015) d -= 0.0035 * Math.pow(abs(cos(a * 4)), 24) * min(1, r * 22); const plate = max(abs(x - 0.098 + (z - 0.08) * 0.35) - 0.0055, abs(Y) - 0.034 + max(0, z - 0.11) * 0.6, abs(z - 0.088) - 0.05); return min(smax(d, rim(x) - z, 0.004), plate); } });
    raw(brim(Math.round(40 * n), 3, -Math.PI, Math.PI, rim, (a) => 0.034 + 0.018 * max(0, cos(a)) + 0.068 * Math.pow(max(0, -cos(a)), 1.6), (a) => 0.010 + 0.034 * Math.pow(max(0, -cos(a)), 2)));
  } else {
    out.push({ mat, seed, box: [-0.145, -0.125, 1.66, 0.125, 0.125, 1.83], fine: 1.35, skin, sdf: (X, Y, Z) => { const x = X - HX, z = Z - HZ, a = atan2(Y * 1.1, x + 0.010), r = hypot(x + 0.010, Y * 1.12), zc = 0.094 + x * 0.13, R = 0.112 + 0.0035 * cos(a * 8) - max(0, zc - z) * 0.55, band = smax(skull(x, Y, z) - 0.0125, z - rim(x) - 0.052, 0.004), top = smax(r - R, abs(z - zc) - 0.0135, 0.012); return smax(smin(band, top, 0.014), rim(x) - z, 0.003); } });
    raw(brim(Math.round(20 * n), 4, -1.02, 1.02, rim, (a) => 0.056 * Math.pow(max(0, cos(a * 1.54)), 0.6), (a) => 0.022 + 0.012 * sin(a) * sin(a)));
  }
}
/** What is on the cloth: shield, name, patches, belt and the word on the back; stripes that throw light back. p in the frame of the body: x ahead, y to its left, z up. */
export const DUTY_GLSL = `
float seg7(vec2 q,int b,float w){ vec2 a=abs(q); float d=9.; // letters made of bars, one unit high
  if((b&1)>0) d=min(d,max(a.x-.3,abs(q.y-.5+w)-w)); if((b&2)>0) d=min(d,max(a.x-.3,abs(q.y)-w)); if((b&4)>0) d=min(d,max(a.x-.3,abs(q.y+.5-w)-w));
  if((b&8)>0) d=min(d,max(abs(q.x+.3-w)-w,abs(q.y-.25)-.25)); if((b&16)>0) d=min(d,max(abs(q.x+.3-w)-w,abs(q.y+.25)-.25)); if((b&32)>0) d=min(d,max(abs(q.x-.3+w)-w,abs(q.y-.25)-.25)); if((b&64)>0) d=min(d,max(abs(q.x-.3+w)-w,abs(q.y+.25)-.25));
  if((b&128)>0) d=min(d,max(abs(q.x-.02+q.y*.46)-w,abs(q.y+.25)-.25)); if((b&256)>0) d=min(d,max(a.x-w,abs(q.y-.12)-.38)); return d; }
int glyph(int w,int i){ if(w==0) return i==0?59:i==1?125:i==2?28:i==3?24:i==4?29:31; if(w==1) return i==0?31:i==1?377:79; return i==0?27:i==1?24:i==2?187:31; } // POLICE, EMS, FIRE
float word(vec2 q,int n,int id,float w){ float x=q.x/.82+float(n)*.5,i=floor(x); if(i<0.||i>=float(n)) return 9.; return seg7(vec2((x-i-.5)*.82,q.y),glyph(id,int(i)),w); }
void duty(vec3 p,int m,float k,float px,inout vec3 c){
  bool cop=k<6.25,med=k>6.25&&k<6.35,fire=k>6.35; float a=abs(p.y),arm=m==2?clamp(vQ.z,0.,1.):0.; vec3 q=vec3(p.x+.012,a-.172,p.z-1.392); float t=dot(q.yz,vec2(.3827,-.9239)),o=dot(q.yz,vec2(.9239,.3827)); vec3 lit=vec3(.62,.64,.66),gold=vec3(.60,.47,.20); float e=max(px,.0004);
  #define FILL(d) smoothstep(e,-e,d)
  if(m==2){
    if(arm<.5){
      if(p.x<-.03){ vec2 u=vec2(-p.y,p.z-1.262)/.058; int n=cop?6:med?3:4; float d=word(u,n,cop?0:med?1:2,.085)*.058; c=mix(c,fire?vec3(.66,.60,.12):vec3(.70),FILL(d)); }
      else if(cop&&p.x>.03){ vec2 s=vec2(p.y-.078,p.z-1.305); float d=length(s*vec2(1.25,1.))-.027+.0025*cos(atan(s.y,s.x)*5.+1.57); float f=FILL(d); c=mix(c,vec3(.56,.55,.52)*(.7+.5*step(.4,fract(length(s)*150.))),f); gRough=mix(gRough,.28,f); gSpec=mix(gSpec,1.,f); vec2 b=abs(vec2(p.y+.080,p.z-1.300))-vec2(.026,.0062); c=mix(c,gold,FILL(max(b.x,b.y))); b=abs(vec2(p.y+.112,p.z-1.395))-vec2(.019,.026); float r=FILL(max(b.x,b.y)-.003); c=mix(c,vec3(.012),r); gRough=mix(gRough,.45,r); b=abs(vec2(p.y+.118-.05*(1.395-p.z),p.z-1.22))-vec2(.0035,.15); c=mix(c,vec3(.012),FILL(max(b.x,b.y))); }
      if(!fire){ float b=FILL(abs(p.z-.958)-.023); c=mix(c,vec3(.016,.015,.015),b); gRough=mix(gRough,.42,b); vec2 u=abs(vec2(p.y,p.z-.958))-vec2(.026,.018); c=mix(c,cop?vec3(.42,.42,.42):vec3(.05),FILL(max(u.x,u.y))*step(.03,p.x)); if(cop){ float an=atan(p.y,p.x+.01),w=step(.55,fract(an*2.4+.2))*step(.3,abs(sin(an))); float bag=FILL(abs(p.z-.945)-.045)*w; c=mix(c,vec3(.014)*(1.+.8*step(p.z,.985)),bag*.95); } }
      float sg=med?FILL(abs(p.z-1.135)-.024):fire?max(FILL(abs(p.z-1.36)-.036)*step(-.03,p.x),FILL(abs(p.z-1.045)-.036)):0.; vec3 band=med?vec3(.66,.68,.70):mix(vec3(.62,.70,.05),vec3(.74),FILL(abs(p.z-(p.z>1.2?1.36:1.045))-.015)); c=mix(c,band,sg); if(sg>.5) gRough=.35; if(med&&p.x>.03){ vec2 s=vec2(p.y-.080,p.z-1.300); float d=9.; for(int i=0;i<3;i++){ float g=float(i)*1.0472,cx=cos(g),sx=sin(g); vec2 r=abs(vec2(s.x*cx+s.y*sx,-s.x*sx+s.y*cx))-vec2(.007,.024); d=min(d,max(r.x,r.y)); } c=mix(c,vec3(.10,.24,.58),FILL(length(s)-.031)); c=mix(c,vec3(.75),FILL(d)); }
    } else { if(!fire&&o>.02){ vec2 s=vec2(q.x,t-.095); float r=length(s*vec2(1.12,1.)); c=mix(c,cop?vec3(.60,.52,.22):vec3(.7),FILL(r-.036)); c=mix(c,cop?vec3(.035,.055,.16):vec3(.10,.22,.50),FILL(r-.032)); c=mix(c,vec3(.62),FILL(abs(abs(s.y)-.012)-.0022)*FILL(r-.022)); } float b=med?FILL(abs(t-.40)-.020):fire?FILL(abs(t-.41)-.034):0.; c=mix(c,med?vec3(.66,.68,.70):mix(vec3(.62,.70,.05),vec3(.74),FILL(abs(t-.41)-.014)),b); }
  } else if(m==3){ if(fire){ float b=FILL(abs(p.z-.235)-.036); c=mix(c,mix(vec3(.62,.70,.05),vec3(.74),FILL(abs(p.z-.235)-.014)),b); } else if(med){ float an=atan(a-.098,p.x); vec2 u=abs(vec2(p.x-.01,p.z-.70))-vec2(.055,.075); c*=1.-.3*line(max(u.x,u.y),.0014,px)*step(.13,a); } }
  else if(m==6){ float z=p.z-1.652; if(cop){ gRough=.62; float b=FILL(abs(z-.050-.10*p.x)-.0016); c=mix(c,vec3(.05,.055,.07),b); vec2 s=vec2(p.y,z-.066); if(p.x>.06){ float d=length(s*vec2(1.15,1.))-.0165+.0015*cos(atan(s.y,s.x)*8.); c=mix(c,vec3(.60,.56,.44),FILL(d)); gRough=mix(gRough,.3,FILL(d)); } if(p.z<1.70&&p.x>.085){ gRough=.22; gSpec=1.; c=vec3(.012); } }
    else { gRough=.40; gSpec=.9; if(p.x>.082&&a<.034&&z>.035){ vec2 s=vec2(p.y,z-.088); c=vec3(.50,.045,.035); float d=max(abs(s.x)-.0265+max(0.,s.y-.02)*.6,abs(s.y)-.041); c=mix(c,vec3(.62,.58,.50),FILL(abs(d)-.0016)); c=mix(c,vec3(.70,.66,.58),FILL(word(vec2(s.x,s.y+.004)/.0135,4,2,.10)*.0135)); } else c=mix(c,vec3(.55,.50,.08),FILL(abs(z-.040)-.006)*step(.03,a)); } }
  #undef FILL
}`;
