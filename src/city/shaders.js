// GLSL shared by buildings, trees and the ground overlay (shadows + haze).
import { GLSL_CUT } from '../walk/gfx/cut.js';
/** The tint of the glass of a tower, one for every house: on the map, and on the towers of the near view as long as one looks at them from above. */
export const GLSL_TINT = /* glsl */ `vec3 tintOf(float h){ vec3 c=h<.34?vec3(.84,.98,1.10):h<.56?vec3(1.02,1.01,.99):h<.72?vec3(.80,1.04,.93):h<.87?vec3(1.18,.96,.74):vec3(.55,.58,.62); return c*(.80+.38*fract(h*37.)); }`;
/** The lamps of the rooms at home, from amber to kitchen white: on the map, and in the near view from above. */
export const GLSL_BULB = /* glsl */ `vec3 bulb(float h, float dim){ vec3 c=h<.30?vec3(1.,.50,.19):h<.60?vec3(1.,.61,.29):h<.80?vec3(1.,.73,.44):h<.95?vec3(1.,.88,.68):vec3(.45,.60,1.); return c*(.55+.75*dim); }`;
/** Four numbers for a place, the same as m_hs4() in src/walk/mat/glsl.js, by which the walk mode says who is at home. */
const GLSL_DICE = /* glsl */ `uint dice1(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
vec4 dice(vec2 p, int k){ ivec2 i=ivec2(floor(p)); uint h=dice1(uint(i.x)*73856093u^dice1(uint(i.y)*19349663u^uint(k)*83492791u)), g=dice1(h^0x9e3779b9u); return vec4(h&65535u,h>>16,g&65535u,g>>16)/65535.; }`;
/** Which rooms of an office house burn at night, the same as on foot: burns() in src/walk/gfx/lamplight.js, word for word (test/map-look.test.js holds the two together; that file is too long to be loaded with the map). x how bright, y the tone of the lamps from warm to cool. */
export const GLSL_BURNS = /* glsl */ `float nlh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 burns(vec2 id, float seed, float share){ float f=id.y+floor(seed*97.)*64.+.5, a=nlh(vec2(f,3.7)), w=3.+floor(nlh(vec2(f,9.1))*6.), g=nlh(vec2(floor((id.x+floor(a*31.))/w)+.5,f)), r=nlh(vec2(id.x*1.7+.3,f)), all=step(a,share*.28), some=(1.-all)*step(g,share*.55);
  return vec2(all*step(r,.94)*(.7+.3*r)+some*step(r,.86)*(.4+.6*r)+(1.-all-some)*step(r,share*.10)*.5,mix(nlh(vec2(floor(g*71.),f)),.45+.5*nlh(vec2(seed*61.,7.)),max(all,.5))); }`;
export const COMMON = /* glsl */ `
uniform vec3 uEye, uSun, uSunCol, uSky, uGround, uFog;
uniform vec4 uFogK;      // start, 1/scale, ambient intensity, night
uniform mat4 uShadowM;
uniform vec4 uShadowK;   // centre x, centre y, radius, strength
uniform float uLow;      // how low the sun stands by day, 0..1: what it does not reach is lit by the blue sky alone
uniform highp sampler2DShadow uShadow, uShadow0;
uniform mat4 uShadowM0; uniform vec4 uShadowK0; uniform float uShadowMix;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float haze(float d){ float t=max(0.,(d-uFogK.x)*uFogK.y); return 1.-exp(-t*sqrt(t)); }
float shadowIn(highp sampler2DShadow S, mat4 M, vec4 K, vec3 w, float bias){
  float e=max(abs(w.x-K.x),abs(w.y-K.y))/K.z, open=mix(1.,smoothstep(4.,46.,w.z),uLow); /* beyond the picture of the shadows a low sun reaches the upper floors only */ if(e>1.) return open;
  vec3 s=(M*vec4(w,1.)).xyz*.5+.5; s.z-=bias; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return open;
#ifdef HQ
  float r=1./2048.; float v=0.;
  v+=texture(S,s+vec3(-.6*r,-.9*r,0.)); v+=texture(S,s+vec3(.9*r,-.6*r,0.)); v+=texture(S,s+vec3(-.9*r,.6*r,0.)); v+=texture(S,s+vec3(.6*r,.9*r,0.)); v*=.25;
#else
  float v=texture(S,s);
#endif
  return mix(v,open,smoothstep(.85,1.,e));
}
float shadowAt(vec3 w, float bias){
  if(uShadowK.w<=0.) return 1.;
  float v=shadowIn(uShadow,uShadowM,uShadowK,w,bias); if(uShadowMix<1.) v=mix(shadowIn(uShadow0,uShadowM0,uShadowK0,w,bias),v,uShadowMix); // a new map is faded in
  return v;
}
`;

export const BUILD_VS = /* glsl */ `${GLSL_CUT}
attribute vec4 position4; attribute vec2 wall, own; attribute vec4 nor; attribute vec4 look;
varying vec3 vW; varying vec2 vU; varying float vTop; varying vec3 vN; varying vec3 vC; flat varying float vSeed; flat varying float vStyle; flat varying float vFade; flat varying vec2 vH;
invariant gl_Position;
#ifdef HOMES
attribute vec4 home; attribute vec2 tint; flat varying vec4 vRaw; flat varying vec2 vTint; // what a wall is made of is worked out for its pixels (homes() below): there are far more corners than pixels, and a phone felt it
#endif
void main(){
#ifdef HOMES
  vRaw=home; vTint=tint;
#endif
  vec4 w=vec4(mat3(modelMatrix)*position4.xyz+modelMatrix[3].xyz,1.); vFade=modelMatrix[0][3]; float small=step(128.,look.a), mark=own.x+32766., foot=1., cut=mark<-.5&&mark>-1.5?1.:0.; // seen in the mirror of the walk mode, which leaves out the next line
  foot=step(.5,uCutK.z); cut=own.x>-32700.?cutAt(own*modelMatrix[0][0]+modelMatrix[3].xy):mark<-1.5?0.:mark<-.5?foot:mark>1.5?1.-foot:0.; // -32767: a great bridge, which has a model of its own on foot, near and far; -32764 and -32763: seen on foot only
  if(foot>.5&&mark>-.5&&mark<3.5&&(mod(mark,2.)<.5||w.z>.01)) w.z+=own.y*.1; vW=w.xyz; /* bridges hang high on foot: see landmarks.js */ vTop=position4.w*modelMatrix[2][2];
  vU=wall*.01; vN=nor.xyz/127.; vH=floor(nor.xy/8.); vC=look.rgb/255.; vC*=vC; 
#ifdef HOMES
  if(home.x<.5&&home.y<.5)
#endif
  { float g=dot(vC,vec3(.3,.59,.11)); vC=mix(vec3(g),vC,.98)*1.20; } vSeed=nor.w; vStyle=look.a-128.*small;
#ifdef HILL_AT
  float hb=mark<4.5?hillAt(w.xy):hillAt(own*modelMatrix[0][0]+modelMatrix[3].xy); if(w.z<.3&&mark>4.5) w.z+=min(0.,hillAt(w.xy)-hb)-.4; // level at the height of its middle, the walls go down to the ground
#endif
  /*hill:level hb*/gl_Position=projectionMatrix*w;
  if(cut>mix(.8,.3,small)) gl_Position=vec4(2.,2.,2.,1.); // the new layer draws this building: every corner to one point outside the picture
}`;

export const DEPTH_FS = /* glsl */ `void main(){ gl_FragColor=vec4(1.); }`;

export const BUILD_FS = /* glsl */ `
varying vec3 vW; varying vec2 vU; varying float vTop; varying vec3 vN; varying vec3 vC; flat varying float vSeed; flat varying float vStyle; flat varying float vFade; flat varying vec2 vH;
uniform float uOpacity; uniform vec4 uAim; uniform sampler2D uWords;
float box(float f,float a,float b,float w){ return smoothstep(a-w,a+w,f)-smoothstep(b-w,b+w,f); }
#ifdef HOMES
flat varying vec4 vRaw; flat varying vec2 vTint; vec4 vHome, vRow; vec3 vTrim, vCorn; float vSide; uniform highp sampler2D uKind; uniform vec2 uShare; uniform vec4 uLit, uCover; // uShare: how many homes and offices are lit at this hour, uLit: how strong lit windows look, light of the street lamps, glow of the sky over the city, 0; uCover: snow on what is level, wet, snow in the air, 0
vec3 five(float a){ vec3 c=floor(vec3(a/1024.,mod(a/32.,32.),mod(a,32.)))/31.; return c*c; }
// Windows of a wall as columns() in src/walk/city/grammar.js sets them: first one, spacing, width of one house of a row, how many in each
void homes(){ vec4 home=vRaw; vec2 tint=vTint;
  float ty=mod(home.x,32.); vec2 a=step(32768.,tint), b=tint-a*32768.; vSide=a.x+2.*a.y; vTrim=five(b.x); vCorn=five(b.y); vHome=home; vRow=vec4(1.,2.,1.,1.); if(ty<.5) return;
  vec4 k=texelFetch(uKind,ivec2(0,int(ty+.5)),0), g=texelFetch(uKind,ivec2(5,int(ty+.5)),0); float L=max(vU.y,.1), bays=floor(home.w/16.), up=mod(home.w,16.)*.25; if(g.x>0.) k.xyz=vec3(1.,2.4,0.);
  float e=min(k.x,L*.32), U=k.z>0.&&L>k.z*1.5&&vSide<.5?floor(L/k.z+.5):1., l=L/U, n=max(1.,floor((l-2.*e)/k.y+.5)+1.); if(bays>0.&&U<1.5&&L/bays>1.15) n=bays; else if(n>1.5&&(l-2.*e)/(n-1.)<k.y*.72) n-=1.;
  vRow=vec4(n>1.5?e:l*.5,n>1.5?(l-2.*e)/(n-1.):l,l,n); vHome=vec4(home.x,home.y*.05,home.z*.02,up);
}
uniform mat4 uGlowA, uGlowB, uGlowC; // the great screens of Times Square, four in each: where, and the colour as one number (screens.js)
vec3 screenLight(mat4 M, vec3 N){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec4 g=M[i]; vec3 d=g.xyz-vW; float q=dot(d,d); s+=vec3(floor(g.w/4096.),mod(floor(g.w/64.),64.),mod(g.w,64.))*(max(dot(N,d),0.)/sqrt(q)+.15)/(1.+q/420.); } return s/63.; }
vec4 kind(int i){ return texelFetch(uKind,ivec2(i,int(mod(vHome.x,32.)+.5)),0); }
float strip(float f,float a,float b,float w){ return clamp((min(f,b)-max(f-w,a))/w,0.,1.); } // how much of a pixel w metres wide, which ends at f, lies between a and b
${GLSL_BULB} // the lamps of lampOf() in src/walk/city/material.js
${GLSL_DICE}
const vec3 MEAN=vec3(.96,.655,.36);
${GLSL_BURNS}
// The same for a pixel that is wider than a room: w = pixels in rooms and storeys. First the rooms of a tenant run into one, then a floor, then the house
vec2 burnt(vec2 id, float seed, float share, vec2 w){ if(w.x<.35&&w.y<.35) return burns(id,seed,share); float f=id.y+floor(seed*97.)*64.+.5, a=nlh(vec2(f,3.7)), k=3.+floor(nlh(vec2(f,9.1))*6.), g=nlh(vec2(floor((id.x+floor(a*31.))/k)+.5,f)), all=step(a,share*.28), some=(1.-all)*step(g,share*.55), A=share*.28;
  vec2 b=burns(id,seed,share); float v=mix(b.x,all*.79+some*.57+(1.-all-some)*share*.05,smoothstep(.35,1.1,w.x)); v=mix(v,all*.79+(1.-all)*share*.36,smoothstep(1.6,4.5,w.x)); return vec2(mix(v,A*.79+(1.-A)*share*.36,smoothstep(.35,1.1,w.y)),b.y); }
// Rooms finer than a pixel, as one sees a tower from the air at night: points of light of very different strength and, in offices (line), whole floors, on a dark house. Never narrower than two pixels and never closer than nearly four, and spread so (a quadratic B-spline) that each keeps its light wherever it falls between the pixels: when the camera moves they glide and do not glitter. q: rooms and storeys, w: a pixel in them. x: how bright, 1 in the mean; y: a number for its colour
float bsp(float a){ float b=max(1.5-a,0.); return a<.5?.75-a*a:.5*b*b; }
vec2 spark(vec2 q, vec2 w, float c, float seed, float line){ vec2 g=q/c, i=floor(g), n=min(c/w,vec2(6.)), a=abs(g-i-.5)*n; float h=h12(i*vec2(7.1,3.3)+seed+c*.37), l=h12(vec2(floor(i.x*.2)*1.3+seed+c,i.y*3.7+seed*1.7)); h*=h; l*=l; return vec2(5.*mix(h*h*bsp(a.x)*n.x,l*l,line)*bsp(a.y)*n.y,fract(h*57.3)); }
vec2 sparks(vec2 q, vec2 w, float seed, float line){ w*=1.25; float L=log2(max(max(w.x,w.y)*3.,1.));
#ifdef HQ
  float f=smoothstep(0.,1.,fract(L)), c=exp2(floor(L)); return mix(spark(q,w,c,seed,line),spark(q,w,c*2.,seed,line),f); // zooming melts them into fewer
#else
  return spark(q,w,exp2(ceil(L)),seed,line);
#endif
}
// What the panes of a tower mirror. The map has no panorama: its sky is a slope from the haze over the roofs to the deep blue overhead, brighter where the sun stands, and the city below is a row of houses across the street and behind it roofs and streets, all in the light of the hour. T: along the wall, tip: how far this pane hangs off the plane
vec3 outlook(vec3 N, vec3 R, vec2 T, vec2 tip, float night){
  float up=abs(R.z), k=min(max(vW.z-22.,4.)/max(-R.z,.012),4e3); vec3 sun=uSunCol*.3183, sky=uSky*uFogK.z*.3183, L=sun*max(uSun.z,0.)+sky, deep=uSky*uSky*vec3(.40,.46,.50)*(1.-.22*uLow), air=mix(uFog,mix(vec3(dot(deep,vec3(.3,.59,.11))),deep,.62),smoothstep(.02,.70,up));
  air+=uSunCol*(1.-night)*.11*pow(max(dot(R.xy,uSun.xy)/max(length(R.xy)*length(uSun.xy),1e-3),0.),5.);
  vec3 roof=mix(vec3(.21,.195,.18),vec3(.44),uCover.x)*L, road=mix(.05,.10,uCover.x)*L+uLit.y*vec3(.11,.074,.042), low=mix(roof,road,.36);
#ifdef HQ
  vec2 g=vW.xy+R.xy*k, q=vec2(dot(g,T)/19.,dot(g,N.xy)/31.), w=fwidth(q); float far=smoothstep(.20,.70,max(w.x,w.y)); q+=tip*k*vec2(.053,.032); if(far<1.){ vec2 o=floor(q), f=abs(q-o-.5), e=smoothstep(vec2(.40)+w,vec2(.36)-w,f); float r=h12(o); low=mix(mix(road,roof*(.62+1.2*r*r),min(e.x+step(.45,h12(o.yx+3.)),1.)*e.y),low,far); } // roofs, and the streets between them
#endif
  vec3 c=mix(low,air,smoothstep(-.03,.04,R.z)); c=mix(c,uFog,(1.-exp(-k/6000.))*step(R.z,0.));
#ifdef HQ
  float rn=max(dot(R.xy,N.xy),.07), D=mix(24.,58.,step(60.,vTop))/rn, z=vW.z+(R.z+tip.y)*D, s=dot(vW.xy+R.xy*D,T)/17., ws=fwidth(s), wz=max(fwidth(vW.z+R.z*D),.05); s+=tip.x*D/17.; float i=floor(s), h=mix(h12(vec2(i,vSeed)),h12(vec2(i+1.,vSeed)),smoothstep(1.-min(ws*1.5,1.),1.,s-i)), top=mix(9.,20.,step(60.,vTop))*(1.+2.6*h*h), one=smoothstep(wz,-wz,z-top)*(1.-smoothstep(.6,1.6,ws));
  if(one>0.) c=mix(c,mix(vec3(.17,.105,.08),vec3(.34,.30,.25),fract(h*7.))*(sun*max(dot(-N,uSun),0.)*.8*mix(1.,smoothstep(.5,1.,z/top),uLow)/* of the houses across the street a low sun finds the tops */+sky*.55)+uLit.x*vec3(.95,.66,.36)*.13,one);
#endif
  return mix(c,air,.26-.04*night); // a coat on the glass scatters some of the sky into it, however steeply one looks down
}
// The tint of a tower's glass, one for every house: clear blue, grey, sea green, bronze, nearly black
${GLSL_TINT}
// A wall as the walk mode draws it, with everything that is still seen from above: the windows are where they are on foot. Gives the light that comes back from it; emi: what shines by itself
vec3 homeWall(vec3 N, vec3 V, float dist, vec3 light, vec3 lamp, vec3 refl, float fres, float sh, out vec3 emi, out float spec){
  emi=vec3(0.); spec=0.; float st=vStyle, blank=0., shop=0.; if(st>=64.){blank=1.;st-=64.;} if(st>=32.){shop=1.;st-=32.;}
  float bits=floor(vHome.x/32.), dark=mod(bits,2.), siding=mod(floor(bits/2.),2.), work=floor(bits/4.), side=mod(vSide,2.), rear=floor(vSide/2.), front=1.-max(max(side,rear),blank), night=uLit.x;
  vec4 k0=kind(0), k5=kind(5), k7=kind(7); if(k5.w>.5&&vRaw.w>15.5) k5=texelFetch(uKind,ivec2(5,28+(int(mod(vHome.x,32.)+.5)-15)*16+int(vRaw.w/16.)),0); // a front that only this house or its years have
  float x=vU.x, L=max(vU.y,.1), z=vW.z, px=max(fwidth(x),.004), pz=max(fwidth(z),.004), g=vHome.y, t=max(vHome.z,2.), up=vHome.w, glassy=k5.w;
  float s=z<g?0.:1.+floor((z-g)/t), fl=s<.5?up:g+(s-1.)*t, hs=s<.5?g-up:t, y=z-fl, nb=vRow.w, sp=max(vRow.y,.4), uL=max(vRow.z,.5), un=floor(x/uL), u=x-un*uL, i=clamp(floor((u-vRow.x)/sp+.5),0.,nb-1.), dx=u-vRow.x-i*sp;
  vec3 alb=vC*(.93+.11*vnoise(vec2(x*.22+vSeed,z*.17))); if(pz<=.5) alb*=.97+.06*h12(floor(vec2(x*1.7,z*2.3))+vSeed); else alb*=.97; float d1=0.;
  if(siding>.5&&glassy<.5){ float q=fract(z/.19), a=clamp(.05/pz,0.,1.); alb*=1.-.22*a*step(q,.2+pz)-.03; } // boards
  float foot=front*step(s+.5,k0.w); alb=mix(alb,vTrim*.94,foot);
  float share=clamp((k7.y+.12*(h12(vec2(vSeed,3.7))-.4))*(work>.5?uShare.y:uShare.x),0.,work>.5?.95:.8);
  // ---- fronts of glass
  if(glassy>.5&&blank<.5){
    float l=max(k5.x,.6); l=L/max(1.,floor(L/l+.5)); float a=x/l, q=fract(a)*l, v=fract(clamp((z-g)/t,-1.,200.)); float bw=min(k5.z+.10*abs(dot(V.xy,vec2(-N.y,N.x)))/max(abs(dot(V,N)),.12),l*.4) /* the bars stand out of the glass: from the side they are wider */, bar=mix(strip(q+px*.5,0.,bw,px),bw/l,smoothstep(.3,.8,px/l)), pan=mix(strip(v*t+pz*.5,0.,k5.y,pz),k5.y/t,smoothstep(.3,.8,pz/t)), gone=step(vTop-1.1,z)*step(1.,pz*0.+1.);
    vec2 id=vec2(floor(a),s); float h=h12(id+vSeed*vec2(1.3,.7)); float coat=dark, own=siding, band=step(1.5,k5.w)*step(k5.w,2.5); vec3 bars_=mix(vCorn+vec3(.17,.155,.13)*(1.-night)*(1.-uLow),vC,own), tint=mix(vec3(.045),mix(vC,vec3(dot(vC,vec3(.33))),.2),coat); /* clear panes take no colour from the stone around them */ float up_=mix(.40,1.,max(1.-night,smoothstep(250.,900.,dist))) /* at night and from close by the panes are as dark as on foot; the skyline keeps its glow */; float calm=1.-smoothstep(.12,.45,max(px/l,pz/t)); vec3 tw=tintOf(h12(vec2(vSeed,4.4))); tw=mix(tw,clamp(vC/max(dot(vC,vec3(.3,.59,.11)),.01),.55,1.5),.6*coat); refl=outlook(N,reflect(-V,N),vec2(-N.y,N.x),(vec2(h,fract(h*57.3))-.5)*.024*calm,night)*mix(.66,1.,smoothstep(-2.,55.,vW.z)); /* the foot stands between dark street fronts */ vec3 glass=tint*light*.42+(1.-night)*.010*light+refl*tw*up_*(mix(.40,.26,night)+.16*coat+.65*fres)*(1.+.22*(h-.5)*calm)*(1.-.24*coat*(1.-night))*(1.-.28*(1.-night)*(1.-uLow))+uSunCol*max(dot(N,uSun),0.)*sh*.3183*coat*(1.-night)*mix(vec3(.14),vC*.34,.5); /* the coated panes of towers throw back a third of what stands before them, and all of it at a flat angle (glassWall() of src/walk/city/material.js). The coat also scatters a little of the sun itself: a side in the sun is brighter than one in the shade, and the shadows of other towers lie on it. Without that a tower of glass had one tone all round and looked like air */ vec3 clear_=glass; if(calm>0.&&night<.5){ float g2=h12(vec2(floor(a/4.),s)+vSeed*1.9); glass=mix(glass,vec3(.40,.39,.365)*light+refl*.12,.20*calm*step(g2,.5)*step(1.-v,.2+1.3*g2)); } /* the shades of an office, drawn to one height in all its bays; from afar nobody sees them */ glass=mix(glass,band>.5?vC*(light+lamp)*.95:own>.5?vec3(.085)*light+refl*.14:clear_*mix(.62-.10*coat,.80,night)+vC*(light+lamp)*mix(.62,.16,coat),pan); /* what lies between the storeys: the stone of the wall, dark metal between piers of stone, or panes with nothing behind them, a bar over and under each */ if(band<.5) bar=max(bar,mix(strip(v*t+pz*.5,0.,.05,pz)+strip(v*t-k5.y+pz*.5,-.05,0.,pz),.10/t,smoothstep(.3,.8,pz/t))); spec=1.-max(bar,band*pan);
    if(night>.01){ float sd=vSeed+128., t2=nlh(vec2(sd*61.,7.)); vec2 on=work>.5?burnt(vec2(floor(a),s),sd,min(.42*uShare.y,.95),vec2(px/l,pz/t)):vec2(0.); vec3 home=MEAN; if(work<.5){ vec4 r4=dice(id+vec2(sd*3.,17.),21); float p=min(.42*uShare.x,.8), k=smoothstep(.35,1.1,max(px/l,pz/t)); on.x=mix(step(1.-p,r4.y)*.9,p*.83,k); home=mix(bulb(fract(r4.x*7.13),r4.z),MEAN,k); } /* the rooms that burn in glassWall() of the walk mode */ float far=smoothstep(.35,1.1,pz/t), of=step(.5,work); vec2 sk=far>0.?sparks(vec2(a,(z-g)/t+1.),vec2(px/l,pz/t),vSeed,of*.45):vec2(1.,.5); on.x*=mix(1.,sk.x*1.12,far); if(of<.5) home=mix(home,mix(vec3(1.,.55,.24),vec3(.95,.80,.55),sk.y),far); emi=(of>.5?mix(vec3(1.,.71,.39),vec3(.84,.94,1.),mix(mix(on.y,t2*t2*.95,.45)*.85,mix(t2*t2,sk.y,.4),far)):home)*on.x*(1.-pan)*(1.-bar)*mix(mix(.36,.95,smoothstep(.05,.9,v))*mix(.72,1.,smoothstep(250.,900.,dist)),1.08,far)*night; } // brighter under the ceiling, where the lamps are
    vec3 c=mix(glass,bars_*(light+lamp)+refl*.30*up_*(1.-own),max(bar,gone)); /* bright metal: seen from above the bars are lighter than the panes, as on foot */ emi*=1.-gone; return mix(c,vTrim*(light+lamp),foot*step(s,.5)*.5);
  }
  // ---- windows
  vec4 k1=kind(1), k3=kind(3); float shed=step(22.5,mod(vHome.x,32.))*step(mod(vHome.x,32.),23.5)*step(vTop,4.7); // a garage in a back yard: no windows, gates in its front
  if(shed>.5&&front>.5){ float l=L/(L>5.3?2.:1.), gw=min(l-.44,2.6), gate=mix(strip(abs(fract(x/l)-.5)*l+px*.5,0.,gw*.5,px),gw/l,smoothstep(.3,.8,px/l))*strip(z+pz*.5,0.,min(2.15,vTop-.3),pz); alb=mix(alb,h12(vec2(vSeed,5.3))<.72?vec3(.70,.68,.62):vec3(.20,.15,.10),gate); }
#ifndef HQ
  // A phone, from so far that no window is as big as a pixel: the same tone in a tenth of the steps
  if(px>.75*sp&&pz>.75*t&&(shop<.5||z>g+.3)){ if(k3.w>.5&&front>.5) alb*=mix(.60,1.04,k3.z/sp);
    float gw=min(k1.x,sp*.86), gh=min(k1.y,t-k1.z-.22), at=min(1.,nb*sp/uL)*gw/sp*(1.-.5*side)*max(gh,0.)/t*(1.-blank)*(1.-shed)*step(.5,nb)*step(z,vTop-.9)*step(up,z); vec3 c=mix(alb*(light+lamp),vec3(.092,.096,.087)*light+refl*(.15+.55*fres),at); spec=.5*at;
    if(night>.01){ vec2 sk=sparks(vec2(x/sp,z/t),vec2(px/sp,pz/t),vSeed,step(.5,work)*.45); emi=mix(mix(vec3(1.,.55,.24),vec3(.95,.80,.55),sk.y),mix(vec3(1.,.80,.54),vec3(.98,.93,.84),sk.y),step(.5,work))*share*.76*sk.x*(.62+1.2*smoothstep(4000.,20000.,dist))*at*night*.85; }
    return c; }
#endif
  vec4 k2=kind(2), k4=kind(4), k6=kind(6);
  float w=min(k1.x,sp*.86), h=min(k1.y,hs-k1.z-.22), has=step(.5,nb)*(1.-blank)*step(.5,h)*(1.-side*mod(i,2.))*step(fl+k1.z+h,floor(vTop*32.+.5)*.03125+.007-max(.12,front*(k2.x+k2.z)*.8)), farX=smoothstep(.30,.75,px/sp), farY=smoothstep(.30,.75,pz/t); if(z<up) has=0.;
  float a=dx+w*.5, b=y-k1.z, inX=strip(a+px*.5,0.,w,px), inY=strip(b+pz*.5,0.,h,pz), cover=min(1.,nb*sp/uL)*w/sp*mix(1.,.5,side); float win=mix(inX,cover,farX)*mix(inY,h/t,farY)*mix(has,step(.5,nb)*(1.-blank)*step(z,vTop-.9)*step(up,z),max(farX,farY)*.999)*(1.-shed); has*=1.-shed;
  vec2 id=vec2(i+un*17.,s); float seed=vSeed+floor(N.x*3.+.5)*7.+floor(N.y*3.+.5)*13., h1=h12(id*vec2(1.7,3.1)+seed*1.37), h2=h12(id*vec2(5.3,2.9)+seed*.77), h3=h12(id*vec2(3.9,7.7)+seed*.41), sharp=1.-max(farX,farY);
  // piers and what lies between the windows of a loft
  if(k3.w>.5&&front>.5){ float pier=mix(strip(abs(dx)+px*.5,sp*.5-k3.z*.5,sp,px),k3.z/sp,farX); float hs_=fract((vSeed+128.)*13.7); vec3 low=vC*vec3(.46,.43,.41); if(hs_>=.45) low=hs_<.72?vec3(.105,.105,.10):vC*.72; /* darker brick, dark metal or terracotta between the piers, the same choice as spandrel() in src/walk/city/material.js */ alb=mix(mod(vHome.x,32.)>9.5&&mod(vHome.x,32.)<10.5?low:alb*.60,alb*1.04,pier); }
  // stones over and under the windows, belts
  if(front+rear>.5&&has>.5&&k4.x>0.){ float lx=strip(dx+w*.5+k4.y+px*.5,0.,w+2.*k4.y,px)*(1.-farX), e=k4.x, ly=strip(b-h+pz*.5,0.,e,pz)*(1.-farY); alb=mix(alb,mix(vTrim,alb,rear*.7),lx*ly); float qx=strip(dx+w*.5+k4.w+px*.5,0.,w+2.*k4.w,px)*(1.-farX), qy=strip(b+k4.z+pz*.5,0.,k4.z,pz)*(1.-farY); alb=mix(alb,mix(vTrim,alb,rear*.7),qx*qy); }
  if(k3.x>0.&&front>.5&&s>.5){ float e=mod(s,k3.x)<.5?1.:0.; alb=mix(alb,vTrim,strip(y+pz*.5,0.,k3.y,pz)*e*(1.-farY*.6)); }
  // the cornice, its brackets and the shade under it
  float top=vTop-z, ch=k2.x; if(front>.5&&ch>0.&&vTop>g+.5){ float cz=strip(top+pz*.5,k2.z*.35,k2.z*.35+ch,pz), un2=strip(top+pz*.5,k2.z*.35+ch,k2.z*.35+ch+.35,pz); float br=k2.y>0.?mix(step(.38,fract(x/k2.y)),.62,smoothstep(.25,.7,px/k2.y)):1.; alb=mix(alb,vCorn*mix(1.,.45+.55*br,strip(top+pz*.5,k2.z*.35+ch*.45,k2.z*.35+ch,pz)),cz); alb*=1.-.45*un2*(1.-cz); win*=1.-cz; }
  else if(top<.35) alb=mix(alb,vTrim*.8,.5*strip(top+pz*.5,0.,.16,pz)); // coping
  // ---- glass, sashes, blinds
  float e=min(min(a,w-a),min(b,h-b)), fr=win*sharp*(1.-smoothstep(.055,.055+max(px,pz),e)), rail=win*sharp*strip(abs(b-h*.5)+pz*.5,0.,.045,pz); vec3 sash=mix(vec3(.62,.61,.58),vec3(.045,.043,.042),dark); float drop=(.12+.75*h3)*step(.42,h1), blind=step(h*(1.-drop),b)*sharp+.35*(1.-sharp);
  vec3 room=mix(vec3(.030,.034,.040),vec3(.34,.32,.27),blind*.62)*mix(1.,.55,smoothstep(h-.30,h,b)*sharp); vec3 glass=room*light+refl*(.15+.55*fres); spec=.5*win*(1.-max(fr,rail)); glass=mix(glass,sash*(light+lamp),max(fr,rail*.9));
  // ---- the door
  float door=0.; if(k6.x>0.&&front>.5&&s<.5&&shop<.5&&px<.5&&uL<34.){ float dq=k6.z>1.5?u-uL*.5:u-(vRow.x+(nb-1.)*sp), dw=strip(abs(dq)+px*.5,0.,k6.x*.5,px)*strip(y+pz*.5,0.,k6.y,pz); door=dw; vec3 dc=mix(vec3(.10,.045,.025),h12(vec2(seed,1.))<.5?vec3(.03,.045,.04):vec3(.12,.02,.018),step(.5,h12(vec2(seed,2.)))); glass=mix(glass,dc*(light+lamp*1.4),dw); win=mix(win,1.,dw); emi+=vec3(1.,.70,.38)*night*.9*dw*step(k6.y*.80,y); }
  vec3 c=mix(alb*(light+lamp),glass,win); spec*=1.-door;
  // ---- who is at home
  if(night>.01){ float per=work>.5?share*(.3+1.4*h12(vec2(s*3.7,vSeed))):share, lum=.42+.78*h1*h1; vec4 r4=dice(vec2(floor((un*uL+vRow.x+i*sp)*1.25+.37)+floor(N.x*3.+.5)*257.+(vSeed+128.)*7.,floor((fl+k1.z)*.77+.31)+floor(N.y*3.+.5)*131.),31); /* roomOf() of the walk mode */ float on=step(1.-per,r4.y); vec3 one=bulb(fract(r4.x*7.13),r4.z)*lum; if(work>.5){ float sd=vSeed+128., t2=nlh(vec2(sd*61.,7.)); vec2 b2=burns(vec2(floor((un*uL+vRow.x+i*sp)/3.+.37),floor((fl+k1.z+.5)/t)),sd,min(.42*uShare.y,.95)); on=b2.x; one=mix(vec3(1.,.78,.50),vec3(.86,.95,1.),mix(b2.y,t2*t2*.95,.6))*.95; } /* offices burn by floors and tenants, as on foot */ vec2 sk=sharp<1.?sparks(vec2(x/sp,z/t),vec2(px/sp,pz/t),seed,step(.5,work)*.45):vec2(1.,.5); vec3 mean=mix(mix(vec3(1.,.55,.24),vec3(.95,.80,.55),sk.y),mix(vec3(1.,.80,.54),vec3(.98,.93,.84),sk.y),step(.5,work))*share*.76*sk.x*(.62+1.2*smoothstep(4000.,20000.,dist));
    emi+=mix(one*on*(1.-.45*blind),mean,1.-sharp)*win*(1.-max(fr,rail))*(1.-door)*night*.85; }
  // ---- shops
  float sH=min(k2.w,g+.3); if(shop>.5&&z<sH){ float n=max(1.,floor(L/5.6+.3)), W=L/n, su=x/W, cell=floor(su), q=fract(su)*W, r1=h12(vec2(cell,vSeed)), r2=h12(vec2(cell,vSeed+7.)), r3=h12(vec2(cell,vSeed+13.)), wide=smoothstep(.3,.9,px/W);
    float gl=mix(strip(q+px*.5,.28,W-.28,px),.9,wide)*strip(z+pz*.5,.45,sH-1.15,pz), sg=mix(strip(q+px*.5,.12,W-.12,px),.94,wide)*strip(z+pz*.5,sH-1.0,sH-.25,pz), awn=step(.62,r3)*strip(z+pz*.5,sH-1.45,sH-.9,pz), open=step(.25,r2);
    vec3 sign=mix(vec3(.06),vec3(r1,r2,r3)*vec3(r1,r2,r3)*.8+.03,step(.3,r1)); float lit=night*open; vec3 in_=vec3(.05,.052,.055)*light+refl*(.14+.5*fres); float goods=.45+.75*vnoise(vec2(x*1.9+vSeed,z*2.6)); c=mix(c,vTrim*.8*(light+lamp),1.-step(sH-.25,z)); c=mix(c,in_,gl); c=mix(c,sign*(light+lamp*1.5),sg); c=mix(c,mix(sign,vec3(.10,.05,.04),.5)*(light+lamp*1.5),awn*.9); emi*=0.; emi+=(gl*(1.-awn)*mix(vec3(1.,.74,.44),vec3(.92,.95,1.),step(.6,r1))*goods*1.05+sg*(1.-awn)*(sign*1.6+.10*vec3(1.,.8,.55)))*lit;
    if(dist<75.&&sg>0.){ float kx=max(1.,4.16/(W*.9)); vec2 g2=vec2((q/W-.5)*W*kx/4.16+.5,(z-sH+.62)*kx/.52+.5); if(g2.x>.004&&g2.x<.996&&g2.y>.03&&g2.y<.97){ float n2=floor(fract(r1*37.7)*32.); vec2 aa=vec2(.5,.0625), tt=(vec2(mod(n2,2.),floor(n2*.5))+vec2(g2.x,1.-g2.y))*aa, m=vec2(kx/4.16,-kx/.52)*aa; float on=textureGrad(uWords,tt,vec2(dFdx(x),dFdx(z))*m,vec2(dFdy(x),dFdy(z))*m).r*(1.-awn); c=mix(c,vec3(.88,.85,.76)*(light+lamp),on); emi+=on*lit*.5; } }
    spec=gl*.5; }
  return c;
}
// How much of a level place is white: snow lies in patches, thicker and thinner by the same rule as on foot (src/walk/city/material.js); from afar they run into one tone
float snowAt(vec2 p, float d){ if(uCover.x<.01) return 0.;
#ifdef HQ
  float k=1.-smoothstep(120.,420.,d), q=mix(.5,vnoise(p*1.9)*.55+(d<160.?vnoise(p*7.):.5)*.45,k), w=mix(.30,0.,k); return smoothstep(-w,.35+w,uCover.x*1.5-q*.75);
#else
  return smoothstep(-.30,.65,uCover.x*1.5-.375);
#endif
}
#ifdef HQ
#define ROUGH .25*vnoise(vW.xy*.6)
#else
#define ROUGH .12
#endif
// A roof: tar, gravel, silver paint, white, shingles, tiles, copper, slate, plants
vec3 homeRoof(vec3 N, float dist, float shingles){
  float k=vHome.y, near=1.-smoothstep(500.,2600.,dist), n=vnoise(vW.xy*.23+vSeed), m=vnoise(vW.xy*1.3+vSeed*.7); vec3 c=vC;
  if(shingles>.5){ float along=dot(vW.xy,vec2(N.y,-N.x))/max(length(N.xy),.05), row=vW.z/(k>4.5&&k<5.5?.30:.17), p=max(fwidth(row),.001), g=1.-smoothstep(.3,.8,p); c*=mix(1.,.80+.34*h12(vec2(floor(row),floor(along*(k>6.5?3.2:1.1)+floor(row)*.5))+vSeed),g*.8); c*=1.-.30*g*step(fract(row),.16); c*=.88+.24*n; return c; }
#ifndef HQ
  return c*(k>1.5&&k<2.5?.86:1.)*(.82+.20*n+.16*m); // a phone: the same tone without the sheets of tar paper
#endif
  float f=vnoise(vW.xy*4.1), seam=min(abs(fract((vW.x*.875+vW.y*.484)/1.05)-.5),abs(fract((vW.y*.875-vW.x*.484)/6.4)-.5)*3.)*1.05, sw=max(fwidth(vW.x)+fwidth(vW.y),.02); // sheets of tar paper
  float patch_=smoothstep(.62,.70,n), pond=smoothstep(.55,.85,vnoise(vW.xy*.31+vSeed*2.3));
  if(k<.5) c*=(.80+.42*m)*mix(1.,.72,patch_*near)*(1.+.5*near*(1.-smoothstep(.02,.02+sw,seam))*clamp(.06/sw,0.,1.)); else if(k<1.5) c*=.82+.22*m+.18*f*near; else if(k<2.5) c*=mix(1.,.55+.55*m,.65*near+.2)*(1.-.28*pond); else if(k<3.5) c*=(.90+.12*m)*(1.-.22*pond*near); else if(k<6.5) c*=.86+.26*m; else c*=.7+.6*m;
  return c;
}
#endif
void main(){
#ifdef HOMES
  homes();
#endif
  if(uAim.w>0.&&vW.z>3.){ // a building between you and the train or bus you follow gives way
    vec3 d=uAim.xyz-uEye; float l=length(d), t=dot(vW-uEye,d)/(l*l), r=l*mix(.22,.045,clamp(t,0.,1.));
    float hole=uAim.w*smoothstep(1.,.72,length(vW-uEye-d*t)/r)*smoothstep(.985,.9,t);
    if(hole>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<hole) discard; }
  float st=vStyle, blank=0., shop=0.; if(st>=64.){blank=1.;st-=64.;} if(st>=32.){shop=1.;st-=32.;} st=floor(st+.5);
  vec3 V=uEye-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float night=uFogK.w, nl=max(dot(N,uSun),0.);
  float sh=nl>0.? shadowAt(vW+N*.6,.0006):0.;
  vec3 amb=mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183;
  float ao=mix(.55,1.,smoothstep(-1.,20.,vW.z));
  vec3 light=uSunCol*nl*sh*.3183+amb*(N.z>.5?1.:ao);
#ifdef HOMES
  { light*=1.-uFogK.w*(N.z>.5?.40:.84); light+=uLit.z*vec3(1.,.90,.80)*(N.z>.5?.94:mix(.07,.34,smoothstep(0.,40.,vW.z))); night=uLit.x; // the glow of the city from its own sky
  }
  float lampK=uLit.y>.004?uLit.y*(1.-(mod(vSide,2.)*.78+floor(vSide/2.)*.90)) /* the lamps stand in the street: little of them gets into the yards */*(.30+1.30*smoothstep(.25,.85,vnoise(vW.xy*.055))):0.; vec3 lamp=vec3(1.,.87,.70)*lampK*(.40*exp(-max(vW.z,0.)/5.)+.06*exp(-max(vW.z,0.)/28.));
#ifdef HQ
  if(uLit.y>.01&&abs(vW.x+480.)<300.&&abs(vW.y-2000.)<460.) lamp+=uLit.y*.62*(screenLight(uGlowA,N)+screenLight(uGlowB,N)+screenLight(uGlowC,N)); // twelve lamps for every pixel: not on a phone, which has no coloured pools on the ground either
#endif
#else
  vec3 lamp=vec3(1.,.87,.70)*night*.3*exp(-max(vW.z,0.)/8.);
#endif
  vec3 alb=vC, emi=vec3(0.), col; float spec=0.;
  vec3 R=reflect(-V,N); float fres=pow(1.-max(dot(N,V),0.),4.);
  vec3 skyc=mix(uFog,uSky,smoothstep(0.,.6,R.z))*mix(1.,.55,night);
#ifdef HOMES
  float far_=mix(.24,.60,uCover.x); // snow in the street and on the roofs: whoever looks down on a tower of glass sees them in its panes
#else
  float far_=.24;
#endif
  vec3 across=far_*(uSunCol*max(uSun.z,0.)*.55+mix(uGround,uSky,.6)*uFogK.z)*.3183; /* street, roofs and the houses on the other side in the light of the hour */ vec3 refl=mix(mix(across,max(across,skyc*.62),smoothstep(-.35,.04,R.z)),skyc,smoothstep(-.02,.26,R.z));
#ifdef HOMES
  refl+=uLit.x*vec3(.052,.043,.036)*(1.-.65*smoothstep(-.1,.7,R.z)); // the lit city in the glass across the street
#endif
#ifdef HOMES
  if(N.z>.45||st>=14.){ alb=homeRoof(N,dist,step(14.5,st)); float white=snowAt(vW.xy,dist)*smoothstep(.35,.75,N.z+ROUGH); alb=mix(alb,mix(vec3(1.05,1.02,.985),vec3(.83,.83,.84),uFogK.w),white); /* by day as bright as the snow in the streets */ alb*=1.-.28*uCover.y*(1.-white); col=alb*(light+lamp*.30); col+=refl*uCover.y*(1.-white)*(.03+.25*fres); }
  else if(mod(vHome.x,32.)>.5) col=homeWall(N,V,dist,light,lamp,refl,fres,sh,emi,spec);
  else
#endif
  if(N.z>.6||st>=14.){
    if(st==15.){ float c=dot(vW.xy,vec2(N.y,-N.x)); alb*=.86+.2*h12(floor(vec2(vW.z*4.,c*1.5))+vSeed); }
    else { float n=vnoise(vW.xy*.35+vSeed)*.5+vnoise(vW.xy*2.1)*.25; alb*=mix(1.,.72+.42*n,smoothstep(2500.,500.,dist)); }
    col=alb*(light+lamp*.4);
  } else if(st==0.||blank>.5){
    float n=vnoise(vec2(vU.x*.7+vSeed,vW.z*.5)); alb*=.86+.2*n; col=alb*(light+lamp);
  } else {
    float bay=2.,fh=3.3,x0=.26,x1=.74,y0=.26,y1=.78,p=.4; bool office=false;
    if(st==2.){bay=2.5;fh=3.5;x0=.24;x1=.76;y0=.24;y1=.75;}
    else if(st==3.){bay=1.6;fh=3.9;x0=.035;x1=.965;y0=.05;y1=.97;p=.4;office=true;}
    else if(st==4.){bay=3.6;fh=2.9;x0=.17;x1=.83;y0=.3;y1=.8;p=.45;}
    else if(st==5.){bay=3.;fh=3.8;x0=.02;x1=.98;y0=.34;y1=.86;office=true;}
    else if(st==6.){bay=2.9;fh=2.8;x0=.32;x1=.68;y0=.32;y1=.8;p=.4;}
    else if(st==7.){bay=4.2;fh=4.4;x0=.12;x1=.88;y0=.28;y1=.82;p=.18;office=true;}
    else if(st==8.){bay=4.7;fh=4.7;x0=.18;x1=.82;y0=.18;y1=.82;}
    else if(st==9.){bay=2.6;fh=3.7;x0=.24;x1=.76;y0=.2;y1=.84;office=true;}
    float len=max(vU.y,.01), nb=floor(len/bay+.25), z=max(vW.z,0.); if(st==3.||st==5.) nb=max(1.,floor(len/bay+.5));
    float cu=vU.x/len*max(nb,1.), cv=z/fh, fu=fwidth(cu)*.6, fv=fwidth(cv)*.6;
    vec2 id=vec2(floor(cu),floor(cv)), f=fract(vec2(cu,cv));
    float far=smoothstep(.35,.95,max(fu,fv));
    float win=box(f.x,x0,x1,min(fu,.3))*box(f.y,y0,y1,min(fv,.3)); win=mix(win,(x1-x0)*(y1-y0),far);
    float nearK=1.-smoothstep(.06,.22,max(fu,fv));
    if(nb<1.) win=0.;
    if(st!=3.&&(id.y+y1)*fh>vTop-(st==6.?.15:.75)) win=0.; if(st==3.) win*=1.-smoothstep(vTop-.35,vTop-.3,z);
    // --- up close: windows sit in the wall (parallax), with frames, blinds and a front door
    float cl=1.-smoothstep(70.,110.,dist), reveal=0., frame=0., blind=0., door=0., dcell=0.; vec2 g2=f, ray=vec2(0.); float hw=h12(id*vec2(1.7,3.1)+vec2(vSeed*1.37+vH.x*7.,vH.y*13.+floor(vU.y*3.+.005)));
    vec2 cell=vec2(len/max(nb,1.),fh); float aa=dist*.0011+.002;
    if(cl>0.){
      vec3 n0=normalize(vN); ray=vec2(dot(V,vec3(n0.y,-n0.x,0.)),-V.z)/max(abs(dot(V,N)),.14); // metres sideways / up per metre into the wall
      if((st==1.||st==2.||st==6.)&&id.y==0.&&shop<.5&&nb>=2.&&id.x==floor(h12(vec2(vSeed,floor(len*3.+.005)))*min(nb,3.))){ dcell=1.; door=box(f.x,.3,.7,fu)*(1.-step(.68,f.y)); win*=step(.8,f.y)*0.; }
      if(win>0.&&st!=3.){
        g2=f+ray*(.17*cl)/cell; vec2 m=min(g2-vec2(x0,y0),vec2(x1,y1)-g2)*cell; float ed=min(m.x,m.y); reveal=(1.-smoothstep(-aa,aa,ed))*cl; frame=(1.-smoothstep(.065-aa,.065+aa,ed))*(1.-reveal)*cl;
        blind=step(.4,fract(hw*29.))*step(y1-(y1-y0)*(.15+.7*fract(hw*17.)),g2.y)*cl;
      }
    }
    // --- wall material
    if(st==1.||st==2.){
      float b=h12(floor(vec2(vU.x*3.+floor(z*9.)*.5,z*9.))); alb*=mix(1.,.86+.26*b,nearK*(1.-.75*cl));
      float br=z/.0677, bk=1.-smoothstep(.25,.7,fwidth(br)); if(bk>0.){ vec2 q=vec2(vU.x/.205+.5*mod(floor(br),2.),br), qi=floor(q), qf=fract(q); float mort=max(step(qf.x,.05),step(qf.y,.15)); alb*=mix(1.,mix(.86+.28*h12(qi+vSeed),1.22,mort),bk); }
      alb*=.93+.12*vnoise(vec2(vU.x*.25+vSeed,z*.18));
      vec2 lw=clamp(vec2(fu,fv),.003,.03); float lint=box(f.x,x0-.05,x1+.05,lw.x)*(box(f.y,y1,y1+.075,lw.y)+box(f.y,y0-.05,y0,lw.y))*(1.-door); alb=mix(alb,mix(alb*1.25,vec3(.5,.46,.4),.45),lint*nearK*step(1.,nb));
      float corn=smoothstep(vTop-1.05,vTop-.95,z)*(1.-smoothstep(vTop-.12,vTop,z)); alb=mix(alb,mod(vSeed,3.)<1.?vec3(.09,.075,.06):alb*1.28,corn*(st==1.?.75:.45));
    } else if(st==6.){ alb*=mix(1.,.9+.13*step(.18,fract(z*4.5)),nearK); }
    else if(st==9.||st==8.){ float pier=st==9.?box(f.x,x0,x1,min(fu,.3)):0.; alb=mix(alb,alb*.62,mix(pier,.5,far)*(1.-win)); }
    else if(st==5.){ alb*=.96; }
    else if(st==7.){ alb*=.9+.18*vnoise(vec2(vU.x*.3+vSeed,z*.3)); }
    if(z<4.&&st!=6.&&st!=3.&&shop<.5) alb=mix(alb,alb*1.12+.02,.6);
    // --- glass
    vec3 glass;
    if(st==3.){
      float pane=.88+.24*hw*(1.-far); vec3 tint=vC*pane; float spand=box(f.y,0.,.26,min(fv,.3))*(1.-far)+.26*far;
      glass=tint*(light*.55)+refl*(tint*1.5+.05)*(.5+.5*fres); glass*=1.-.38*spand; spec=1.;
      alb=vC*.8+.1;
    } else {
      vec3 dark=vec3(.035,.042,.05)+step(.72,hw)*(1.-far)*(1.-cl)*vec3(.16,.15,.13); dark=mix(dark,vec3(.36,.34,.29)*(.75+.5*fract(hw*41.)),blind);
      if(st==7.){ float mu=max(box(fract(f.x*4.),.9,1.1,.08),box(fract(f.y*4.),.9,1.1,.08))*nearK; dark=mix(dark,vec3(.1),mu); }
      if(st==1.||st==2.||st==6.) dark=mix(dark,vec3(.3),box(g2.y,(y0+y1)*.5-.012,(y0+y1)*.5+.012,.004)*nearK);
      glass=dark*light*(1.-.5*reveal)+refl*(.13+.5*fres); spec=.45;
      if(cl>0.){ vec3 fr=mix(vec3(.42,.41,.38),vec3(.05,.05,.055),step(.45,fract(vSeed*.173))); glass=mix(glass,fr*light,frame); glass=mix(glass,alb*light*.42,reveal); spec*=1.-max(frame,reveal); }
    }
    spec*=win;
    col=mix(alb*(light+lamp),glass,win);
    if(door>0.){ vec2 d=vec2((f.x-.5)*cell.x,z); vec3 dc=mix(vec3(.09,.05,.03),mix(vec3(.05,.07,.06),vec3(.12,.02,.02),step(.7,fract(vSeed*.37))),step(.45,fract(vSeed*.71))); float pn=max(step(abs(abs(d.x)-.2),.012)*step(.25,d.y),0.); dc*=1.-.45*pn; vec3 c2=dc*(light+lamp*1.5); c2=mix(c2,vec3(.04)*light+refl*.25+night*vec3(1.,.7,.4)*.5,step(1.95,z)); col=mix(col,c2,door*cl); }
    // --- lights on at night
    if(night>.02){
      float pf=office?mix(.07,.7,step(.7,h12(vec2(id.y*3.7,vSeed*5.1+floor(vU.y+.005))))):p; float lit=step(1.-pf,h12(id*vec2(5.3,2.9)+vSeed*.77+vH*19.+floor(vU.y+.005)));
      float avg=office?.24:p; vec2 k2=exp2(ceil(log2(max(vec2(fu,fv)*2.4,1.)))); float grain=h12(floor(vec2(cu,cv)/k2)*vec2(7.1,3.3)+vSeed+vH*5.); avg*=.12+1.9*grain*grain*grain; vec3 warm=mix(vec3(1.,.6,.27),vec3(1.,.82,.58),fract(hw*7.)); if(office||fract(hw*13.)>.82) warm=mix(warm,vec3(.86,.9,1.),.4);
      emi+=warm*win*mix(lit*(.35+.75*fract(hw*3.)),avg*(.55+1.5*smoothstep(4000.,22000.,dist)),far)*night*(st==3.?.5:.75)*(1.-reveal)*(1.-.8*frame)*(1.-.35*blind);
    }
    // --- shop fronts
    if(shop>.5&&z<4.4&&nb>=1.){
      float sb=max(1.,floor(len/5.5)), su=vU.x/len*sb, sf=fract(su), sw=fwidth(su), hs=h12(vec2(floor(su),vSeed)); float gl=box(sf,.05,.95,sw)*box(z,.5,3.05,.08);
      vec3 sign=.12+.5*vec3(h12(vec2(hs,1.)),h12(vec2(hs,2.)),h12(vec2(hs,3.))); sign*=sign; float sg=box(sf,.04,.96,sw)*box(z,3.15,4.1,.06);
float glow=1., lit2=step(.3,hs);
      vec3 inside=vec3(.04,.045,.05)*light, fr=mix(vec3(.05,.05,.055),vec3(.36,.36,.35),step(.6,fract(hs*7.))); float fm=0., rv=0.;
      if(cl>0.&&gl>0.){ // recessed shop window: posts, a glazed door and a dim interior a few metres deep
        float sl=len/sb, x=sf*sl+ray.x*.22*cl, zz=z+ray.y*.22*cl, w=.9*sl, x0s=.05*sl, bays=max(2.,floor(w/1.35+.5)), bu=(x-x0s)/w*bays; rv=1.-step(x0s,x)*step(x,.95*sl)*step(zz,3.05)*step(.02,zz);
        float px=abs(fract(bu+.5)-.5)*w/bays, dr=step(floor(bu),floor(hs*bays*.99))*step(floor(hs*bays*.99),floor(bu)); fm=max(1.-smoothstep(.035,.035+aa,px),max(step(2.55,zz)*step(zz,2.62),step(zz,.55)*(1.-dr)));
        vec2 bp=vec2(x,zz)+ray*3.; float shelf=step(.12,fract(bp.y*1.6))*vnoise(vec2(bp.x*5.+vSeed,floor(bp.y*1.6)*7.)); vec3 goods=mix(vec3(.5,.42,.33),mix(vec3(.6,.25,.2),vec3(.25,.4,.5),h12(floor(vec2(bp.x*3.,bp.y*1.6)))),.45)*(.25+.9*shelf); goods=mix(goods,vec3(.3,.27,.24),step(bp.y,.15)); glow=mix(1.,.35+1.1*shelf,cl); inside=mix(inside,goods*(.05+.12*light),cl);
      }
      if(cl>0.&&sg>0.){ float sl=len/sb, k=max(1.,4.16/(sl*.9)); vec2 g=vec2((sf-.5)*sl*k/4.16+.5,(z-3.625)*k/.52+.5); if(g.x>.004&&g.x<.996&&g.y>.03&&g.y<.97){ float n=floor(fract(hs*37.7)*32.); vec2 a=vec2(.5,.0625), t=(vec2(mod(n,2.),floor(n*.5))+vec2(g.x,1.-g.y))*a, m=vec2(k/4.16,-k/.52)*a; float on=textureGrad(uWords,t,vec2(dFdx(vU.x),dFdx(z))*m,vec2(dFdy(vU.x),dFdy(z))*m).r; sign=mix(sign,vec3(.88,.85,.76),on*cl); } }
      vec3 base=mix(alb*(light+lamp),mix(mix(inside+refl*(.16+.5*fres),fr*light,fm*cl),alb*light*.4,rv*cl),gl); col=mix(base,sign*(light+lamp*2.),sg);
      emi=emi*step(4.4,z)+night*(gl*vec3(1.,.78,.5)*lit2*.75*glow*(1.-max(fm,rv)*cl)+sg*sign*.9);
    }
  }
  if(st==9.||st==8.||st==2.) emi+=night*vC*vec3(1.,.9,.74)*.55*smoothstep(225.,300.,vTop)*smoothstep(vTop-75.,vTop,vW.z);
  col+=spec*sh*uSunCol*pow(max(dot(R,uSun),0.),90.)*1.1;
  col*=1.+.12*(1.-night); col+=emi; col=min(col,vec3(.62))+.38*(1.-exp(min(vec3(.62)-col,vec3(0.))*2.63)); // what is very bright runs softly into white and keeps its shape
  col=mix(col,uFog,haze(dist));
  float a=uOpacity*vFade; if(a<.999){ float rim=pow(1.-abs(dot(N,V)),2.); a=mix(clamp(a*(.75+.9*rim+(N.z>.6?.25:0.)),0.,1.),a,smoothstep(.3,1.,a)); }
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;

export const GROUND_VS = /* glsl */ `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; /*hill:drape*/gl_Position=projectionMatrix*w; }`;
export const GROUND_FS = /* glsl */ `
varying vec3 vW; uniform sampler2D uWater; uniform vec4 uWaterB, uCover;
void main(){
  float s=(1.-shadowAt(vW,.0004))*uShadowK.w, f=haze(distance(uEye,vW));
  vec2 t=vec2(vW.x-uWaterB.x,uWaterB.y-vW.y)/uWaterB.zw; if(t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.) s*=1.-.72*smoothstep(-6.,22.,(texture2D(uWater,t).r-.502)*510.);   // water hardly shows shadows
  float dn=distance(uEye,vW); if(dn<130.) s=max(0.,s+(vnoise(vW.xy*17.)*.45+vnoise(vW.xy*5.)*.25+vnoise(vW.xy*.7)*.3-.36)*.2*(1.-smoothstep(25.,130.,dn))); // worn pavement under your feet
#ifdef HQ
  float far=1.-smoothstep(350.,1500.,dn); if(far>0.) s=clamp(s+far*(.17*vnoise(vW.xy*.09)+.13*vnoise(vW.xy*.47+7.)*(1.-smoothstep(150.,600.,dn))-.10)*(1.-.5*uFogK.w),0.,1.); // no lawn, yard or street is one flat colour: worn spots, patches of asphalt, damp corners
#endif
  // premultiplied: shadow first, haze on top of it
  float white=min(uCover.x*1.5,1.); s*=1.-.26*white; vec4 c=vec4(mix(mix(vec3(.05,.07,.12),vec3(.07,.13,.23),uLow),mix(vec3(.14,.17,.22),vec3(.13,.18,.29),uLow),white)*s,s); /* snow in the shade is light and blue, as near the ground */ vec4 e=linearToOutputTexel(vec4(uFog,1.));
  gl_FragColor=vec4(c.rgb*(1.-f)+e.rgb*f, c.a*(1.-f)+f);
}`;

export const TWIG_VS = /* glsl */ `
attribute vec4 inst; attribute vec3 axis; attribute float side, rad;
varying vec3 vW; varying vec3 vT; varying vec3 vV; varying float vSide; varying float vS;
uniform float uGrow, uNearR; uniform vec3 uEye;
void main(){
  float s=inst.z*.01*uGrow, a=inst.w*.35, c=cos(a), q=sin(a); mat2 R=mat2(c,q,-q,c); vec3 p=position, d=axis;
  vec3 k=vec3(vec2(1.+.25*sin(inst.w*1.7)),1.+.22*sin(inst.w*2.9)); p.xy=R*p.xy; p*=k; d.xy=R*d.xy; d=normalize(d*k);
  vec3 o=vec3(inst.xy,0.), w=o+p*s; vV=uEye-w; float dist=length(vV); vV/=max(dist,.01); vT=normalize(cross(d,vV)+1e-5);
  float r=max(rad*s,dist*.00042)*(1.-smoothstep(uNearR*.86,uNearR,distance(o.xy,uEye.xy))); // never thinner than a fraction of a pixel, thins out towards the edge of the circle
  vW=w+vT*side*r; vSide=side; vS=inst.w; /*hill:stand*/gl_Position=projectionMatrix*vec4(vW,1.);
}`;
export const TWIG_FS = /* glsl */ `
varying vec3 vW; varying vec3 vT; varying vec3 vV; varying float vSide; varying float vS; uniform vec4 uCover;
void main(){
  float night=uFogK.w, dist=distance(uEye,vW); vec3 N=normalize(vT*vSide+vV*sqrt(max(0.,1.-vSide*vSide)));
  vec3 alb=mix(vec3(.13,.108,.088),vec3(.2,.17,.14),fract(vS*.31))*(.8+.4*vnoise(vec2(vSide*2.+vS,vW.z*9.))); alb=mix(alb,vec3(.74),uCover.x*(.25+.45*max(N.z,0.)));
  float sh=mix(.3,1.,shadowAt(vW+uSun*4.,.0015));
  vec3 col=alb*(uSunCol*max(dot(N,uSun),0.)*sh*.3183+mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183+vec3(1.,.87,.70)*night*.3*exp(-vW.z/8.));
  col=mix(col,uFog,haze(dist)); gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
