// A dog on the player's leash: the same dogs as in the street (people/company.js), only that this one knows you.
import { createCompany, bring } from '../../people/company.js';
export function createLeash(play, J) {
  let C = null, P = null; const me = play.me;
  return {
    /** r: which dog (0..1), null: none. */
    set(r) { if (r == null) { P = null; if (C) C.group.visible = false; return; } if (P?.r === r) return; C ||= createCompany({ low: play.low, height: (x, y) => play.walk.streets.height(x, y, 0.15) }); if (!C.group.parent) play.group.add(C.group); C.group.visible = true; P = { x: me.x, y: me.y, z: me.z, heading: me.heading, speed: 0, r, h: 1, gone: 0 }; P.with = bring('dog', P); P.with.x += Math.cos(me.heading) * 0.8; P.with.y += Math.sin(me.heading) * 0.8; },
    get dog() { return P?.with || null; }, reset() { if (P) { P.with.x = me.x + 0.6; P.with.y = me.y; } },
    update(dt) { if (!P) return; const on = J.street && !play.vehicle && me.mode !== 'down'; C.group.visible = on; if (!on) return; P.x = me.x; P.y = me.y; P.z = me.z; P.heading = me.heading; P.speed = me.speed; C.begin(dt); C.move(P, dt); if (J.sniff) P.with.speed = 0; C.draw(P); C.end(); },
  };
}
