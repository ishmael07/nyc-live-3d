// Where everything stands. three.js works out the place of every object anew for every picture (turn, size and place into a matrix, that times the parent's), although nearly all of them have not
// moved since they were made. This does the same with one look first: does the object still stand as it stood? Only who moved, and what hangs on him, is worked out.
import * as THREE from 'three';

const usual = THREE.Object3D.prototype.updateMatrixWorld;
/** The same as o.updateMatrixWorld(force), for a whole tree. Who has a way of his own (cameras, helpers) keeps it. under: does somebody above him go by place, turn and size? */
export function settle(o, force = false, under = false, time = (o.settled = (o.settled || 0) + 1)) {
  if (o.updateMatrixWorld !== usual) return o.updateMatrixWorld(force || under);
  if (o.slept) { o.slept = false; force = true; } // it was hidden: whoever carries it may have moved meanwhile
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale, e = o.matrix.elements, w = (o.stood ||= new Float64Array(14).fill(NaN));
    if (w[0] !== p.x || w[1] !== p.y || w[2] !== p.z || w[3] !== q.x || w[4] !== q.y || w[5] !== q.z || w[6] !== q.w || w[7] !== s.x || w[8] !== s.y || w[9] !== s.z || e[12] !== p.x || e[13] !== p.y || e[14] !== p.z || e[0] !== w[11] || e[1] !== w[12] || e[10] !== w[13] /* somebody turned it, had it worked out and turned it back */ || o.pivot || o.stoodIn !== o.parent || w[10] !== time - 1 /* it was away for a while: who carries it may have gone on without it */) {
      o.updateMatrix(); o.stoodIn = o.parent; w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q.x; w[4] = q.y; w[5] = q.z; w[6] = q.w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[11] = e[0]; w[12] = e[1]; w[13] = e[10];
    } w[10] = time;
  }
  else if (under) force = true; // its matrix is written by hand, and not everybody says so: three.js took it from there in every picture, and so does this
  if (o.matrixWorldNeedsUpdate || force) { if (o.matrixWorldAutoUpdate === true) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); } o.matrixWorldNeedsUpdate = false; force = true; }
  const l = o.children; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c.visible === false && c.children.length && c.updateMatrixWorld === usual) { c.slept = true; continue; } /* nobody sees what hangs on it */ settle(c, force, under || o.matrixAutoUpdate, time); }
}

/** Which things can be seen is asked once in a picture. three.js walks through the whole tree for every pass, and most of what it meets there are groups and things that belong to another pass. */
export function createFlat() {
  const solid = [], clear = [], early = [], worn = [], laid = new Set(), at = new THREE.Vector3(); let all = false;
  // What is near hides what is far, and what is hidden need not be painted. three.js goes by material first and by the middle of a thing: a whole block of houses, painted stone by stone, then vanished behind the next one. Here the nearest side of a thing counts (the ground has a renderOrder and comes after all of them).
  const stand = (o, eye) => { const s = o.isInstancedMesh ? o.boundingSphere : o.geometry?.boundingSphere; let d = 0; if (s && o.frustumCulled) { const e = o.matrixWorld.elements; d = at.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(eye) - s.radius * Math.hypot(e[0], e[1], e[2]); } o.nigh = d < 4 ? 0 : Math.ceil(Math.log2(d / 4)); }; // in steps, each twice as far: within a step one material after the other, for changing them costs the page time too
  const nearer = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.object.nigh || 0) - (b.object.nigh || 0) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
  const walk = (o, see) => {
    if (o.visible === false) return; see(o); const l = o.children; if (o.isGroup && o.renderOrder) return whole(o, see); // its number counts for all in it
    if (o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight || o.isLOD) { if (l.length) return whole(o, see); const m = o.layers.mask; if (m & 1) solid.push(o); if (m & 2) clear.push(o); return; }
    for (let i = 0; i < l.length; i++) walk(l[i], see);
  }, whole = (o, see) => { solid.push(o); clear.push(o); for (const c of o.children) c.traverseVisible(see); };
  return {
    solid, clear,
    /** Calls see(o) for everything visible, as scene.traverseVisible does, and notes what is drawn. */
    gather(scene, see) { solid.length = clear.length = 0; walk(scene, see); all = true; },
    /** Before the solid pass: lays down how far away the big things are that hide the most (userData.early: the material for it, on houses and raised roads), without a colour: then nothing behind them is painted. ok(o, m): can it be drawn by now? How many were. */
    first(r, scene, cam, ok) {
      early.length = worn.length = 0; laid.clear(); if (!all) return 0; for (const o of solid) { const m = o.userData.early; if (m && m.visible && o.layers.mask & 1 && ok(o, m)) { early.push(o); worn.push(o.material); stand(o, cam.position); } } if (!early.length) return 0;
      const gl = r.getContext(), ink = r.state.buffers.color, kids = scene.children; for (const o of early) o.material = o.userData.early; ink.setMask(true); ink.setLocked(true); gl.colorMask(false, false, false, false); scene.children = early; r.setOpaqueSort(nearer);
      try { r.render(scene, cam); } finally { scene.children = kids; r.setOpaqueSort(null); gl.colorMask(true, true, true, true); ink.setLocked(false); for (let i = 0; i < early.length; i++) early[i].material = worn[i]; } for (const o of early) laid.add(o); return early.length;
    },
    /** One pass of that scene, the layers of the camera say which: 0 what is solid, 1 what lets light through. */
    render(r, scene, cam) { const kids = scene.children, m = cam.layers.mask; if (!all || (m !== 1 && m !== 2)) return r.render(scene, cam); scene.children = m === 1 ? solid : clear; if (m === 1) { for (const o of solid) { if (laid.has(o)) o.nigh = 99; else stand(o, cam.position); /* nothing behind it is painted any more: now whatever stands before it comes first */ } r.setOpaqueSort?.(nearer); } try { r.render(scene, cam); } finally { scene.children = kids; if (m === 1) r.setOpaqueSort?.(null); } },
  };
}
