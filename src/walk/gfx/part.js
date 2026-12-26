// A picture that fills only a part of its targets. The resolution follows the graphics card (gfx/govern.js), and a target that is made anew at every step stops the picture for longer than the step saves: memory is asked for, cleared, and what the frames before knew is copied.
// So all of them are made once, for the finest picture this setting may draw, and a coarser one uses the corner at the bottom left. Every pass that reads one of them says so in these words:
//   SZ(t)  how many points of the target t are used        SQ(t)  the same for the picture before, where a pass looks at what it remembers
//   VP(u)  0..1 over the picture → where that lies in t     VQ(u)  the same for the picture before
// The step from picture to picture is 8 points of the full picture, so that a half, a quarter and an eighth of it come out even and one share is right for all of them.
import * as THREE from 'three';
export const PART = { uVp: { value: new THREE.Vector4(1, 1, 1, 1) } /* xy: share now, zw: where the last point's middle lies */, uVq: { value: new THREE.Vector4(1, 1, 1, 1) } };
export const GLSL_PART = `uniform vec4 uVp, uVq;
#define SZ(t) ivec2(vec2(textureSize(t,0))*uVp.xy+.5)
#define SQ(t) ivec2(vec2(textureSize(t,0))*uVq.xy+.5)
#define VP(u) (min(u,uVp.zw)*uVp.xy)
#define VQ(u) (min(u,uVq.zw)*uVq.xy)
`;
const even = (x) => Math.max(8, Math.round(x / 8) * 8);
/** The size of the targets for a canvas of ow x oh points that is drawn at `most` of its lines at best. */
export const room = (ow, oh, most) => [even(ow * most), even(oh * most)];
/** The size that is drawn at share k of these targets. */
export const inside = (w, h, k) => (k >= 1 ? [w, h] : [Math.min(w, even(w * k)), Math.min(h, even(h * k))]);
export const say = (v, w, h, W, H) => v.set(w / W, h / H, 1 - 0.5 / w, 1 - 0.5 / h);
/** From now on only this share of the target is drawn into. */
export function crop(t, x, y) { const w = Math.ceil(t.width * x - 1e-6), h = Math.ceil(t.height * y - 1e-6); t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = w < t.width || h < t.height; }
