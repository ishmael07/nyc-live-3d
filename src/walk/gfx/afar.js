// The sun on houses beyond the widest map of the shadows, seen from above while the sun is low.
// Out there nothing asked what stands in the way, and in the evening the city glowed orange down to the street. Houses stand side by side: up to about the height of its neighbours a wall lies in their shade, and only the top storeys and the towers catch the last sun.
export const AFAR = { low: 8, high: 34 /* metres: how high the neighbours of a house are */, tall: 0.35 /* among towers the neighbours are towers too */, gap: 18 /* metres to the next house on the way to the sun */, on: 0.22, off: 0.3 /* height of the sun, sine */ };
/** How far up the shade of its neighbours reaches on a house `top` metres high (above it: all of it lies in the shade); dice 0..1. The same sum as in the shader. */
export const shadeTo = (top, dice, sin) => AFAR.low + (AFAR.high - AFAR.low) * dice + AFAR.tall * Math.max(top - AFAR.high, 0) - (AFAR.gap * sin) / Math.max(Math.sqrt(1 - sin * sin), 0.1);
/** afar(place, height of the house, dice): how much of the sun is left, 1 on foot, by day and wherever a map of the shadows tells it better. Goes behind HEAD (shade.js). */
export const GLSL_AFAR = /* glsl */ `float afar(vec3 w, float top, float dice){ if(uHi.x<=0.||uUnder>.5||uSunV.z>${AFAR.off.toFixed(2)}) return 1.; vec4 c=uCsmS[int(uCsmZ.z)-1]; vec2 q=abs(((uCsmR*vec4(w,1.)).xy-c.xy)/c.z); float k=uHi.x*smoothstep(.88,.98,max(q.x,q.y))*smoothstep(${AFAR.off.toFixed(2)},${AFAR.on.toFixed(2)},uSunV.z); if(k<=0.) return 1.;
  float z=mix(${AFAR.low.toFixed(1)},${AFAR.high.toFixed(1)},dice)+${AFAR.tall.toFixed(2)}*max(top-${AFAR.high.toFixed(1)},0.)-${AFAR.gap.toFixed(1)}*uSunV.z/max(length(uSunV.xy),.1); return 1.-k*(1.-smoothstep(z-1.5,z+2.5,w.z)); }
`;
