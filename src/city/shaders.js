// GLSL shared by buildings, trees and the ground overlay (shadows + haze).
export const COMMON = /* glsl */ `
uniform vec3 uEye, uSun, uSunCol, uSky, uGround, uFog;
uniform vec4 uFogK;      // start, 1/scale, ambient intensity, night
uniform mat4 uShadowM;
uniform vec4 uShadowK;   // centre x, centre y, radius, strength
uniform highp sampler2DShadow uShadow;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float haze(float d){ float t=max(0.,(d-uFogK.x)*uFogK.y); return 1.-exp(-t*sqrt(t)); }
float shadowAt(vec3 w, float bias){
  if(uShadowK.w<=0.) return 1.;
  float e=max(abs(w.x-uShadowK.x),abs(w.y-uShadowK.y))/uShadowK.z; if(e>1.) return 1.;
  vec3 s=(uShadowM*vec4(w,1.)).xyz*.5+.5; s.z-=bias; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.;
#ifdef HQ
  float r=1./2048.; float v=0.;
  v+=texture(uShadow,s+vec3(-.6*r,-.9*r,0.)); v+=texture(uShadow,s+vec3(.9*r,-.6*r,0.)); v+=texture(uShadow,s+vec3(-.9*r,.6*r,0.)); v+=texture(uShadow,s+vec3(.6*r,.9*r,0.)); v*=.25;
#else
  float v=texture(uShadow,s);
#endif
  return mix(v,1.,smoothstep(.85,1.,e));
}
`;

export const BUILD_VS = /* glsl */ `
attribute vec4 position4; attribute vec2 wall; attribute vec4 nor; attribute vec4 look;
varying vec3 vW; varying vec2 vU; varying float vTop; varying vec3 vN; varying vec3 vC; flat varying float vSeed; flat varying float vStyle;
invariant gl_Position;
void main(){
  vec4 w=modelMatrix*vec4(position4.xyz,1.); vW=w.xyz; vTop=position4.w*modelMatrix[2][2];
  vU=wall*.01; vN=nor.xyz/127.; vC=look.rgb/255.; vC*=vC; float g=dot(vC,vec3(.3,.59,.11)); vC=mix(vec3(g),vC,.74)*1.22; vSeed=nor.w; vStyle=look.a;
  gl_Position=projectionMatrix*w;
}`;

export const DEPTH_FS = /* glsl */ `void main(){ gl_FragColor=vec4(1.); }`;

export const BUILD_FS = /* glsl */ `
varying vec3 vW; varying vec2 vU; varying float vTop; varying vec3 vN; varying vec3 vC; flat varying float vSeed; flat varying float vStyle;
uniform float uOpacity;
float box(float f,float a,float b,float w){ return smoothstep(a-w,a+w,f)-smoothstep(b-w,b+w,f); }
void main(){
  float st=vStyle, blank=0., shop=0.; if(st>=64.){blank=1.;st-=64.;} if(st>=32.){shop=1.;st-=32.;} st=floor(st+.5);
  vec3 V=uEye-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float night=uFogK.w, nl=max(dot(N,uSun),0.);
  float sh=nl>0.? shadowAt(vW+N*.6,.0006):0.;
  vec3 amb=mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183;
  float ao=mix(.55,1.,smoothstep(-1.,20.,vW.z));
  vec3 light=uSunCol*nl*sh*.3183+amb*(N.z>.5?1.:ao);
  vec3 lamp=vec3(1.,.66,.36)*night*.3*exp(-max(vW.z,0.)/8.);
  vec3 alb=vC, emi=vec3(0.), col; float spec=0.;
  vec3 R=reflect(-V,N); float fres=pow(1.-max(dot(N,V),0.),4.);
  vec3 skyc=mix(uFog,uSky,smoothstep(0.,.6,R.z))*mix(1.,.55,night); vec3 refl=R.z>0.?skyc:mix(skyc*.55,uGround*.28*(1.-night*.7),smoothstep(0.,-.25,R.z));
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
    // --- wall material
    if(st==1.||st==2.){
      float b=h12(floor(vec2(vU.x*3.+floor(z*9.)*.5,z*9.))); alb*=mix(1.,.86+.26*b,nearK);
      alb*=.93+.12*vnoise(vec2(vU.x*.25+vSeed,z*.18));
      float lint=box(f.x,x0-.05,x1+.05,.03)*(box(f.y,y1,y1+.075,.02)+box(f.y,y0-.05,y0,.02)); alb=mix(alb,mix(alb*1.25,vec3(.5,.46,.4),.45),lint*nearK*step(1.,nb));
      float corn=smoothstep(vTop-1.05,vTop-.95,z)*(1.-smoothstep(vTop-.12,vTop,z)); alb=mix(alb,mod(vSeed,3.)<1.?vec3(.09,.075,.06):alb*1.28,corn*(st==1.?.75:.45));
    } else if(st==6.){ alb*=mix(1.,.9+.13*step(.18,fract(z*4.5)),nearK); }
    else if(st==9.||st==8.){ float pier=st==9.?box(f.x,x0,x1,min(fu,.3)):0.; alb=mix(alb,alb*.62,mix(pier,.5,far)*(1.-win)); }
    else if(st==5.){ alb*=.96; }
    else if(st==7.){ alb*=.9+.18*vnoise(vec2(vU.x*.3+vSeed,z*.3)); }
    if(z<4.&&st!=6.&&st!=3.&&shop<.5) alb=mix(alb,alb*1.12+.02,.6);
    // --- glass
    float hw=h12(id*vec2(1.7,3.1)+vec2(vSeed*1.37+N.x*7.,N.y*13.+floor(vU.y*3.)));
    vec3 glass;
    if(st==3.){
      float pane=.88+.24*hw*(1.-far); vec3 tint=vC*pane; float spand=box(f.y,0.,.26,min(fv,.3))*(1.-far)+.26*far;
      glass=tint*(light*.55)+refl*(tint*1.5+.05)*(.5+.5*fres); glass*=1.-.38*spand; spec=1.;
      alb=vC*.8+.1;
    } else {
      vec3 dark=vec3(.035,.042,.05)+step(.72,hw)*(1.-far)*vec3(.16,.15,.13);
      if(st==7.){ float mu=max(box(fract(f.x*4.),.9,1.1,.08),box(fract(f.y*4.),.9,1.1,.08))*nearK; dark=mix(dark,vec3(.1),mu); }
      if(st==1.||st==2.||st==6.) dark=mix(dark,vec3(.3),box(f.y,(y0+y1)*.5-.018,(y0+y1)*.5+.018,.01)*nearK);
      glass=dark*light+refl*(.13+.5*fres); spec=.45;
    }
    spec*=win;
    col=mix(alb*(light+lamp),glass,win);
    // --- lights on at night
    if(night>.02){
      float pf=office?mix(.07,.7,step(.7,h12(vec2(id.y*3.7,vSeed*5.1+floor(vU.y))))):p; float lit=step(1.-pf,h12(id*vec2(5.3,2.9)+vSeed*.77+N.xy*19.+floor(vU.y)));
      float avg=office?.24:p; vec2 k2=exp2(ceil(log2(max(vec2(fu,fv)*2.4,1.)))); float grain=h12(floor(vec2(cu,cv)/k2)*vec2(7.1,3.3)+vSeed+N.xy*5.); avg*=.12+1.9*grain*grain*grain; vec3 warm=mix(vec3(1.,.6,.27),vec3(1.,.82,.58),fract(hw*7.)); if(office||fract(hw*13.)>.82) warm=mix(warm,vec3(.86,.9,1.),.4);
      emi+=warm*win*mix(lit*(.35+.75*fract(hw*3.)),avg*(.55+1.5*smoothstep(4000.,22000.,dist)),far)*night*(st==3.?.5:.75);
    }
    // --- shop fronts
    if(shop>.5&&z<4.4&&nb>=1.){
      float sb=max(1.,floor(len/5.5)), su=vU.x/len*sb, sf=fract(su), sw=fwidth(su), hs=h12(vec2(floor(su),vSeed)); float gl=box(sf,.05,.95,sw)*box(z,.5,3.05,.08);
      vec3 sign=.12+.5*vec3(h12(vec2(hs,1.)),h12(vec2(hs,2.)),h12(vec2(hs,3.))); sign*=sign; float sg=box(sf,.04,.96,sw)*box(z,3.15,4.1,.06);
      vec3 base=mix(alb*(light+lamp),vec3(.04,.045,.05)*light+refl*(.16+.5*fres),gl); col=mix(base,sign*(light+lamp*2.),sg);
      emi=emi*step(4.4,z)+night*(gl*vec3(1.,.78,.5)*step(.3,hs)*.75+sg*sign*.9);
    }
  }
  if(st==9.||st==8.||st==2.) emi+=night*vC*vec3(1.,.9,.74)*.55*smoothstep(225.,300.,vTop)*smoothstep(vTop-75.,vTop,vW.z);
  col+=spec*sh*uSunCol*pow(max(dot(R,uSun),0.),90.)*1.1;
  col*=1.+.12*(1.-night); col+=emi;
  col=mix(col,uFog,haze(dist));
  float a=uOpacity; if(a<.999){ float rim=pow(1.-abs(dot(N,V)),2.); a=clamp(a*(.75+.9*rim+(N.z>.6?.25:0.)),0.,1.); }
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;

export const GROUND_VS = /* glsl */ `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*w; }`;
export const GROUND_FS = /* glsl */ `
varying vec3 vW; uniform sampler2D uWater; uniform vec4 uWaterB;
void main(){
  float s=(1.-shadowAt(vW,.0004))*uShadowK.w, f=haze(distance(uEye,vW));
  vec2 t=vec2(vW.x-uWaterB.x,uWaterB.y-vW.y)/uWaterB.zw; if(t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.) s*=1.-.72*smoothstep(-6.,22.,(texture2D(uWater,t).r-.502)*510.);   // water hardly shows shadows
  // premultiplied: shadow first, haze on top of it
  vec4 c=vec4(vec3(.05,.07,.12)*s,s); vec4 e=linearToOutputTexel(vec4(uFog,1.));
  gl_FragColor=vec4(c.rgb*(1.-f)+e.rgb*f, c.a*(1.-f)+f);
}`;

export const TREE_VS = /* glsl */ `
attribute vec4 inst; attribute float part;
varying vec3 vW; varying vec3 vN; varying float vPart; varying float vS;
uniform float uGrow; uniform vec2 uSeason; // x: leafless share, y: autumn
void main(){
  float s=inst.z*.01, a=inst.w*.35, c=cos(a), q=sin(a); vec3 p=position; 
  p.xy=mat2(c,q,-q,c)*p.xy; p.xy*=1.+.25*sin(inst.w*1.7); p.z*=1.+.22*sin(inst.w*2.9);
  vec3 o=(modelMatrix*vec4(inst.xy,0.,1.)).xyz; vW=o+p*s*uGrow; vN=normal; vN.xy=mat2(c,q,-q,c)*vN.xy; vPart=part; vS=inst.w;
  gl_Position=projectionMatrix*vec4(vW,1.);
}`;
export const TREE_FS = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying float vPart; varying float vS;
uniform float uOpacity; uniform vec2 uSeason;
void main(){
  float dist=distance(uEye,vW), night=uFogK.w; vec3 N=normalize(vN); float r=fract(vS*.137);
  vec3 leaf=mix(vec3(.075,.135,.04),vec3(.13,.18,.06),r), alb=leaf; bool bare=r<uSeason.x;
  if(r<uSeason.y) alb=mix(vec3(.36,.16,.04),vec3(.42,.28,.06),fract(vS*.31));
  if(bare) alb=mix(vec3(.2,.165,.135),vec3(.27,.23,.185),fract(vS*.31));
  if(vPart<.5) alb=vec3(.11,.085,.065);
  else { float n=h12(floor(vW.xy*2.6)+floor(vW.z*2.6)*17.); alb*=.7+.6*n; if(bare){ alb*=.75+.3*n; if(dist<900.&&n<.5) discard; } if(uOpacity<.99&&n>uOpacity*1.2) discard; }
  float nl=bare?.5+.2*dot(N,uSun):max(dot(N,uSun)*.75+.25,0.); float sh=mix(.35,1.,shadowAt(vW+vec3(0.,0.,1.5),.0015));
  vec3 col=alb*(uSunCol*nl*sh*.3183+mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183+vec3(1.,.66,.36)*night*.16);
  col=mix(col,uFog,haze(dist)); gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
