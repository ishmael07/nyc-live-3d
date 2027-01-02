// Steady edges and more pixels than were drawn: every frame is shifted by a part of a pixel and laid over the ones before.
// The method follows Snapdragon Game Super Resolution 2 (2-pass fragment version), rewritten for WebGL2 with our own colour space. Its notice:
/*!
Copyright (c) 2023-2024, Qualcomm Innovation Center, Inc. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice,
   this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
POSSIBILITY OF SUCH DAMAGE.

SPDX-License-Identifier: BSD-3-Clause
*/
import { SANE } from './melt.js';
/** Where was this pixel in the last frame? From the depth and both cameras; things that move by themselves are drawn over it (motion.js). z = edge in front of something, w = distrust of the past. */
export const MOVE = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uRe, uReC, uCab; uniform vec2 uSize, uHalf; uniform sampler2D tZ; uniform vec4 uK; uniform float uZ; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=ivec2(uSize)-1; float c=texelFetch(tDepth,p,0).r, n=c; for(int i=0;i<4;i++) n=min(n,texelFetch(tDepth,clamp(p+ivec2((i&1)*2-1,(i&2)-1),ivec2(0),m),0).r); /* the corners are enough: every edge goes past one of them */ vec2 s=vUv*2.-1.; vec4 w=vec4(s,n*2.-1.,1.), q=uRe*w; if(uHalf.x>0.){ vec4 k=uCab*w; vec3 b=abs(k.xyz/k.w-vec3(0.,0.,1.9)); if(b.y<uHalf.x&&b.x<uHalf.y&&b.z<2.2) q=uReC*w; } vec2 v=s-q.xy/q.w; gl_FragColor=vec4(v,(c-n)>.02*(1.-n)?1.:0.,0.);
  if(uZ>0.){ vec2 u=q.xy/q.w*.5+.5; if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ float z=min(q.w*uK.x*uK.y/(uK.y-n*(uK.y-uK.x)),390.); if(texelFetch(tZ,ivec2(u*vec2(SQ(tZ))),0).b<z*max(.4,.95-z*.003)-.08) gl_FragColor.w=-1.; } } }` /* -1: a picture ago something stood before this place, so nothing that is remembered there belongs to it. tZ: how far away all was then (KEEP in passes.js), uZ: is that known? */;
export const TAA = /* glsl */ `varying vec2 vUv; uniform sampler2D tC, tM, tH; uniform vec2 uIn, uOut, uJ; uniform float uE, uSeat; // uE: 1 = start again; uSeat: 1 = the eye is at the wheel of a car
${SANE}
vec3 enc(vec3 c){ c=odd(c)?vec3(0.):max(c,0.); return sqrt(c/(1.+max(c.r,max(c.g,c.b)))); }
float lz(float b){ float y=b-1., y2=y*y, t=.75*y+y2; return t*y2; }
vec3 enq(vec4 c, inout float f){ f=max(f,step(1.5,c.a)); return enc(c.rgb); }
// the past between its pixels: a cubic a little sharper than Catmull and Rom's, because every look softens a little
vec3 hist(vec2 uv){ vec2 s=uv*uOut, c=floor(s-.5)+.5, f=s-c, w0=.6*f*(-1.+f*(2.-f)), w1=1.+f*f*(-2.4+1.4*f), w2=f*(.6+f*(1.8-1.4*f)), w3=.6*f*f*(f-1.), w12=w1+w2, t0=(c-1.)/uOut, t3=(c+2.)/uOut, t12=(c+w2/w12)/uOut; vec4 r=vec4(0.);
  r+=vec4(texture2D(tH,vec2(t12.x,t0.y)).rgb,1.)*w12.x*w0.y; r+=vec4(texture2D(tH,vec2(t0.x,t12.y)).rgb,1.)*w0.x*w12.y; r+=vec4(texture2D(tH,t12).rgb,1.)*w12.x*w12.y; r+=vec4(texture2D(tH,vec2(t3.x,t12.y)).rgb,1.)*w3.x*w12.y; r+=vec4(texture2D(tH,vec2(t12.x,t3.y)).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
#define RG(a,b) { float u=Y[4]-Y[a], v=Y[4]-Y[b]; if(u*v>0.) rd=max(rd,min(abs(u),abs(v))); }
void main(){ vec2 ju=vUv+uJ/uIn; ivec2 hi=ivec2(uIn)-1, p=clamp(ivec2(ju*uIn),ivec2(0),hi); vec4 m=texelFetch(tM,p,0); vec2 pv=vUv-m.xy*.5; float len=length(m.xy*uOut), dc=m.z; bool own=m.w>0.&&m.w<.1; /* a car or another stiff thing on the move */ bool hid=m.w<0.; if(own||hid) m.w=0.; vec2 base=vec2(p)+.5-uJ-vUv*uIn; bool calm=len<.02;
  // where nothing moves the weights are all positive: only then does every pixel come to the same mean, wherever it lies between the samples. With the sharper kernel, cut off at three by three, a grid of dots stayed on every joint and edge
  float sc=uOut.x/uIn.x, kb=mix(min(1.99,sc),max(1.,.3+.3*sc),.25*dc)*.5, k2=kb*kb, cb=mix(-2.,-3.,clamp(len*.02,0.,1.)); vec4 up=vec4(0.); vec3 nine=vec3(0.), sq=vec3(0.), ctr=vec3(0.), var=vec3(0.), lo=vec3(9.), hi3=vec3(-9.); float bw=0., leaf=0., rd=0., Y[9];
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 s=enq(texelFetch(tC,clamp(p+ivec2(i,j),ivec2(0),hi),0),leaf); vec2 o=base+vec2(i,j); float dd=dot(o,o), w=m.w<=0.?.25*exp(-(calm?2.:1.4)*dd*sc*sc):lz(clamp(dd*k2,0.,1.)); up+=vec4(s*w,w); nine+=s; sq+=s*s; float b=exp(dd*cb); ctr+=s*b; var+=s*s*b; bw+=b; if(i==0||j==0){ lo=min(lo,s); hi3=max(hi3,s); } Y[j*3+i+4]=dot(s,vec3(.3,.6,.1)); }
  ctr/=bw; var=sqrt(abs(var/bw-ctr*ctr)); float sum=smoothstep(.01,.05,up.w); up.w=max(up.w,.01); up.rgb=mix(ctr,clamp(up.rgb/up.w,lo-.06,hi3+.06),sum); up.w/=3.; // a pixel that lies in the middle between four samples: the sharper kernel comes to nearly nothing there, and a colour divided by nothing stood as a black or white dot on every moving thing
  // m.w=0: what stands still in the city and only goes past keeps nine tenths of its past at every speed, and may leave the colours around it further (1.8 instead of 1): it is found again to a tenth of a point, and only so edges stay smooth while one looks around
  float bu=1.-.5*dc; bu=min(bu,mix(bu,up.w*6.,clamp(10.*len,0.,1.))); bu=min(bu,mix(bu,up.w*(m.w>0.?1.:9.),clamp(len*.05,0.,1.))); float bs=max(dc*.6,clamp(len*.05,0.,1.)), sz=mix(sc*1.6,m.w>0.?1.:1.8,bs); lo=max(lo,ctr-var*sz); hi3=min(hi3,ctr+var*sz);
  // What the last frame left here. Whole part 0 to 15: how sure it is that something thin stands here (twigs by their mark; wires, bars and railings because they differ from both of their sides), a frame that misses it may not wash it out. Fraction: how many frames agree, of 64. 60: the hair of somebody, -60: somebody on the move, -20: a car on the move, and down to -20.99, with the number of frames that agree, one that stays where it is in the picture, as one's own does while the street goes past (what only goes past because the view turns has no mark: its past is as good as when nothing moves), -0.25: somebody who stands still in the picture, as the player does while the city goes past; where he has gone, nothing of him may be held on to
  RG(3,5) RG(1,7) RG(0,8) RG(2,6) float line=calm?smoothstep(.08,.2,rd):0.;
  vec4 hc=calm?texelFetch(tH,ivec2(gl_FragCoord.xy),0):vec4(0.,0.,0.,texture2D(tH,clamp(pv,0.,1.)).a); float ha=hc.a; bool left=false, rim=!calm&&(any(lessThan(pv,vec2(0.)))||any(greaterThan(pv,vec2(1.)))), gone=!calm&&m.w<.3&&(ha<(own?-24.:-.02)||ha>16.||rim); /* somebody stood here a picture ago, and it is not he who is here now */
  if(calm){ vec2 e=1.5/uOut; vec4 nb=vec4(texture2D(tH,pv+vec2(e.x,0.)).a,texture2D(tH,pv-vec2(e.x,0.)).a,texture2D(tH,pv+vec2(0.,e.y)).a,texture2D(tH,pv-vec2(0.,e.y)).a); left=min(ha,min(min(nb.x,nb.y),min(nb.z,nb.w)))<(own?-24.:-.5)||max(ha,max(max(nb.x,nb.y),max(nb.z,nb.w)))>24.&&m.w<.3&&leaf<.5; } left=left||gone||hid;
  float old=clamp(ha,0.,15.99), n=calm&&!left&&m.w<=0.?own&&ha<-20.&&ha>-21.?fract(-ha)*64.:old==ha?fract(old)*64.:0.:0.; old=floor(old)*.0667;
  leaf=max(max(leaf,line),left?0.:calm?old-.0667:old*.8-.02)*(1.-m.w); { float w=left?0.:.6*leaf; lo-=var*w; hi3+=var*w; }
  vec2 in_=clamp(pv,.5/uOut,1.-.5/uOut); bool off=any(greaterThan(abs(pv-in_)*uOut,vec2(2.5))); pv=in_; vec3 h=off?up.rgb:calm?hc.rgb:hist(pv); if(odd(h)) h=up.rgb; vec3 ch=clamp(h,lo,hi3), h0=h; float same=(any(greaterThan(lo,h))||any(greaterThan(h,hi3)))?0.:1., still=left?0.:calm?mix(.65,1.,leaf*(1.-line))*(1.-m.w):.25*leaf;
  // On the move as well a thing keeps its own past. hn: what stood here a picture ago, to the point; mate: the same kind of thing; cn: for how many pictures
  float hn=texelFetch(tH,clamp(ivec2(pv*uOut),ivec2(0),ivec2(uOut)-1),0).a; bool mate=own?hn<=-20.&&hn>-21.:hn>=0.&&hn<16.; float cn=mate?fract(abs(hn))*64.:0., tr=calm||hid||left||off||m.w>0.||!mate?0.:1.; 
  // a line thinner than a point of the small picture is missed by most of the pictures, and the colours around it said each time that the past was wrong: the joints of a car on the road, bricks and wires were a row of black dashes. What is thin in the past, different from both of its sides, stays; what is broad, a shadow that goes by, follows at once
  float keep=0.; if(tr>0.&&same<1.&&cn>1.&&!(own&&uSeat>.5) /* the wheel turns in a car that stands still around it: its seams left sparks */){ vec3 Lw=vec3(.3,.6,.1); float lh=dot(h,Lw), need=abs(lh-dot(ch,Lw)), fin=0.; vec2 e=2.6/uOut; for(int i=0;i<4;i++){ vec2 d=i==0?vec2(e.x,0.):i==1?vec2(0.,e.y):i==2?e*.75:vec2(e.x,-e.y)*.75; float a=lh-dot(texture2D(tH,pv+d).rgb,Lw), b=lh-dot(texture2D(tH,pv-d).rgb,Lw); if(a*b>0.) fin=max(fin,min(abs(a),abs(b))); } keep=smoothstep(.45,.85,fin/max(need,.01))*smoothstep(1.,4.,cn)*(1.-smoothstep(6.,18.,len))*.95; } ch=mix(ch,h,keep); h=mix(ch,h,max(same,still)); same=max(same,keep); if(calm&&m.w<=0.){ if(max(same,still)<.99){ vec3 q=abs(h0-ch); n*=clamp(1.-max(q.r,max(q.g,q.b))*2.,.2,1.); } bu=clamp(n*.027,.1,1.2); } else { bu=mix(min(bu,m.w>0.?.1+still*.7:max(.1+still*.7,up.w*mix(8.,3.,smoothstep(.08,.35,max(abs(h0.r-ch.r),max(abs(h0.g-ch.g),abs(h0.b-ch.b))))))),bu,same); bu=mix(bu,min(bu,.12),m.w); bu=mix(bu,left?.1:.8,leaf*(1.-clamp(len*.03,0.,.7))); }
  bu=mix(bu,clamp(cn*.027,.1,.7),keep); float al=clamp(up.w/max(1e-6,bu+up.w)+uE+(off?1.:0.),0.,1.); al=max(al,calm?.004:.012); if(m.w<.3) al=max(al,hid?1.:calm?ha<(own?-24.:-.5)?.8:0.:ha>16.||rim?1.:own?smoothstep(21.,28.,-ha):smoothstep(.02,.15,-ha)); // uncovered: a pixel between the samples weighs next to nothing, and there the past would win however little it is believed. rim: what has just come into the picture has no past, its last row drawn out made streaks in the leaves
  // where the past cannot help (somebody walks, something was just uncovered) the dots of a single frame would show: soft shadows are asked for at places that change from pixel to pixel, in a pattern (Jimenez 2014) that is even over three by three of them
  up.rgb=mix(up.rgb,nine/9.,m.w>0.?.7*smoothstep(.35,.7,al)*(1.-.4*leaf):.7*smoothstep(.35,.7,al)*(1.-uE)*(1.-leaf)); // hair and cloth of people are a sieve of dots in a single picture, also in the very first one
  if(m.w>0.){ vec3 mu=nine/9.; up.rgb=mix(up.rgb,min(up.rgb,mu+sqrt(max(sq/9.-mu*mu,vec3(0.)))),m.w); } // people live from one frame alone: a point that is far lighter than all around it is a dot of the soft shade, not a thing
  // steps show as well: smoothed along the edge
  if(al>.2||m.w>0.){ vec2 g=vec2(Y[2]+2.*Y[5]+Y[8]-Y[0]-2.*Y[3]-Y[6],Y[6]+2.*Y[7]+Y[8]-Y[0]-2.*Y[1]-Y[2]); float l=length(g), k=smoothstep(.2,.6,l)*smoothstep(.04,.18,min(abs(g.x),abs(g.y))/max(l,1e-4))*max(smoothstep(.2,.5,al),m.w>0.?1.:0.)*.8; if(k>0.){ vec2 t=vec2(-g.y,g.x)/(l*uIn); up.rgb=mix(up.rgb,.25*(enc(texture2D(tC,VP(ju+t*.6)).rgb)+enc(texture2D(tC,VP(ju-t*.6)).rgb)+enc(texture2D(tC,VP(ju+t*1.7)).rgb)+enc(texture2D(tC,VP(ju-t*1.7)).rgb)),k); } }
 gl_FragColor=vec4(mix(h,up.rgb,al),own?-20.-min((calm?n:min(cn,23.))+1.,63.)/64.:leaf>.01&&(m.w<.3||len<=.25)?m.w<.3?floor(leaf*15.+.5)+min((calm?n:min(cn,23.))+1.,63.)/64.*step(uE,.5):60.:len>.25&&m.w>0.?-60.:m.w>=.3&&!calm?-.25:off?0.:calm?min(n+1.,63.)/64.:al<.5?min(cn+1.,24.)/64.:0.); }`;
/** Evenly spread numbers for the little shifts. */
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
