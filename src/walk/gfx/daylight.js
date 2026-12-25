// Light by day, as every material of the walk mode reads it: the sun with its shadows, the light between the houses, and what a surface mirrors. GLSL, part of HEAD in shade.js, which also declares the uniforms.
export const DAY = /* glsl */ `// sun: the first map that holds the point; the borders are dithered, so nobody sees where one map ends
float sunVis(vec3 w, vec3 n){
  if(uUnder>.5) return 0.; float r1=ignW(gl_FragCoord.xy); int C=int(uCsmZ.z);
  for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec3 p=(uCsmR*vec4(w+n*c.w*1.7,1.)).xyz; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.985-.09*r1) continue;
    float z=p.z*uCsmZ.x+uCsmO[i]-c.w*.6*uCsmZ.x; if(z<0.||z>1.) return 1.; vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); vec2 t=T.xy+(q*.5+.5)*T.z; float rad=max(i==0?.02:i==1?.045:i==2?.11:.45,c.w*1.3)/c.z*.5*T.z, s=0., a=r1*6.2831;
    for(int k=0;k<5;k++){ float f=sqrt((float(k)+.5)/5.); a+=2.39996; s+=texture(uCsm,vec3(t+vec2(cos(a),sin(a))*f*rad,z)); } return s*.2; }
  return 1.; }
float citySun(vec3 w){ return sunVis(w,uSunV); }
vec4 gV[3]; float gVk=0.; // what volE read last: the light around this point, which is also what a dull surface mirrors
vec2 gRk; float gCov=0.; // how much of the sky above is hidden by something low, set by volE; only what looks up needs a gap of half a metre, so the beams right under a deck count as covered
float covered(vec3 w, vec3 n){ if(uCov.w<.5||w.z>24.) return 0.; vec2 q=(w.xy+n.xy*.55-uCov.xy)/uCov.z; float e=max(abs(q.x),abs(q.y)); if(e>.97) return 0.; float z=(75.05-w.z-n.z*(n.z>0.?.55:.75))/80., a=ignW(gl_FragCoord.yx+17.)*6.2831, s=0.; int K=uCsmZ.z<3.5?3:6; for(int k=0;k<K;k++){ float f=sqrt((float(k)+.5)/float(K))*1.7; a+=2.39996; s+=texture(uCsm,vec3(vec2(.75,.5)+(clamp(q+vec2(cos(a),sin(a))*f/uCov.z,-.99,.99)*.5+.5)*.25,z)); } return (1.-s/float(K))*smoothstep(.97,.75,e); }
// everything but the sun: sky seen between the houses, sunny walls across the street, the ground
vec3 volE(vec3 p, vec3 n){
  gVk=0.; gCov=uUnder>.5?0.:covered(p,n); vec4 b=vec4(n.xy,n.z*(1.-(n.z>0.?.9:.45)*gCov),1.-.6*gCov); vec3 o=max(vec3(dot(uOpen[0].yzwx,b),dot(uOpen[1].yzwx,b),dot(uOpen[2].yzwx,b)),0.); if(uUnder>.5) return o; o*=mix(.42,1.,smoothstep(0.,90.,p.z));
  vec2 t=(p.xy+n.xy*2.2-uVolB.xy)*uVolB.z, e=min(t,1.-t); float in1=smoothstep(.01,.07,min(e.x,e.y))*uVolB.w; if(in1<=0.) return o;
  float k=clamp(log2(1.+max(p.z+n.z*.6,0.)*.5),0.,4.99); vec3 r; for(int c=0;c<3;c++){ vec4 s=texture(uVol,vec3(t,(float(c)*6.+k+.5)/18.)); gV[c]=s; r[c]=max(dot(s.yzwx,b),.15*s.x); } gVk=in1; return mix(o,r,in1); }
// mirror light from the captured cube, moved to where the ray really meets the street walls. Asphalt, stone and cloth gather it from half the street: the light measured at the point itself knows better what that is than a picture taken some way off
vec3 envL(vec3 p, vec3 R, float rough){ vec3 q=R; if(uUnder<.5){ vec3 d=p-uEnvP.xyz; float r=max(length(d.xy)*1.25,34.), b=dot(d,R), c=dot(d,d)-r*r, t=-b+sqrt(max(b*b-c,0.)); q=d+R*t; } vec3 c=textureLod(uEnvC,q,sqrt(rough)*uEnvP.w).rgb; float m=smoothstep(.45,.8,rough)*gVk*(1.-uDark); if(m>0.){ vec4 b=vec4(R,1.); c=mix(c,max(vec3(dot(gV[0].yzwx,b),dot(gV[1].yzwx,b),dot(gV[2].yzwx,b)),0.)*.31831,m); } return c*(1.-gCov*mix(.68,.97,smoothstep(-.2,.3,R.z))); }`;
