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
/** Where was this pixel in the last frame? From the depth and both cameras; things that move by themselves are drawn over it (motion.js). z = edge in front of something, w = distrust of the past. */
export const MOVE = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uRe, uReC, uCab; uniform vec2 uSize, uHalf; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=ivec2(uSize)-1; float c=texelFetch(tDepth,p,0).r, n=c; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) n=min(n,texelFetch(tDepth,clamp(p+ivec2(i,j),ivec2(0),m),0).r); vec2 s=vUv*2.-1.; vec4 w=vec4(s,n*2.-1.,1.), q=uRe*w; if(uHalf.x>0.){ vec4 k=uCab*w; vec3 b=abs(k.xyz/k.w-vec3(0.,0.,1.9)); if(b.y<uHalf.x&&b.x<uHalf.y&&b.z<2.2) q=uReC*w; } vec2 v=s-q.xy/q.w; gl_FragColor=vec4(v,(c-n)>.02*(1.-n)?1.:0.,0.); }`;
export const TAA = /* glsl */ `varying vec2 vUv; uniform sampler2D tC, tM, tH; uniform vec2 uIn, uOut, uJ; uniform float uE; // uE: 1 = start again
vec3 enc(vec3 c){ c=max(c,0.); return sqrt(c/(1.+max(c.r,max(c.g,c.b)))); }
float lz(float b){ float y=b-1., y2=y*y, t=.75*y+y2; return t*y2; }
vec3 enq(vec4 c, inout float f){ f=max(f,step(1.5,c.a)); return enc(c.rgb); }
vec3 hist(vec2 uv){ vec2 s=uv*uOut, c=floor(s-.5)+.5, f=s-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, t0=(c-1.)/uOut, t3=(c+2.)/uOut, t12=(c+w2/w12)/uOut; vec4 r=vec4(0.);
  r+=vec4(texture2D(tH,vec2(t12.x,t0.y)).rgb,1.)*w12.x*w0.y; r+=vec4(texture2D(tH,vec2(t0.x,t12.y)).rgb,1.)*w0.x*w12.y; r+=vec4(texture2D(tH,t12).rgb,1.)*w12.x*w12.y; r+=vec4(texture2D(tH,vec2(t3.x,t12.y)).rgb,1.)*w3.x*w12.y; r+=vec4(texture2D(tH,vec2(t12.x,t3.y)).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
void main(){ vec2 ju=vUv+uJ/uIn; ivec2 hi=ivec2(uIn)-1, p=clamp(ivec2(ju*uIn),ivec2(0),hi); vec4 m=texelFetch(tM,p,0); vec2 pv=vUv-m.xy*.5; float len=length(m.xy*uOut), dc=m.z; vec2 base=vec2(p)+.5-uJ-vUv*uIn;
  float sc=uOut.x/uIn.x, kb=mix(min(1.99,sc),max(1.,.3+.3*sc),.25*dc)*.5, k2=kb*kb, cb=mix(-2.,-3.,clamp(len*.02,0.,1.)); vec4 up=vec4(0.); vec3 ctr=vec3(0.), var=vec3(0.), lo=vec3(9.), hi3=vec3(-9.); float bw=0., leaf=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 s=enq(texelFetch(tC,clamp(p+ivec2(i,j),ivec2(0),hi),0),leaf); vec2 o=base+vec2(i,j); float dd=dot(o,o), w=lz(clamp(dd*k2,0.,1.)); up+=vec4(s*w,w); float b=exp(dd*cb); ctr+=s*b; var+=s*s*b; bw+=b; if(i==0||j==0){ lo=min(lo,s); hi3=max(hi3,s); } }
  ctr/=bw; var=sqrt(abs(var/bw-ctr*ctr)); up.rgb=clamp(up.rgb/up.w,lo-.06,hi3+.06); up.w/=3.;
  float bu=1.-.5*dc; bu=min(bu,mix(bu,up.w*10.,clamp(10.*len,0.,1.))); bu=min(bu,mix(bu,up.w,clamp(len*.05,0.,1.))); float bs=max(dc*.6,clamp(len*.05,0.,1.)), sz=mix(sc*1.6,1.,bs); lo=max(lo,ctr-var*sz); hi3=min(hi3,ctr+var*sz);
  // what the last frame left here: 1 leaves and twigs, 2 the hair of somebody, -1 somebody or something on the move. Where he has gone, nothing of him may be held on to
  vec2 e=1.5/uOut, pc=clamp(pv,0.,1.); vec4 nb=vec4(texture2D(tH,pc+vec2(e.x,0.)).a,texture2D(tH,pc-vec2(e.x,0.)).a,texture2D(tH,pc+vec2(0.,e.y)).a,texture2D(tH,pc-vec2(0.,e.y)).a); float ha=texture2D(tH,pc).a, na=min(ha,min(min(nb.x,nb.y),min(nb.z,nb.w))), xa=max(ha,max(max(nb.x,nb.y),max(nb.z,nb.w)));
  bool left=len<.02&&(na<-.01||xa>1.15&&m.w<.3&&leaf<.5); leaf=max(leaf,left?0.:min(ha,1.)*.8-.02)*(1.-m.w); lo-=var*.6*leaf; hi3+=var*.6*leaf; // twigs flicker between themselves and the sky behind: one frame knows little, so the past counts for more
  vec2 in_=clamp(pv,.5/uOut,1.-.5/uOut); bool off=any(greaterThan(abs(pv-in_)*uOut,vec2(2.5))); pv=in_; vec3 h=off?up.rgb:hist(pv), ch=clamp(h,lo,hi3); float same=(any(greaterThan(lo,h))||any(greaterThan(h,hi3)))?0.:1., still=len<.02?left?0.:.65*(1.-m.w):.25*leaf;
  h=mix(ch,h,max(same,still)); bu=mix(min(bu,.1+still*.7),bu,same); bu=mix(bu,min(bu,.12),m.w); bu=mix(bu,.8,leaf*(1.-clamp(len*.03,0.,.7)));
  float al=clamp(up.w/max(1e-6,bu+up.w)+uE+(off?1.:0.),0.,1.); al=max(al,.04); gl_FragColor=vec4(mix(h,up.rgb,al),leaf>.01&&(m.w<.3||len<=.25)?m.w<.3?leaf:2.:len>.25?-1.:0.); }`;
/** Evenly spread numbers for the little shifts. */
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
