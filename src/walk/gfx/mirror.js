// What a window shows of the world outside: the real sky with its clouds, and two rows of houses across the street.
// The panorama of gfx/cube.js is too coarse for flat glass, and it has houses in places where a tower looks into the open sky: glass walls came out as grey smoke.
import * as THREE from 'three';
import { GLSL_SEEN as GLSL_SKY } from './atmo.js'; // the picture of the finished sky, clouds and all

/** Shared by all glass: the table of the sky (the one the dome is painted from), clouds 0..1 (below 0: no table yet) and the time that moves them. */
export const SKY = { tSky: { value: null }, uSkyC: { value: new THREE.Vector2(-1, 0) } };
let dome = null;
/** Finds the sky ball of the picture that `o` stands in and takes over what it shows at the moment. */
export function followSky(o) {
  if (!dome?.tSky.value) { let r = o; while (r.parent) r = r.parent; dome = null; for (const c of r.children) if (c.material?.uniforms?.tSky && c.material.uniforms.uC) dome = c.material.uniforms; }
  const ok = !!dome?.tSky.value; SKY.tSky.value = ok ? dome.tSky.value : null; SKY.uSkyC.value.set(ok ? dome.uC.value.x : -1, ok ? dome.uT.value : 0); return ok;
}
export const GLSL_MIRROR = /* glsl */ `uniform sampler2D tSky; uniform vec2 uSkyC;
#ifdef OUT2_OFF
#define SKO 2
#else
#define SKO 4
#endif
${GLSL_SKY}
vec3 gTw=vec3(1.); float gAbove=0.; // the tint of the house whose pane this is, and how far it is looked at from above as in the map (uHi): set by glassWall() in ../city/material.js, 0 on foot
float gAng=.001; // angle that one pixel sees, set by whoever has glass
/** How much of a pixel w wide around p lies between a and b. */
float bx(float p, float a, float b, float w){ return clamp((min(p+w*.5,b)-max(p-w*.5,a))/w,0.,1.); }
float skH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float skN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(skH(i),skH(i+vec2(1,0)),f.x),mix(skH(i+vec2(0,1)),skH(i+vec2(1,1)),f.x),f.y); }
// the same sky and the same clouds as in sky.js, a little softer
vec3 mirrorSky(vec3 w, vec3 R){ if(uSkyC.x<0.) return envL(w,R,.04); vec3 c=skyAt(vec3(R.xy,max(R.z,.015))); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.2),0.); if(R.z<.02) return c;
  return c; // the picture holds the clouds already; what follows painted flat ones over the table
  vec2 q=(R.xy/(R.z+.09)*1.15+vec2(uSkyC.y*.0035,uSkyC.y*.0012))*1.05; float n=0., a=.5; for(int i=0;i<SKO;i++){ n+=a*skN(q); q=mat2(1.6,1.2,-1.2,1.6)*q+7.3; a*=.5; } n+=a*.9;
  float cov=mix(.68,.20,uSkyC.x), k=smoothstep(cov,cov+.26,n)*smoothstep(.01,.14,R.z); if(k<=0.) return c; float th=smoothstep(cov,cov+.5,n);
  vec3 am=skyAt(vec3(0.,0.,1.))*1.1+.35*skyAt(vec3(R.xy,.12)); return mix(c,am*mix(1.25,.72,th)+uSunE*(.09*(1.-.55*th)*mix(1.,.2,uSkyC.x)+pow(max(dot(R,uSunV),0.),12.)*.08*(1.-th)),k*.92); }
// a row of houses d metres off, as a pane shows it: its colour and how much of it hides what lies behind. tall = usual height, l = width of a house, H = height of the house the pane belongs to
vec4 mirrorRow(vec3 w, vec3 R, vec3 N, vec3 T, float rn, float d, float tall, float l, float H, vec3 E, float night, float key){
  float k=d/rn, px=max(gAng*(k+distance(uEyeW,w)),.01); vec3 h=w+R*k; float s=dot(h,T)+key*3.7, c=floor(s/l), bk=floor(dot(w.xy,N.xy)/40.)+key, r=hash2(vec2(c,bk)), r2=hash2(vec2(bk+7.,c)), r3=hash2(vec2(c+31.,bk*3.)), sl=min(1./rn,5.);
  float top=tall*(.55+1.15*r*r)+3.*r2, cov=clamp((top-h.z)/(px*(1.+sl*abs(R.z)))+.5,0.,1.); if(cov<=0.) return vec4(0.);
  float ps=px*sl, x=s-c*l, m=floor(l/(r3>.7?1.6:2.4)), bw=l/m, fh=3.3+.6*r2, gl=step(.72,r3)*step(24.,tall), fx=fract(x/bw), fy=fract(h.z/fh), aw=ps/bw, ah=px/fh; // brick, stone or, among towers, glass
  float win=mix(bx(fx,.27,.73,min(aw,1.))*bx(fy,.24,.78,min(ah,1.)),bx(fx,.05,.95,min(aw,1.))*bx(fy,.30,.97,min(ah,1.)),gl), far=smoothstep(.5,1.2,max(aw,ah)); win=mix(win,mix(.25,.62,gl),far)*step(3.6,h.z);
  vec3 a=mix(vec3(.21,.105,.075),vec3(.37,.31,.24),smoothstep(.3,.7,r2)); a=mix(a,mix(vec3(.13,.07,.05),vec3(.30,.29,.28),step(.5,r2)),step(.78,r)); a=mix(a,vec3(.10,.105,.11),gl); a*=1.-.22*step(.0,.05-abs(top-.9-h.z)); a*=.88+.24*r3;
  float nl=max(dot(-N,uSunV),0.); vec3 L=E+uSunE*nl*.75*smoothstep(-5.,5.,h.z-(H*.72-d*uSunV.z/max(nl,.06))); vec2 id=vec2(floor(x/bw)+c*31.,floor(h.z/fh)); float hw=hash2(id+key), on=mix(step(hw,.30)*(.25+hw*hw*9.),.16,far)*night;
  vec3 col=mix(a*L,mix(vec3(.05),vec3(.17,.20,.235),gl)*E*1.6+on*mix(vec3(1.,.66,.34),vec3(.95,.9,.8),step(.6,r3))*.6,win)*.3183; return vec4(col,cov); }
// The ground, the parked cars and who walks before the pane: from the panorama, asked for the very place where the ray meets the ground or the row of cars 5 m off, so that they stand where they stand. xyz, w = how much of it hides what lies behind
vec4 mirrorLow(vec3 w, vec3 R, float rn){ float on=smoothstep(46.,24.,distance(w.xy,uEnvP.xy))*step(uEnvP.z,8.); if(on<=0.||R.z>.5) return vec4(0.); float k=5.2/rn, g=R.z<-1e-3?max(w.z-.1,.05)/-R.z:1e3; k=min(k,g); vec3 h=w+R*k; on*=smoothstep(2.3,1.9,h.z); if(on<=0.) return vec4(0.);
  vec3 d=h-uEnvP.xyz; float l=length(d); vec3 c=textureLod(uEnvC,d,clamp(log2(gAng*(k+distance(uEyeW,w))/l)+uEnvP.w+.35,.4,6.)).rgb; c=litAll(c,normalize(d)); if(k==g) c*=mix(.85,1.8,smoothstep(5.,4.4,k*rn))*mix(1.,.6,uSnow); return vec4(c,on*smoothstep(.8,2.2,l)); } // the panorama knows one kind of ground; before a house lies the sidewalk, which is twice as light as the road
float flatDot(vec3 a, vec3 b){ return dot(a.xy,b.xy)/max(length(a.xy)*length(b.xy),1e-4); }
/** Can a row of houses stand before a pane that is seen from d metres away along V? Not if the mirrored ray goes back about the way one looks from: that way is free, or the pane would not be seen. From far off nobody could tell, and there it shows the sky. */
float barred(vec3 R, vec3 V, float d){ return smoothstep(900.,350.,d)*(1.-smoothstep(60.,200.,d)*smoothstep(.72,.90,flatDot(R,V))); }
/** What the pane at w, facing N, mirrors along R. H = height of its house: tall houses stand among tall ones. made = how sure it is that houses stand there at all. */
vec3 mirrored0(vec3 w, vec3 R, vec3 N, float H, float night, float made){
  vec3 c=mirrorSky(w,R); if(uUnder>.5||(made<=0.&&R.z>-.02)) return c; vec3 T=vec3(-N.y,N.x,0.), E=volE(w+N*(H>34.?23.:17.),-N);
  vec3 low=mix(vec3(.12),vec3(.46,.48,.51),uSnow); low=mix(low,mix(vec3(.15,.14,.133),vec3(.32),uSnow),gAbove)*(E+uSunE*max(uSunV.z,0.)*mix(.3,1.,gAbove))*.3183; /* from above it is the roofs and streets of the map, in the whole light of the sun: in the blue of the sky alone every tower was bluer than there */ c=mix(c,low,smoothstep(-.02,-.16,R.z)); if(made<=0.) return c; float rn=max(dot(R,N),.03); // whoever looks down on a tower sees the street and the roofs in its panes, however far away and however free the view is, never the sky
#ifndef OUT2_OFF
  if(H>22.){ vec4 b=mirrorRow(w,R,N,T,rn,96.,clamp(H*.85,24.,130.),23.,H,E,night,11.); c=mix(c,mix(b.rgb,skyAt(vec3(R.xy,.03)),.10),b.a*made); }
#endif
  float D=H>34.?25.:19., k=D/rn; vec4 lo=mirrorLow(w,R,rn); if(w.z+R.z*k<0.) return mix(c,mix(low,lo.rgb,lo.a),made); // the street itself
  vec4 q=mirrorRow(w,R,N,T,rn,D,clamp(H*.5,12.,62.),H>34.?15.:7.6,H,E,night,5.); vec3 h=w+R*k; if(h.z<3.6){ float s=dot(h,T), px=gAng*(k+distance(uEyeW,w))*min(1./rn,5.), x=fract(s/2.53), r=hash2(vec2(floor(s/7.6),3.)), 
    m=smoothstep(.015,.05+px,x)*smoothstep(.985,.95-px,x)*smoothstep(.4,.55,h.z)*smoothstep(2.9,2.75,h.z)*step(.35,r); q.rgb=mix(q.rgb,vec3(.9,.66,.42)*(.45+.7*vno(vec2(s*.9,h.z*1.3)+r*40.))*(.04+.2*night),m*.85); } // its shops
  c=mix(c,q.rgb,q.a*made*smoothstep(900.,120.,k)); return mix(c,lo.rgb,lo.a*made); }
vec3 mirrored(vec3 w, vec3 R, vec3 N, float H, float night, float made){ vec3 c=mirrored0(w,R,N,H,night,made), over=vec3(0.); if(gAbove>0.){ float k=gAbove*(.24-.06*night); float q=mix(.40,1.,night); vec3 l=vec3(.3,.59,.11), s=max(skyAt(vec3(R.xy,max(abs(R.z),.05))),0.); over=mix(vec3(dot(s,l)),s,q)*k*gTw; c=mix(c,mix(vec3(dot(c,l)),c,q)*(1.-k)*mix(.85,1.,night)*gTw,gAbove); } // a coat on the glass scatters some of the sky into it, however steeply one looks down: outlook() in src/city/shaders.js
#ifdef TWO
  gC=vec4(sqrt(c/(1.+max(c.r,max(c.g,c.b)))),1.); // noted for the pass that knows better what stands there (gfx/rays.js)
#endif
  return c+over; }
`;
