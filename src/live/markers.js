// Screen-space markers (route bullets with a heading arrow) that follow the vehicles; drawn on top of everything.
import * as THREE from 'three';
const MAX = 6000;
export function createMarkers(atlas) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const iPos = at(3), iA = at(4), iCol = at(3); // iA: cell, size(px), mode(0 label,1 dot), heading
  geo.setAttribute('iPos', iPos); geo.setAttribute('iA', iA); geo.setAttribute('iCol', iCol);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { map: { value: atlas.texture }, res: { value: new THREE.Vector2(1, 1) }, grid: { value: new THREE.Vector2(atlas.COLS, atlas.ROWS) } },
    vertexShader: `attribute vec3 iPos; attribute vec4 iA; attribute vec3 iCol; uniform vec2 res, grid; varying vec2 q, vUv; varying float mode; varying vec3 col; varying vec2 dir;
      void main(){ vec4 c = projectionMatrix * vec4(iPos,1.); vec4 h = projectionMatrix * vec4(iPos + vec3(cos(iA.w), sin(iA.w), 0.)*8.,1.);
        vec2 d = (h.xy/h.w - c.xy/c.w)*res; dir = length(d) > 1e-4 ? normalize(d) : vec2(1.,0.); mode = iA.z; col = iCol; q = position.xy*1.5;
        vec2 px = position.xy*1.5*iA.y; c.xy += px*2./res*c.w; /*hill:none*/gl_Position = c;
        vec2 cell = vec2(mod(iA.x, grid.x), floor(iA.x/grid.x)); vUv = (cell + .5)/grid; }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 grid; varying vec2 q, vUv; varying float mode; varying vec3 col; varying vec2 dir;
      void main(){ float along = dot(q,dir), side = abs(dot(q, vec2(-dir.y,dir.x)));
        // arrow head just outside the bullet
        float a = 0.; if (mode < .5 || mode > 1.5) { float t = (1.36 - along)/.42; a = along > .8 ? smoothstep(.0,.08, t*.5 - side) : 0.; }
        vec4 o = vec4(col, a);
        if (mode > .5 && mode < 1.5) { float r = length(q); o = vec4(mix(vec3(1.), col, 1.-smoothstep(.62,.72,r)), 1.-smoothstep(.9,1.,r)); }
        else { vec2 u = vec2(q.x*.5, -q.y); if (abs(u.x) < .5 && abs(u.y) < .5*2.) { vec2 p = mode > 1.5 ? vec2(q.x*.25, -q.y*.5) : vec2(q.x*.25, -q.y*.5);
             if (abs(p.x)<.5 && abs(p.y)<.5) { vec4 s = texture2D(map, vUv + p/grid); o = mix(o, vec4(s.rgb,1.), s.a); o.a = max(o.a, s.a); } } }
        if (o.a < .02) discard; gl_FragColor = o;
#include <colorspace_fragment>
 }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 50;
  const c = new THREE.Color(); let n = 0; const cache = new Map();
  return {
    group: mesh,
    begin(w, h) { n = 0; mat.uniforms.res.value.set(w, h); },
    // mode: 'label' | 'dot'
    add(key, x, y, z, heading, size, color, mode) {
      if (n >= MAX) return; const i = n++;
      iPos.setXYZ(i, x, y, z); iA.setXYZW(i, atlas.index.get(key) ?? 0, size, mode === 'dot' ? 1 : 0, heading);
      let k = cache.get(color); if (!k) { c.set(color); cache.set(color, (k = [c.r, c.g, c.b])); } iCol.setXYZ(i, k[0], k[1], k[2]);
    },
    end() { geo.instanceCount = n; if (n) /* a range of nothing means all of it to the graphics card: on foot, without a single label, 234 KB went up in every picture */ for (const a of [iPos, iA, iCol]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } },
  };
}
