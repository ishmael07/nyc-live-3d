// What the walls add to their plain materials: how masons laid them, and what a hundred years of rain, soot and repairs did to them. Everything follows rules (where a window, a ledge or a bolt is); the pictures only give the hand that made it.
// The same functions draw a wall from afar (one flat piece) and close by (with real openings): both know where their windows are.
export const GLSL_SKIN = /* glsl */ `
uniform sampler2DArray uSkin; uniform vec2 uSkinK; // K.x how far the pictures have faded in, K.y 1 on a phone. vS: the style of the house (skin/style.js)
vec2 gVw=vec2(0.), gKs=vec2(0.); // slopes over the wall, metres along and up for each metre that a thing stands out: of the look, of the sunlight
float gBond=-1., gJoint=1.; vec3 gBrick=vec3(1.); // how a brick is laid and what tone it has, for solid(): kind of bond (-1 that of the house), factors for joints and bricks
int bits(uint v, int o, int n){ return int((v>>uint(o))&((1u<<uint(n))-1u)); }
// how far the place on the wall moves from one pixel to the next: asked once, because steps in the pattern would spoil it
vec2 kX=vec2(0.), kY=vec2(0.), kW=vec2(1.); float kP=1.; void skinned(vec2 p){ kX=dFdx(p); kY=dFdy(p); kW=abs(kX)+abs(kY)+1e-5; kP=max(kW.x,kW.y); }
/** A look into picture l at q (metres, up is up) that is size metres wide and high. */
vec4 skin(vec2 q, vec2 size, float l){ vec2 s=vec2(1.,-1.)/size; return textureGrad(uSkin,vec3(q*s,l),kX*s*.7,kY*s*.7); }
/** Field i of a picture with n fields: q 0..1 from its lower left corner, size of one field in metres. */
vec4 field(float l, vec2 n, float i, vec2 q, vec2 size){ vec2 c=vec2(mod(i,n.x),floor(i/n.x+.001)), s=vec2(1.,-1.)/(size*n); q=clamp(q,.008,.992); return textureGrad(uSkin,vec3((c+vec2(q.x,1.-q.y))/n,l),kX*s*.7,kY*s*.7); }
/** Lays a carved picture on a surface: its slopes, and dirt and shade in its hollows. */
void carve(inout Surf s, vec4 c, float k){ s.n=normalize(vec3(s.n.xy+(c.rg*2.-1.)*k,max(s.n.z-.25*k,.2))); float a=mix(1.,c.a,k); s.ao*=a; s.c*=.50+.50*a; }
/** The picture on the stone over a window: the middle keeps its shape, the ends stay at the ends, the plain part between them gives way. x from the middle, y from the foot, wh its size */
vec4 lintel(float i, float x, float y, vec2 wh){ float k=.325/wh.y, h=wh.x*.5*k, a=abs(x)*k; a=h>.65?max(min(a,.34),.65-(h-a)):a*.65/h; return field(8.,vec2(2.,8.),i,vec2(.5+sign(x)*a/1.3,y/wh.y),vec2(h>.65?1.3/k:wh.x,wh.y)); }
`;
/** Stone and metal that stand out of the wall: black on top, where soot and water lie, streaks on the face, the under side dull. For all houses. */
export const GLSL_TRIM = /* glsl */ `
void ledged(inout Surf s, vec2 p, float up, float k){ k*=uSkinK.x; if(k<=0.) return; float pale=smoothstep(.10,.38,dot(s.c,vec3(.3,.59,.11))); vec2 z=vec2(2.6,-3.4)/vec2(8.128,16.256); vec4 r=textureGrad(uSkin,vec3(p*z,0.),kX*z*.7,kY*z*.7);
  if(up>.6) s.c*=1.-k*(.20+.34*r.a)*(.45+.55*pale); else if(up<-.5) s.c*=1.-.26*k; else { s.c*=1.-k*min(r.r*1.15,1.)*(.30+.30*pale); s.c=mix(s.c,min(s.c*1.22,vec3(.66)),r.g*pale*.35*k); s.c=mix(s.c,vec3(.15,.066,.028),r.b*.4*k*by(vS.z,0)/255.); } }
/** Iron in the open: paint that has blistered off, rust from there on, dust and the marks of pigeons on what looks up. nz: how much the piece looks up */
void rusty(inout Surf s, vec2 p, float nz, float sd){ float k=uSkinK.x*(.25+.75*by(vS.z,0)/255.), n=m_rag(p*vec2(5.,3.6)+sd*30.,73.)*.62+m_vno(p*vec2(1.1,.45)+sd*11.,74.)*.38, lv=.80-.36*k-.06*step(.7,abs(nz)), w=max(kP*4.,.05), on=smoothstep(lv,lv+w,n); s.c=mix(s.c,mix(vec3(.085,.036,.018),vec3(.215,.100,.046),m_vno(p*vec2(21.,16.),75.)),on*.88); s.r=mix(s.r,.92,on); if(nz>.7) s.c=mix(s.c,vec3(.21,.20,.185),.45*smoothstep(.45,.8,m_vno(p*vec2(3.,5.)+sd*7.,76.))*uSkinK.x); }
/** The carved picture on a lintel. b = foot of the piece on the wall, x from its middle, y from its foot */
void overWindow(inout Surf s, float b, float x, float y, vec2 wh){ int i=bits(vS.x,4,4), kind=bits(vD.z,4,2); if(kind==3&&wh.y>.33) i=6; if(i<1||uSkinK.x<=0.||wh.y<.14||wh.x<.5||wh.x>3.4) return; float t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, l=by(vC.w,2)/100., q=b+wh.y-y1-l; q-=t*floor(q/t+.5); if(b>y1-1.5&&abs(q)<.07) return; if(kind==2){ wh.y*=.46; if(y>wh.y) return; } // that is a sill; a hood has its field below the moulding
  carve(s,lintel(float(i-1),x,y,wh),uSkinK.x*.9); }
`;
export const GLSL_WALLS = /* glsl */ `
struct Spot { float x, l, fy, f, nf, unit; vec2 wh, id; bool on, next, col; };
/** Where a place lies between the windows: x from the middle of its column, floor f that begins at fy with sills l above it; on = this floor has a window here, next = so has the one above. w = the windows of this wall: first, spacing, columns + 256 x storeys, unit */
Spot spotOf(vec2 p, vec4 w, int fl){ Spot s; float t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, up=by(vD.w,3)/50., nb; s.nf=floor(w.z/256.); nb=w.z-s.nf*256.; s.unit=max(w.w,.5); float k=s.unit>vY.x-.3?0.:floor(p.x/s.unit), u=p.x-k*s.unit, i=nb<1.5?0.:clamp(floor((u-w.x)/max(w.y,.01)+.5),0.,nb-1.);
  bool side=(fl&1)!=0; int dr=(fl>>8)&15; s.x=u-(nb<1.5?s.unit*.5:w.x+i*w.y); s.wh=vec2(by(vC.w,0),by(vC.w,1))/50.; s.l=by(vC.w,2)/100.; if((vD.z&128u)!=0u) s.wh.x*=mod(i,2.)>.5?.45:1.; if(side) s.wh.x=min(s.wh.x,1.);
  s.f=max(floor((p.y-y1)/t)+1.,0.); s.fy=s.f<.5?up:y1+(s.f-1.)*t; s.col=nb>.5&&(fl&2)==0&&!(side&&(fl&64)==0&&nb>2.5&&mod(i,2.)>.5); s.on=s.col&&s.f<s.nf&&!(s.f<.5&&(((fl>>2)&7)>0||(dr>0&&int(i+.5)==dr-1))); s.next=s.col&&s.f+1.<s.nf; s.id=vec2(k*nb+i,s.f); return s; }
/** The ledge that the rain drips from on its way down to p: how far above, how far it stands out, a number of its own. */
vec3 ledgeOf(vec2 p, Spot o, bool front){ float t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, z=float(vC.x>>16u)/50., ch=front?float(vE.z&255u)*.01:0., be=float(vE.y&255u); vec3 r=vec3(max(vY.y-(ch>0.?ch:.05)-p.y,0.),ch>0.?float((vE.z>>8u)&255u)*.01:.05,1.);
  if(front&&be>0.){ float i=max(1.,ceil((p.y-y1+t+.12)/(t*be))), y=y1+(i*be-1.)*t-.12; if(i*be<o.nf-.5&&y>=p.y&&y-p.y<r.x) r=vec3(y-p.y,float((vE.y>>16u)&255u)*.005,i+3.); } if(front&&z>0.&&p.y<z&&z-p.y<r.x) r=vec3(z-p.y,.13,2.); return r; }
/** V-shaped channels between big blocks: tilts n towards the joint, returns how deep the place lies, 0..1. */
float channel(vec2 p, vec2 bk, float w, bool up, inout vec3 n){ float r=floor(p.y/bk.y), x=fract(p.x/bk.x+mod(r,2.)*.5)*bk.x, y=p.y-r*bk.y; vec2 e=vec2(up?min(x,bk.x-x):9.,min(y,bk.y-y)), k=smoothstep(vec2(w)+kW*.7,vec2(w*.15),e)*clamp(vec2(w*2.)/kW,0.,1.); n.xy-=vec2(x<bk.x*.5?1.:-1.,y<bk.y*.5?1.:-1.)*k*(1.-.6*smoothstep(vec2(w*.4),vec2(0.),e)); return max(k.x,k.y); }
/** A panel under a window: bronze, iron, brick or terracotta, with its picture. q from its middle and its foot, wh its size */
void panelOf(inout Surf s, vec2 q, vec2 wh){ int i=bits(vS.x,15,5); if(i<1||wh.y<.35) return; float n=max(1.,floor(wh.x/wh.y+.35)), w=wh.x/n, x=q.x+wh.x*.5; carve(s,field(6.,vec2(4.),float(i-1),vec2(fract(x/w),q.y/wh.y),vec2(w,wh.y)),uSkinK.x*.95); }
/** A running band of ornament, y 0..1 from its foot to its top, h its height. */
void bandOf(inout Surf s, float x, float y, float h, float k){ int i=bits(vS.x,20,4); if(i<1||y<0.||y>1.) return; vec2 g=vec2(1.,-1.)/(h*8.); carve(s,textureGrad(uSkin,vec3(x*g.x,(float(i)-clamp(y,.03,.97))/8.,7.),kX*g*.7,kY*g*.7),uSkinK.x*k); }
/** The frieze between the brackets of a cornice, one field for each gap. */
void friezeOf(inout Surf s, float x, float y, float h, float rep){ int i=bits(vS.x,24,3); if(i<1||y<0.||y>1.||rep<.3) return; float w=rep*max(1.,floor(h*2.2/rep+.5)); carve(s,field(8.,vec2(2.,8.),float(7+i),vec2(fract(x/w),y),vec2(w,h)),uSkinK.x*.85); }
/** Kind of surface where one stands: the front has it in its style, a side is bare or painted brick or render. */
int kindOf(int slot){ if(slot!=16) return bits(vS.w,16,4); int k=int(vA.x>>24u), l=int(vA.y>>24u); return k==4?4:k==2&&l==3?7:k==2?3:0; }
vec4 gWorn=vec4(0.,.5,.5,0.); // the picture of the repairs at this place: which load of bricks, soot, washed, new joints
/** Inside the band of stone round a window? a = place from the middle of its foot, h = half its width and its height, w = how wide the band is. 0..1 */
float framed(vec2 a, vec2 h, float w){ float d=max(abs(a.x)-h.x,a.y-h.y); return clamp(min(d,w-d)/kP+.5,0.,1.)*step(0.,a.y+.01); }
/** Inside the sunk field that takes a whole column of windows between two piers? a = place from the middle of its foot, e = half its width and its height, top: round */
float sunk(vec2 a, vec2 e, bool top){ float y=e.y-a.y, d=min(e.x-abs(a.x),min(a.y,y)); if(top&&y<e.x) d=e.x-length(vec2(a.x,e.x-y)); return clamp(d/kP+.5,0.,1.); }
/** Every place on a wall looks into the materials once: which surface sl at which place q. Before that it is worked out what stands there, afterwards the surface is tilted (nk 0: t is added to its slope, 1: n takes the place of it), darkened and shaded.
    how: 0 wall, 1 foot of the house, 2 nothing more to do, 3 band of ornament, 4 panel, 5 trim laid by others (all of it through one call, or the program would hold every material a dozen times) */
struct Cut { int sl, how; vec2 q, t; vec3 n; float nk, c, ao; };
/** The band of cut stone round a window, standing out a hand's breadth, with a small cornice over the windows of the first floors: true if the place lies on it. */
bool surround(inout Cut k, vec2 p, Spot o, vec2 su, int kind){
  float w=min(kind==1?.15:.21,vW.y>.2&&vW.z-floor(vW.z/256.)*256.>1.5?(vW.y-o.wh.x)*.5-.06:.21), d=kind==1?.035:.07; vec2 a=vec2(o.x,p.y-o.fy-o.l), h=vec2(o.wh.x*.5,o.wh.y); if(w<.08||a.y<-.05||a.y>h.y+.75||abs(a.x)>h.x+.7) return false;
  if(kind>1&&o.f<2.5&&w>.13){ float y=a.y-h.y-w, x=h.x+w+.07, o2=.13, yf=y+o2*gVw.y; vec2 g=vec2(abs(a.x+o2*gVw.x),yf); if(g.x<x&&g.y>0.&&g.y<.15){ float e=g.y/.15; k.n=vec3(0.,e<.55?-.9*(1.-e):e>.85?.5:0.,1.); k.nk=1.; k.c=.86+.2*e; return true; } // the small cornice: a hollow, a face, a lip
    if(abs(a.x)<x&&y<=.15&&yf>=.15&&y>0.&&gVw.y>0.){ k.n=vec3(0.,.96,.28); k.nk=1.; k.c=.62; return true; } if(abs(a.x)<x&&y>0.&&yf<=0.){ k.n=vec3(0.,-.96,.28); k.nk=1.; k.c=.55; k.ao=.5; return true; }
    if(abs(a.x+o2*su.x)<x&&y<=0.&&y+o2*su.y>0.) gSh*=.12; if(y<=0.&&y>-.22) k.ao*=.62; }
  vec2 q=a+gVw*d; float f=framed(q,h,w), b=framed(a,h,w); if(f>.5||b>.5){ vec2 g=vec2(abs(q.x)-h.x,q.y-h.y); bool up=g.y>g.x; float e=clamp(max(g.x,g.y)/w,0.,1.), z=clamp(w*.25/kP,0.,1.), sx=sign(q.x);
    if(f>.5){ float t=0.; if(kind==1) t=smoothstep(.90,1.,e)*.7-smoothstep(.12,0.,e)*.5; else t=-smoothstep(.05,.0,abs(e-.36))*.8-smoothstep(.62,.70,e)*smoothstep(.86,.80,e)*.75+smoothstep(.95,1.,e)*.8; k.t=(up?vec2(0.,t):vec2(sx*t,0.))*z; k.c=1.-.35*z*(kind==1?smoothstep(.10,0.,e):smoothstep(.05,0.,abs(e-.36))+smoothstep(.04,0.,abs(e-.64))); }
    else { k.n=vec3(up?0.:sign(gVw.x),up?sign(gVw.y):0.,.3); k.nk=1.; k.c=.80; } // the side of the band
    return true; }
  float c=max(framed(a+su*d,h,w),framed(a+su*d*.5,h,w)); gSh*=1.-.85*c; float e=max(abs(a.x)-h.x,a.y-h.y)-w; if(e>0.) k.ao*=1.-.30*smoothstep(d*2.5,0.,e); return false; }
/** What closes a wall that ends in the open: tiles of clay, stone or sheet metal, and the shadow under their edge. */
void coped(inout Surf s, vec2 p, vec2 su){ float seed=by(vB.z,3), k=vY.y-p.y, h=.085, on=kW.y>h?step(k,kW.y)*h/kW.y:clamp((h-k)/kW.y+.5,0.,1.); if(on<=0.){ if(k<h+.05+.04*max(su.y,0.)) gSh*=.45; return; }
  vec4 g=m_hs4(vec2(seed,5.),53.); vec3 c=g.x<.42?vec3(.235,.110,.070):g.x<.72?vec3(.34,.325,.295):vec3(.20,.21,.215); float l=g.x<.72?.61:2.4, j=clamp(.012/kW.x,0.,1.)*(1.-smoothstep(.006,.006+kW.x,(.5-abs(fract(p.x/l)-.5))*l));
  s.c=mix(s.c,c*(.84+.32*m_hsh(vec2(floor(p.x/l),2.),seed))*(1.-.5*j),on); s.n=normalize(mix(s.n,vec3(0.,k<h*.5?.35:-.2,1.),on)); s.r=mix(s.r,g.x<.72?.8:.5,on); }
/** The bare wall at p, as the masons left it and as others mended it. su = metres along and up that a shadow falls for each metre out. raw: 1 the plain trim of the house, 2 its plain surface, for places that others shape */
Surf masonry(int slot, vec2 p, Spot o, bool front, vec2 su, int raw){
  const float CW=.2032, CH=.0677333; int kd=int(vA.x>>24u), kind=kindOf(slot), head=bits(vS.x,0,4), quoin=bits(vS.x,8,2), crest=bits(vS.x,10,3), belt=bits(vS.x,13,2), foot=bits(vS.x,27,3); bool brick=kd==1||kd==4, turn=false, deep=false;
  float seed=by(vB.z,3), t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, zone=float(vC.x>>16u)/50., soot=by(vA.z,3)/255., H=vY.y-(front?float(vE.z&255u)*.01:0.), edge0=0., yh=9., ax=9., hw=0.; vec2 off=vec2(floor(seed*.251)*CW,floor(mod(seed*7.,96.))*CH*2.); vec3 edge=vec3(0.); vec4 X=vec4(0.);
  gBrick=vec3(1.); gBond=-1.; gJoint=1.; gWorn=vec4(0.,.5,.5,0.); Cut k=Cut(slot,0,p,vec2(0.),vec3(0.,0.,1.),0.,1.,1.);
  if(raw>0){ k.how=2; if(raw<2) k.sl=1; }
  else {
    float add=by(vS.w,0), tn=by(vS.w,1)/128.; if(add>0.&&o.f>=add) gBrick=vec3(tn,tn*mix(1.,tn,.35),tn*mix(1.,tn,.6)); if(kP<1.&&uSkinK.y<.5) gWorn=skin(p+off,vec2(13.0048),3.);
    if((front||kd==5)&&p.y<zone&&p.y>=0.) k.how=1;
    // piers from the base to the frieze, the windows between them in fields that lie a hand deeper; round arches over the upper ones at some houses
    int pier=k.how<1&&front?bits(vS.w,22,2):0; if(pier>0&&vW.y>.2&&kP<.35){ float nb=mod(vW.z,256.), be=float(vE.y&255u), g=be>0.?floor((max(o.f,1.)-1.)/be):0., f0=g*be, f1=be>0.?min(f0+be,o.nf-1.):o.nf-1., yb=y1+f0*t+max(o.l-.42,.12), yt=y1+(f1-1.)*t+o.l+o.wh.y, w2, x=o.x, D=.11; bool top=pier==2&&be<.5;
      if(pier<3||nb<1.5) w2=min(o.wh.x*.5+.26,(nb>1.5?vW.y:o.unit)*.5-.22); else { float u=o.unit>vY.x-.3?p.x:mod(p.x,o.unit), m=vW.x+(nb-1.)*vW.y*.5; w2=min((nb-1.)*vW.y*.5+o.wh.x*.5+.26,o.unit*.5-.24); x=u-m; } yt+=top?max(w2-.10,.34):.34;
      if(p.y>yb-.1&&p.y<yt+.4&&w2>.4&&f1>f0+.5){ vec2 a=vec2(x,p.y-yb), e=vec2(w2,yt-yb), q2=a-gVw*D; float in_=sunk(a,e,top); if(in_>.5){ bool side_=sunk(q2,e,top)<.5; if(!side_) p-=gVw*D; float l=min(sunk(q2+su*D,e,top),sunk(q2+su*D*.5,e,top)); gSh*=mix(.10,1.,l); vec2 r=vec2(e.x-abs(q2.x),e.y-q2.y); if(top&&r.y<e.x) r.x=e.x-length(vec2(q2.x,e.x-r.y)); edge0=smoothstep(D*2.2,0.,min(r.x,r.y));
          k.q=p; if(side_){ bool ud=top&&e.y-a.y<e.x?abs(q2.x)<e.x*.7:abs(q2.x)<e.x-.002; k.how=2; k.q.x+=a.x-q2.x; k.t=ud?vec2(0.,sign(gVw.y)*3.):vec2(sign(gVw.x)*3.,0.); k.c=ud?.72:.86; k.ao=.75; } } } }
    if(k.how<1){
      // which hands were at work here since: bricks of another load in a patch, joints raked out and filled anew
      float mend=max(by(vS.y,2)/255.,front?0.:.55)*uSkinK.x*(1.-smoothstep(.12,.6,kP)); if(mend>0.&&brick&&uSkinK.y<.5){ float d=gWorn.r; if(kP<.045){ float r=floor(-p.y/CH), a=mod(r,2.)*CW*.5; d=textureLod(uSkin,vec3(vec2((floor((p.x-a)/CW)+.5)*CW+a+off.x,(r+.5)*CH-off.y)/13.0048,3.),0.).r; } d*=4.;
        vec3 c=d<1.?mix(vec3(1.),vec3(.70,.67,.66),d):d<2.?mix(vec3(.70,.67,.66),vec3(1.20,1.12,1.04),d-1.):d<3.?mix(vec3(1.20,1.12,1.04),vec3(1.10,.88,.78),d-2.):mix(vec3(1.10,.88,.78),vec3(.84,.88,.92),d-3.); gBrick*=mix(vec3(1.),c,mend); gJoint=mix(1.,mix(.78,1.45,gWorn.a),mend); }
      yh=p.y-o.fy-o.l-o.wh.y; ax=abs(o.x); hw=o.wh.x*.5; // yh: height over the head of the window
      if(brick){ // bricks that stand on end over the openings, arches of two rings, whole belts of soldiers
        bool win=o.on&&yh>=0., plain_=!front||((vD.z>>4u)&3u)==0u; // no stone over the window
        if((head==1&&win&&plain_&&yh<CW&&ax<hw+.1016)||(belt>0&&belt<3&&yh>=0.&&yh<CW&&o.f<o.nf&&(belt>1||o.f<.5||abs(o.f-1.)<.1))){ k.q=vec2(yh,o.x+8.128); turn=true; }
        else if(head==2&&win&&plain_){ float w=hw+.06, h=w*.30, R=(w*w+h*h)/(2.*h); vec2 v=vec2(o.x,yh+R-h); float r=length(v)-R; if(r>0.&&r<CW&&ax<w+.12&&yh>-.02){ k.q=vec2(r,atan(v.x,v.y)*(R+.1)+8.128); turn=true; } }
        else if(belt==3&&o.on&&p.y<o.fy+o.l&&p.y>o.fy+o.l-CW*.5&&ax<hw+.1){ k.q=vec2(p.y-o.fy-o.l+CW*.5,o.x+8.128); turn=true; } }
      // a course of terracotta under a belt, a carved field between two windows, the frame of cut stone
      if(front&&kP<.4){ vec3 G=ledgeOf(p,o,front); if(G.z>1.5&&G.x<.254&&G.x>0.&&bits(vS.x,20,4)>0){ k.how=3; k.sl=1; k.q=p; X.x=1.-G.x/.254; }
        else if(bits(vS.x,15,5)>0&&((vD.z>>24u)&1u)==0u&&o.next&&(o.on||o.f<.5)){ float gap=t-o.wh.y, h=min(gap-.70,.62), w=min(o.wh.x,h*2.4), y=yh-(.46+gap-.24-h)*.5; if(h>.26&&yh>0.&&y>0.&&y<h&&ax<w*.5){ k.how=4; k.sl=kd==3?0:1; k.q=p; X=vec4(o.x,y,w,h); } } }
      int fr=k.how<1&&front&&o.on&&kP<.16?bits(vS.w,20,2):0; if(fr>0&&surround(k,p,o,su,fr)){ k.how=2; k.sl=1; k.q=p; } }
    if(k.how<1){
      float yy=p.y-(H-(H<vY.y-.01?.0:.14)-.86); // the ornament that bricklayers put under the top of a wall
      if(crest>0&&brick&&front&&yy>0.&&yy<.72&&!turn&&vY.x>2.5){
        if(crest>2&&crest<5){ bool bays=o.unit>vY.x-.3&&vW.y>1.; float w=bays?vW.y*.5-.22:1.1, x=bays?o.x:mod(p.x,2.6)-1.3; vec2 e=vec2(w-abs(x),min(yy-.09,.63-yy)); if(min(e.x,e.y)>0.&&p.x>.2&&p.x<vY.x-.2){ deep=true; float up=(.63-yy)/max(su.y,.01), sd=(su.x>0.?w-x:w+x)/max(abs(su.x),.01); gSh*=smoothstep(.030,.055,min(up,sd)); edge.z=smoothstep(.10,0.,min(e.x,.63-yy));
            if(crest==3){ vec2 g=floor(vec2(x+CW*8.,yy-.09)/CW); if(mod(g.x+g.y,2.)>.5){ k.q=vec2(yy-.09-g.y*CW,x+8.128*2.); turn=true; } } } }
        else if(crest<3){ float r=yy-.36; if(r>0.&&r<CH*2.){ float x=p.x/CW, a=fract(x)-.25, w=max(kW.x/CW,.02), on=mix(clamp((.25-abs(a))/w+.5,0.,1.),.5,smoothstep(.4,1.1,w)); if(crest==1){ gBrick*=mix(.52,1.06,on); gSh*=mix(.08,1.,on); } else { float f=fract(x*1.5)*2.-1.; edge=vec3(sign(f)*.62*(1.-smoothstep(.3,.8,w)),0.,.3*(1.-abs(f))); } } else if(r<=0.&&r>-.012-.05*max(su.y,0.)) gSh*=crest==1?.45:.7; } }
      if(crest==5&&brick&&front&&p.y>y1&&yy<.4){ float r=floor(-p.y/CH), b=floor((p.x-mod(r,2.)*CW*.5)/CW)*2.+mod(r,2.); gBrick*=mix(.95,min(mod(b+r,14.),mod(b-r,14.))<1.?.62:1.,smoothstep(.034,.012,kP)); } // a net of dark headers
      // a plain sill of stone at the windows of a side wall, if the house has none of its own
      if(!front&&o.on&&((vD.z>>6u)&1u)==0u&&kd!=7&&kd!=6&&ax<hw+.09){ float y=yh+o.wh.y; if(y<0.&&y>-.10){ k.how=2; k.sl=1; k.q=p; k.t=vec2(0.,smoothstep(-.03,0.,y)*.9-smoothstep(-.07,-.10,y)*.5); k.c=.96; } else if(y<=-.10&&y>-.10-.05*max(su.y,.3)) gSh*=.4; }
      // blocks of stone at the corners of a brick house
      if(quoin==1&&brick&&front&&!turn&&vY.x>4.&&p.y<H-.1){ bool left=p.x<vY.x*.5; float e=left?p.x:vY.x-p.x, r=floor(p.y/.4064), w=mod(r,2.)<.5?.61:.41, y=p.y-r*.4064; if(e<w){ vec2 d=vec2(w-e,min(y,.4064-y)), j=smoothstep(vec2(.010)+kW,vec2(.003),d)*clamp(vec2(.014)/kW,0.,1.); k.how=2; k.sl=1; k.q=p+vec2(r*3.1,0.); k.t=vec2((left?1.:-1.)*j.x,(y<.2?-1.:1.)*j.y)*.5; k.c=(.94+.12*m_hsh(vec2(r,left?1.:2.),seed))*(1.-.45*max(j.x,j.y)); }
        else if(e<w+.03*max(left?-su.x:su.x,0.)) gSh*=.35; } } }
  if(turn&&k.how<1){ k.q.x+=mod(floor(-k.q.y/CH),2.)*CW*.5; gBond=0.; }
  Surf s=solid(k.sl,k.q,vec3(0.)); gBond=-1.;
  if(k.how>1){ s.n=k.nk>.5?normalize(k.n):normalize(vec3(s.n.xy+k.t,s.n.z)); s.c*=k.c; s.ao*=k.ao; if(k.how==3) bandOf(s,p.x,X.x,.254,1.); if(k.how==4) panelOf(s,X.xy,X.zw); return s; }
  if(k.how==1){ if(foot==1||foot==2){ float d=channel(p,vec2(1.05,.5),.024,foot>1,s.n); s.n=normalize(s.n); s.c*=1.-.42*d; s.ao*=1.-.4*d; gSh*=1.-.75*smoothstep(.55,.95,d); }
    else if(foot==3){ vec4 a,n; vec2 u=vec2(p.x,-p.y)*.16+seed*.013, h=m_hs4(vec2(floor(p.x/1.05+mod(floor(p.y/.5),2.)*.5),floor(p.y/.5)),71.).xy; m_smp(u+h,kX*vec2(.16,-.16),kY*vec2(.16,-.16),3.,a,n); s.n=normalize(vec3(s.n.xy+n.xy*vec2(1.,-1.)*1.9,s.n.z)); s.c*=.82+.36*a.g; } return s; }
  s.ao*=k.ao*(1.-.45*edge0); s.c*=1.-.16*edge0; if(turn) s.n.xy=s.n.yx; if(deep||edge.x!=0.||edge.z>0.){ s.n=normalize(vec3(s.n.x+edge.x,s.n.yz)); s.ao*=1.-.55*edge.z; s.c*=1.-.22*edge.z; }
  if(quoin==2&&brick&&front){ float e=min(p.x,vY.x-p.x), y=mod(p.y,CH*6.); if(e<.62){ float d=max(smoothstep(CH+kW.y,CH*.8,y),smoothstep(.62-kW.x,.62,e)*.6)*clamp(CH/kW.y,0.,1.); s.c*=1.-.40*d; gSh*=1.-.6*d*step(.2,su.y); } } // corners of brick with every sixth course set back
  if(head==4&&o.on&&yh>=0.&&yh<.016&&ax<hw+.15) s.c=mix(s.c,vec3(.085,.040,.022),.8*clamp(.016/kW.y,0.,1.)); // the edge of the steel that carries the bricks
  if(vY.y>1.&&(front?float(vE.z&255u)<.5:kd!=5)&&kd!=6&&kd!=7) coped(s,p,su);
  if(kind==3&&kP<.05&&uSkinK.y<.5){ vec2 g=abs(fract(p/vec2(1.2,.6)-.25)-.5)*vec2(1.2,.6); float d=length(vec2(.6,.3)-g); s.c*=1.-.72*smoothstep(.013+kP,.010,d); } // the holes of the ties that held the forms of the concrete
  return s; }

/** Render on a wall: the lifts in which it was laid on, fields of another mix where it was mended, cracks that wander from the corners of the windows, damp at the foot. */
void rendered(inout Surf s, vec2 p, Spot o, float seed, bool phone){
  float K=uSkinK.x, L=1.7+.5*fract(seed*.37), w=(m_vno(vec2(p.x*.9,seed),62.)-.5)*.10, y=(p.y+w)/L+fract(seed*.71), i=floor(y), e=min(fract(y),1.-fract(y))*L; s.c*=1.+K*(.13*(m_hsh(vec2(i,seed),61.)-.5)+.16*(m_vno(p*vec2(.22,.31)+seed,63.)-.5)+.10*(m_vno(p*vec2(1.9,1.3)+seed,64.)-.5)); s.c*=1.-.16*K*(1.-smoothstep(.0,.03+kP,e))*clamp(.05/kP,0.,1.);
  vec2 c=vec2(3.7,2.6), g=p/c+vec2(seed*.13,seed*.29), q=(fract(g)-.5)*c; vec4 h=m_hs4(floor(g),65.); vec2 z=vec2(.45+1.15*h.y,.35+.75*h.z), d=z-abs(q+(vec2(m_vno(p*3.1,66.),m_vno(p*3.1+9.,66.))-.5)*.14); float on=smoothstep(0.,.02+kP,min(d.x,d.y))*step(h.x,.30)*K, rim=on*(1.-smoothstep(.0,.05+kP,min(d.x,d.y))); s.c*=mix(vec3(1.),h.w<.5?vec3(1.17,1.16,1.14):vec3(.80,.81,.82),on); s.c*=1.-.14*rim; s.n=normalize(mix(s.n,vec3(0.,0.,1.),on*.6));
  if(!phone&&kP<.05){ vec4 f=skin(p*vec2(.8,.7)+seed,vec2(4.064),4.); float near=o.on||o.next?smoothstep(1.6,.2,max(abs(o.x)-o.wh.x*.5,0.)):.5; s.c*=1.-.60*K*f.g*near*smoothstep(.045,.012,kP); }
  float da=smoothstep(1.25,.05,p.y+(m_vno(vec2(p.x*1.4,seed),67.)-.5)*.9)*K; s.c*=1.-da*vec3(.30,.27,.31); }
/** What rain, soot, rust, lime, hands and plants left on a wall. */
/** The sides of a stoop and its risers: the skin of the stone scales off where salt and splashing water reach it. */
void trodden(inout Surf s, vec2 p, float nz, float sd){ float K=uSkinK.x; if(K<=0.||abs(nz)>.3||kP>.12) return; vec4 f=skin(p+vec2(sd*.37,sd*.19),vec2(4.064),4.); float lo=smoothstep(.95,.05,p.y+(f.a-.5)*.5), lv=(.035+.33*lo)*K, w=max(kP*3.,.02), on=smoothstep(lv+w,lv-w*.3,f.r), pl=smoothstep(.16,.42,dot(s.c,vec3(.333))), ri=smoothstep(lv-.05,lv,f.r)*on*clamp(.012/kP,.25,1.)*(1.-.4*pl);
  s.c=mix(s.c,s.c*mix(vec3(1.20,1.08,.98),vec3(1.13,1.06,.95),pl)*(mix(.70,.84,pl)+.42*f.a),on*.85); s.c*=(1.-.34*ri)*(1.-.38*K*smoothstep(.42,.0,p.y+(f.a-.5)*.3))*(.93+.14*f.a); s.n=normalize(vec3(s.n.xy*(1.+.8*on),s.n.z)); s.ao*=1.-.3*ri; if(uSkinK.y<.5) s.c*=1.-.5*f.g*step(100.,sd)*smoothstep(.03,.01,kP); }
void aged(inout Surf s, vec2 p, Spot o, bool front, int fl, vec2 su){
  float K=uSkinK.x; if(K<=0.) return; float seed=by(vB.z,3), soot=by(vA.z,3)/255., st=max(by(vS.y,0)/255.,front?0.:.62)*K, cr=by(vS.y,1)/255.*K, lum=dot(s.c,vec3(.3,.59,.11)), pale=smoothstep(.12,.40,lum), t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, dk=0., wa=0., ru=0.; bool phone=uSkinK.y>.5; vec4 h=m_hs4(vec2(seed,7.),52.); vec3 G=ledgeOf(p,o,front); float top=vY.y-p.y;
  vec4 r=skin(p+h.xy*vec2(8.,16.),vec2(8.128,16.256),0.); float hi=.45+.55*smoothstep(16.,0.,top); dk+=r.r*hi*.8+max(gWorn.g-.42,0.)*(.35+soot); wa+=r.g*hi*.7+max(gWorn.b-.55,0.)*.9; s.c*=1.+(r.a-.5)*.10*st;
  { int kd=int(vA.x>>24u); float a=kd==1?1.:kd==4?.30:0., l=log2(max(max(kW.y/.045,kW.x/.135),1.)); // where a pixel is larger than a brick its grain stays as dashes along the courses, coarser and fainter with the distance
    if(a>0.){ float on=smoothstep(.016,.042,kP)*(1.-smoothstep(2.,4.,l)); if(on>0.){ float k=floor(l); vec2 c=vec2(.2032,.0677333)*exp2(k); s.c*=1.+(mix(m_hsh(floor(p/c),seed+60.),m_hsh(floor(p*.5/c),seed+61.),l-k)-.5)*a*on*.32*exp2(-.8*l); }
      float r=floor(p.y/1.0837), x=floor(p.x/3.1+4.*m_hsh(vec2(r,seed),68.)); s.c*=1.+a*(1.-smoothstep(.25,.6,kP))*((m_hsh(vec2(r,seed+9.),69.)-.5)*.070+(m_hsh(vec2(x,r+seed*3.),70.)-.5)*.060); } // what was laid in one go from one scaffold
    s.c*=1.+K*.13*(gWorn.b-gWorn.g); } // wide fields that the rain reaches or never does
  // under the ledge: threads of water where it runs over, a dark crust where no rain ever comes
  float d=max(G.x-G.y*.35,0.); if(d<8.){ vec4 c=skin(vec2(p.x+m_hsh(vec2(G.z,seed),53.)*8.,-d),vec2(8.128),1.); float w=.55+min(G.y,.5); dk+=c.r*w; wa+=c.g*w; ru+=c.b*(.2+.8*by(vS.z,0)/255.); float dry=smoothstep(.10+G.y*1.5,.0,G.x)*(1.-.75*c.a); s.c*=1.-cr*(.16+.50*pale)*dry; }
  // under the ends of each sill, below the machines in the sleeves and the bolts of the fire escape
  bool below=p.y<o.fy+o.l; float dn=(below?o.fy:o.fy+t)+o.l-.13-p.y, e=abs(o.x)-o.wh.x*.5-.07; if((below?o.on:o.next)&&dn>0.&&dn<1.9&&e<.46){ vec2 id=o.id+vec2(0.,below?0.:1.); vec4 g=m_hs4(id*vec2(2.,1.)+vec2(o.x>0.?1.:0.,seed*3.),54.), c=field(2.,vec2(8.,4.),floor(g.x*31.99),vec2(.5+max(e,-.46),1.-dn/(1.2+.8*g.y)),vec2(sign(o.x),1.)*vec2(1.,1.2+.8*g.y)); float k=.35+.9*g.z, li=by(vS.z,1)/255.*K; dk+=c.r*k; if(li>0.) s.c=mix(s.c,vec3(.50,.485,.45),c.a*li*k*(1.-pale*.8)); }
  if((vD.z&128u)!=0u&&o.next&&front){ float x=o.x+(o.wh.x>2.?o.wh.x*.5-.4:0.), y=dn-.42; if(y>0.&&y<1.8&&abs(x)<.48){ vec4 g=m_hs4(o.id+vec2(seed,1.),55.), c=field(2.,vec2(8.,4.),floor(g.x*31.99),vec2(.5+x*(g.y>.5?1.:-1.),1.-y/1.8),vec2(1.,1.8)); dk+=c.g*step(g.z,.55); ru+=c.g*step(.8,g.z)*.6; } }
  if((fl&32)!=0&&!phone&&vW.y>0.){ float fw=vW.y+o.wh.x+.7, yb=y1+o.l-.12, lv=floor((p.y-yb)/t), y=yb+(lv+1.)*t-p.y, nb=mod(vW.z,256.), n=max(1.,floor(o.unit/((vE.w>>24u&1u)!=0u?7.:o.unit>13.?11.:99.)+.5)), u=o.unit>vY.x-.3?p.x:mod(p.x,o.unit), g0=clamp(floor((u-vW.x+.5*vW.y)/(vW.y*nb)*n),0.,n-1.), x0=vW.x+clamp(floor((g0+.5)*nb/n-.5),0.,max(nb-2.,0.))*vW.y-o.wh.x*.5-.35, a=clamp(floor((u-x0)/fw*2.+.5),0.,2.), x=u-x0-a*fw*.5; if(y<1.9&&abs(x)<.48&&p.y>yb-t){ vec4 g=m_hs4(vec2(a+g0*3.,lv+seed),56.); ru+=field(2.,vec2(8.,4.),floor(g.x*31.99),vec2(.5+x,1.-y/1.9),vec2(1.,1.9)).b*(.3+g.y); } }
  s.c*=1.-min(dk,1.)*st*mix(.62,.72,pale); s.c=mix(s.c,min(s.c*vec3(1.26,1.24,1.20)+.012,vec3(.66)),min(wa,1.)*st*(.25+.6*pale)); s.c=mix(s.c,vec3(.150,.066,.028),min(ru,1.)*.62*min(K,by(vS.z,0)/255.+.35)); s.r=mix(s.r,.95,min(dk+ru,1.)*.3);
#ifndef OUT2_OFF
  if(front&&!phone&&p.y<1.7&&kP<.03){ /* the foot of a wall drinks from the sidewalk: dark and damp below, a white rim of salt where the water dries, splashes of the rain and of passing cars */
    int kd=int(vA.x>>24u); float k=(kd==3?.35:1.)*K*(1.-smoothstep(.015,.03,kP)), z=m_vno(vec2(p.x*.55,seed),75.)*.55+m_vno(vec2(p.x*2.7,seed+4.),76.)*.30+m_vno(p*vec2(11.,8.),77.)*.15, y=p.y-(.06+.95*z*(.35+.65*h.z)), sp=m_vno(p*vec2(27.,19.)+seed,78.);
    float damp=smoothstep(.10,-.16,y), rim=smoothstep(-.10,.02,y)*smoothstep(.16,.03,y)*smoothstep(.38,.72,sp*.6+m_vno(p*vec2(5.,2.1)+seed,79.)*.4); s.c*=1.-damp*(.22+.14*pale)*k; s.c=mix(s.c,vec3(.43,.42,.395),rim*k*mix(.34,.16,pale)*(kd==4?.4:1.)); s.c=mix(s.c,vec3(.105,.094,.078),k*smoothstep(.62,.80,sp)*smoothstep(.55,.0,p.y)*.40); s.r=mix(s.r,.80,damp*.3*k); }
#endif
  // paint that lets go of the wall, the skin of a brownstone that scales off in leaves
  int kind=kindOf(front?0:16); float peel=(front||kind==4?by(vS.y,3)/255.*(kind==4?.80:1.):kind==7?.30*step(.5,h.z):0.)*K; vec2 fs=vec2(kind==4?2.032:4.064); if(peel>0.&&kP<.35){ vec4 f=skin(p+h.wx*4.,fs,4.); float low=(kind==4?.62:1.)*(smoothstep(3.2,.2,p.y)*.30+smoothstep(1.6,0.,top)*.22+(o.on||o.next?smoothstep(.7,0.,dn)*step(0.,dn)*smoothstep(.3,-.1,e)*.22:0.)+max(gWorn.g-.45,0.)*.9), lv=peel*((kind==4?.05:.16)+low)*(kind==1?.8:kind==7?smoothstep(.55,.72,m_vno(p*vec2(.19,.16)+seed*7.,62.))*1.15:1.), /* render comes off in one or two places of a house, not in spots all over it */ w=max(kP*3.,.02), on=smoothstep(lv+w,lv-w*.3,f.r)*(kind==7?smoothstep(.0,.03,lv):1.); if(on>0.){
      float ri=smoothstep(lv-.10,lv,f.r)*on; if(kind==1){ s.c=mix(s.c,sq(vA.x)*vec3(1.34,1.20,1.12)*(.80+.40*f.a),on); s.c*=1.-.35*ri; s.n=normalize(vec3(s.n.xy*(1.+.7*on),s.n.z)); s.ao*=1.-.3*ri; }
      else { vec3 u=kind==5?vec3(.105,.050,.028):(h.x<.4?vec3(.36,.33,.28):h.x<.55?vec3(.24,.27,.23):vec3(.200,.112,.082))*(.8+.4*r.a); s.c=mix(s.c,u,on*.92); s.c*=1.-.3*ri*on; s.r=mix(s.r,.92,on); } }
    if(!phone&&kind==1) s.c*=1.-.55*f.g*step(.5,h.y)*smoothstep(.03,.01,kP); }
  if(kind==7) rendered(s,p,o,seed,phone); if(kind==8){ vec4 g=m_hs4(floor(p/vec2(1.525,1.52))+seed*9.,63.); float v=m_vno(p*vec2(.11,.045)+seed*5.,64.)*.72+g.y*.28; s.c*=.70+.55*g.x; s.c=mix(s.c,vec3(.115,.20,.165)*(.8+.4*g.z),smoothstep(.62,.80,v)*.62*K); s.r=.48; } /* sheets of copper, each of its own brown, some of them on the way to green */
  // hands: names in marker and spray low on walls without a window
  float tg=by(vS.z,2)/255.; if(tg>0.&&p.y<2.7&&p.y>.25&&(fl&2)!=0&&!phone&&kP<.08){ float a=floor(p.x/1.7); vec4 g=m_hs4(vec2(a,seed),57.); vec2 q=vec2(fract(p.x/1.7)*1.7-.35-.3*g.y,p.y-.75-.9*g.z)/vec2(.95,.475); if(g.x<tg&&min(min(q.x,1.-q.x),min(q.y,1.-q.y))>0.){ float w=max(kP*1.6,.05), k=smoothstep(.5-w,.5+w,field(5.,vec2(4.,8.),floor(g.w*31.99),q,vec2(.95,.475)).r), i=fract(g.w*57.), j=fract(g.w*91.); s.c=mix(s.c,i<.45?vec3(.02):i<.65?vec3(.62):j<.4?vec3(.30,.03,.03):vec3(.05,.10,.28),k*.85*K); s.r=mix(s.r,.5,k); } }
  // ivy that climbs from the yard, round the windows
  float iv=by(vS.z,3)/255.; if(iv>0.&&K>.5){ float side=h.y<.5?p.x:vY.x-p.x, n=m_vno(p*vec2(.55,.35)+seed,58.)*.65+m_vno(p*2.3,59.)*.35, up=iv*(vY.y+2.)*(1.15-side/max(vY.x*(.5+.6*h.z),3.)), cov=clamp((up-p.y)*.22+(n-.5)*1.5,0.,1.); vec2 w=vec2(abs(o.x)-o.wh.x*.5,max(o.fy+o.l-p.y,p.y-o.fy-o.l-o.wh.y)); cov*=smoothstep(.02,.32,(o.on?max(w.x,w.y):9.)+(n-.5)*.4); if(cov>.01){ vec4 c=skin(p,vec2(2.032),10.); float on=smoothstep(cov-.04-kP,cov-.06,1.-c.a); if(on>0.){ s.c=mix(s.c*.45,mix(vec3(.018,.030,.010),vec3(.115,.165,.055),c.b*c.b)*(.7+.6*n),on); s.n=normalize(mix(s.n,vec3((c.rg*2.-1.)*1.3,.75),on)); s.r=mix(s.r,.55,on); s.ao*=mix(1.,.45+.55*c.b,on); } } }
}
`;
/** What stands on the roofs (skin/rooftop.js). The numbers of a piece: vW.x foot, vW.y height and a number of its own (tagged), vW.w length. */
export const GLSL_ROOF = /* glsl */ `
vec2 tagged(){ int k=int(vW.y*100.+.5); return vec2(float(k&255)*.05,float(k>>8)); }
/** The barrel of a water tank: staves of cedar gone grey, hoops that stand closer where the water presses harder, dark threads where it finds its way out. q: round it and up from its foot, h its height */
void barrel(inout Surf s, vec2 q, float h, float id){
  vec4 g=m_hs4(vec2(id,1.),91.); float i=floor(q.x/.142), e=.071-abs(fract(q.x/.142)-.5)*.142, y=clamp(q.y/h,0.,1.), hz=smoothstep(.02,.12,kW.x); vec4 r=m_hs4(vec2(i,g.w*99.),92.);
  vec3 c=g.y>.86?vec3(.33,.195,.105):mix(vec3(.135,.108,.085),vec3(.225,.205,.180),g.x); c*=mix(.78+.44*r.x,1.,hz)*(.85+.30*m_vno(vec2(q.x*9.,q.y*.7),93.)); s.c=c*(.72+.28*s.c/max(vec3(.19,.12,.075),vec3(.01)));
  float run=m_vno(vec2(q.x*5.5+g.z*40.,q.y*.22),94.), wet=smoothstep(.52,.80,run); s.c*=1.-.48*wet*(1.-.35*y); s.c=mix(s.c,vec3(.40,.39,.36),.42*g.z*smoothstep(.70,.88,m_vno(vec2(q.x*7.3,q.y*.33)+g.x*60.,95.))*(1.-y*.6)); s.c*=1.-.30*smoothstep(.25,.0,y);
  float gap=(1.-smoothstep(.003,.003+kW.x,e))*clamp(.007/kW.x,0.,1.); s.c*=1.-.75*gap; s.n=normalize(vec3(s.n.x+(fract(q.x/.142)<.5?-1.:1.)*.35*smoothstep(.035,.0,e)*(1.-hz),s.n.yz)); s.r=.88-.25*wet;
  float n=9.+floor(g.w*4.), k=n*(.72*(2.*y-y*y)+.28*y)+.5, dk=n*(.72*(2.-2.*y)+.28)/h, d=(fract(k)-.5)/dk, w=.013, on=kW.y*dk>.8?2.*w*dk:clamp((w-abs(d))/kW.y+.5,0.,1.)*clamp(2.*w/kW.y,0.,1.); vec3 hc=g.y>.86?vec3(.27,.275,.28):mix(vec3(.075,.050,.036),vec3(.13,.065,.038),r.y*g.x); // a hoop, the light on its upper edge, its shadow
  s.c*=1.-.45*smoothstep(-.075,-w,d)*step(d,-w)*(1.-smoothstep(.4,1.,kW.y*dk)); s.c=mix(s.c,hc,on); if(kW.y<w*2.) s.n=normalize(vec3(s.n.x,s.n.y+on*clamp(d/w,-1.,1.)*.8,s.n.z)); }
/** The lid of a tank: felt on plywood in twelve wedges, some of them painted silver, some bare. */
void lid(inout Surf s, vec2 q, float id, float L){ vec4 g=m_hs4(vec2(id,2.),96.); float l=L*1.05/12., f=clamp(q.y/(L*.185),0.,1.), e=(.5-abs(fract(q.x/l)-.5))*l*(1.-f), n=m_vno(q*vec2(2.1,3.)+g.xy*50.,97.); vec3 c=g.z<.60?vec3(.052,.050,.048):g.z<.78?vec3(.36,.365,.36):vec3(.22,.19,.155);
  s.c=c*(.75+.5*n)*(1.-.4*(1.-smoothstep(.01,.01+kP,e))*clamp(.03/kP,0.,1.)); s.c=mix(s.c,s.c*.5+vec3(.05,.045,.03),smoothstep(.55,.8,m_vno(q*vec2(5.,1.3)+g.zw*30.,98.))*.7); s.r=g.z>.6&&g.z<.78?.55:.9; }
/** Machines of sheet metal. kind 1: blades at the sides, fans on top; 3: a duct with flanges; 4: a cooling tower; 7: white plastic of aerials and dishes. top: the piece looks up. Returns how much of it is bare metal */
float gear(inout Surf s, int kind, vec2 p, bool top){
  vec2 k2=tagged(); float id=top?vW.w*100.:k2.y; vec4 g=m_hs4(vec2(floor(id+.5),3.),99.); vec2 w=top?vW.xy:vec2(vW.w,k2.x), q=vec2(p.x,p.y-(top?0.:vW.x)); if(kind==7){ s.c=vec3(.50,.505,.50)*(.9+.2*m_vno(p*3.,90.)); s.r=.45; return 0.; }
  vec3 c=kind==3?vec3(.36,.37,.375):g.x<.45?vec3(.44,.43,.395):g.x<.8?vec3(.33,.345,.35):vec3(.20,.225,.21); float dirt=m_vno(vec2(q.x*3.1,q.y*(top?3.1:.6))+g.yz*40.,89.); s.c=c*(.74+.36*dirt)*(.6+.4*s.c/max(vec3(.34,.35,.35),vec3(.01)));
  if(kind==3){ float x=w.x>w.y?q.x:q.y, e=abs(fract(x/1.22+.5)-.5)*1.22, k=clamp(.05/kP,0.,1.); s.c*=1.+.25*k*(1.-smoothstep(.022,.022+kP,e))-.35*k*smoothstep(.05,.03,e)*smoothstep(.022,.03,e); s.r=.42; return .5; }
  if(top){ float a=min(w.x,w.y), m=a<.9?0.:max(1.,floor(max(w.x,w.y)/a+.4)); vec2 t=w.x>w.y?q:q.yx, z=w.x>w.y?w:w.yx; if(m>0.&&kind==1){ float x=(fract(t.x/z.x*m)-.5)*z.x/m, d=length(vec2(x,t.y-z.y*.5)), R=min(z.y*.40,z.x/m*.42); float in_=clamp((R-d)/kP+.5,0.,1.), an=atan(t.y-z.y*.5,x), bl=smoothstep(.25,.45,abs(fract(an*.7958+g.w)-.5)*2.); s.c=mix(s.c,mix(vec3(.018),vec3(.085),bl)*(1.-.5*step(d,R*.22)),in_); float ring=1.-smoothstep(.008,.008+kP,abs(mod(d,.09)-.045)); s.c=mix(s.c,vec3(.16),in_*ring*.6*clamp(.03/kP,0.,1.)); s.c*=1.-.4*(1.-smoothstep(.0,.04+kP,abs(d-R))); s.r=mix(s.r,.8,in_); }
    s.c=mix(s.c,vec3(.09,.075,.06),smoothstep(.55,.85,m_vno(p*vec2(1.7,2.3)+g.xy*20.,88.))*.45); return .15; }
  vec2 e=min(q,w-q); bool blades=kind==4?q.y<w.y*.62:e.x>.09&&e.y>.10&&w.y>.5; float pan=.5-abs(fract(q.x/max(w.x/max(1.,floor(w.x/1.1+.5)),.3))-.5); if(blades&&pan>.03){ float t=kind==4?.11:.065, u=fract(q.y/t), k=clamp(1.3-kW.y/t*1.4,0.,1.); s.c*=mix(.42,.18+.85*u,k); s.n=normalize(vec3(s.n.x,s.n.y+.7*k*(u-.3),s.n.z)); s.r=.6; } else s.c*=1.-.45*(1.-smoothstep(.004,.004+kP,min(min(e.x,e.y),pan*1.1)))*clamp(.012/kP,0.,1.);
  s.c*=1.-.35*smoothstep(.25,0.,q.y); s.c=mix(s.c,vec3(.15,.066,.03),.5*g.w*smoothstep(.62,.9,dirt)*smoothstep(.8,0.,q.y)); return .1; }
/** Felt and tar on the foot of a wall that stands on a roof. y above the roof */
void flashed(inout Surf s, vec2 p, float y, float seed){ float h=.24+.10*floor(fract(seed*.37)*3.), k=clamp((h+.02*m_vno(vec2(p.x*3.,seed),87.)-y)/kP+.5,0.,1.); bool pale=fract(seed*.61)>.6; if(k>0.){ s.c=mix(s.c,(pale?vec3(.40,.405,.40):vec3(.040,.038,.036))*(.75+.5*m_vno(p*vec2(1.3,5.),86.)),k*.94); s.r=mix(s.r,pale?.5:.8,k); s.n=normalize(mix(s.n,vec3(0.,.12,1.),k)); } }
`;
