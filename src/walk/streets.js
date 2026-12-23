// The ground around the player: loads chunks from the worker, draws them, and answers "how high is it here, what blocks me".
import * as THREE from 'three';
import { CS, chunkAt, chunkOrigin, tileAt } from './tile.js';
import { GN, H, KERB } from './build.js';
import { shade } from './shade.js';
import { TEX } from './surface.js';

const n1 = GN + 1;
export function createStreets({ quality, base }) {
  const low = quality === 'low', group = new THREE.Group(), chunks = new Map(), tiles = new Map(), pending = new Map(), on = { add: [], drop: [] }; let nextId = 1, R = low ? 210 : 330, homeTiles = new Set();
  const workers = Array.from({ length: low ? 1 : 2 }, () => new Worker(new URL('./streets.worker.js', import.meta.url), { type: 'module' }));
  workers.forEach((w, i) => { w.postMessage({ base, surfaces: i === 0 }); w.onmessage = ({ data: m }) => { if (m.surfaces) { surf.image.data.set(m.surfaces); surf.needsUpdate = true; return; } const p = pending.get(m.id); pending.delete(m.id); if (!p) return; if (m.error) { console.warn('walk', m.error); setTimeout(() => (p.fail || (() => {}))(), 1500); return; } if (m.chunk) ready.push(m.chunk); else p.done(m.graph); }; });
  const ready = [], surf = new THREE.DataArrayTexture(new Uint8Array(TEX * TEX * 16).fill(128), TEX, TEX, 4); surf.wrapS = surf.wrapT = THREE.RepeatWrapping; surf.generateMipmaps = true; surf.minFilter = THREE.LinearMipmapLinearFilter; surf.magFilter = THREE.LinearFilter; surf.anisotropy = low ? 4 : 8; surf.needsUpdate = true;

  // ---------------------------------------------------------------- materials
  const G = { uSurf: { value: surf }, uMap: { value: null }, uOrg: { value: new THREE.Vector4() }, uWinter: { value: 0 } };
  const ground = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=kind; vP=position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform sampler2D uMap; uniform vec4 uOrg; uniform float uWinter; varying float vKind; varying vec2 vP; vec3 gN; float gR;
      vec4 surfAt(vec2 p, float k){ return texture(uSurf,vec3(p,k)); }`)
      .replace('#include <map_fragment>', `
      { vec2 P=vP+uOrg.xy; vec4 m=texture2D(uMap,(vP/${H.toFixed(6)}+.5)/${n1.toFixed(1)}); float kd=(m.r*255.-128.)/10.6, pd=(m.g*255.-128.)/42., gr=max(0.,m.b*2.-1.004), sa=max(0.,1.-m.b*2.), pz=max(0.,m.a*2.-1.004), tr=max(0.,1.-m.a*2.);
        float dist=distance(vWpos,uEyeW), nr=1.-smoothstep(18.,60.,dist); vec2 dir=uOrg.zw, Q=vec2(dot(P,dir),dot(P,vec2(-dir.y,dir.x)));
        float b1=vno(P*.09), b2=vno(P*.63+7.), b3=vno(P*2.7+3.); vec3 c; vec4 t; gR=.9; float hard=1.;
        if(vKind<.5){ // roadway
          t=surfAt(P*.5,0.); vec4 t2=surfAt(P*.137+.37,0.); float v=t.b*.75+t2.b*.25; c=vec3(.088,.087,.088)*(.5+v)*(.82+.4*b1);
          vec2 pc=floor(Q/vec2(7.3,2.9)+vec2(b1*.0,0.)); float ph=hash2(pc+13.); vec2 pf=fract(Q/vec2(7.3,2.9)); float pe=min(min(pf.x,1.-pf.x)*7.3,min(pf.y,1.-pf.y)*2.9); // utility cuts, filled with fresher asphalt
          if(ph>.86){ float in1=smoothstep(.05,.09,pe-.25); c=mix(c,c*(ph>.94?.62:1.28),in1); c=mix(c,vec3(.02),(1.-smoothstep(.0,.035,abs(pe-.3)))*.8*nr); }
          float cr=abs(vno(Q*vec2(.35,.8)+vno(P*1.3)*1.6)-.5); c=mix(c,vec3(.018),(1.-smoothstep(.0,.012,cr))*.7*nr*step(.45,b1)); // tar seams
          c*=mix(1.,.72,smoothstep(.55,.8,vno(P*vec2(.7,.7)+50.))*.5); float gut=smoothstep(-.75,-.05,kd); c=mix(c,vec3(.075,.07,.062)*(.6+.8*b3),gut*.75); gR=t.a; }
        else if(vKind<1.5){ t=surfAt(P*.8,1.); float sm=abs(fract(Q.x/1.83)-.5); c=vec3(.34,.335,.32)*(.55+.9*t.b)*(.8+.3*b2); c=mix(c,vec3(.05),(1.-smoothstep(.0,.006,abs(sm-.494)))*nr*.7); c*=mix(.62,1.,smoothstep(-.03,.12,vWpos.z)); gR=.75; }
        else if(vKind>2.5){ t=surfAt(vec2(P.x+P.y,vWpos.z)*.4,3.); c=vec3(.2,.19,.17)*(.4+t.b)*mix(.5,1.,smoothstep(-2.2,-.6,vWpos.z)); }
        else { // sidewalks: scored concrete flags, five feet square
          t=surfAt(P*.5,1.); vec4 t2=surfAt(P*.11+.2,1.); vec2 F=Q/1.524, fi=floor(F), ff=fract(F); float fh=hash2(fi+3.), je=min(min(ff.x,1.-ff.x),min(ff.y,1.-ff.y))*1.524, aa=max(.004,fwidth(F.x)*1.2);
          c=mix(vec3(.36,.345,.32),vec3(.30,.295,.285),fh)*(.52+.7*t.b+.28*t2.b)*(.86+.25*b1); if(fh>.93) c*=.72; if(fh<.05) c*=1.2;
          float jo=(1.-smoothstep(.006,.006+aa,je))*(1.-smoothstep(.15,.5,fwidth(F.x))); c*=1.-.62*jo;
          float gum=smoothstep(.10,.06,length(fract(P*2.3+vec2(vno(P*3.),0.)*.0)-.5+vec2(hash2(floor(P*2.3))-.5,hash2(floor(P*2.3)+9.)-.5)*.8))*step(.62,hash2(floor(P*2.3)+4.)); c*=1.-.45*gum*nr;
          c*=mix(.8,1.,smoothstep(.0,1.,b2+.35)); gR=.62+.3*t.a; vec4 gT=t;
          float wp=smoothstep(.42,.58,pz+(b3-.5)*.05); if(wp>0.){ vec4 u=surfAt(Q*.39,3.); vec3 cp=mix(vec3(.36,.33,.31),vec3(.25,.24,.24),step(.5,hash2(floor(Q/6.1))))*(.45+u.b*1.15); c=mix(c,cp,wp); gT=mix(gT,u,wp); gR=mix(gR,.72,wp); }
          float wt=smoothstep(.42,.58,tr+(b3-.5)*.08); if(wt>0.){ vec4 u=surfAt(P*.5,0.); c=mix(c,vec3(.11,.108,.105)*(.45+1.1*u.b),wt); gT=mix(gT,u,wt); gR=mix(gR,.88,wt); }
          float wg=smoothstep(.42,.6,gr+(b3-.5)*.35)*smoothstep(-.12,.14,pd+(b3-.5)*.25)*smoothstep(.5,.75,kd); if(wg>0.){ vec4 u=surfAt(P*.9,2.), u2=surfAt(P*.23,2.); float lv=u.b*.7+u2.b*.4; vec3 fresh=mix(vec3(.055,.095,.022),vec3(.10,.145,.035),b2), dry=mix(vec3(.17,.15,.075),vec3(.12,.125,.05),b2), soil=vec3(.085,.062,.043); vec3 cg=mix(fresh,dry,uWinter*(.45+.5*b1)); cg=mix(cg,soil,smoothstep(.62,.85,vno(P*.4+20.))*.7); c=mix(c,cg*(.35+1.35*lv),wg); gT=mix(gT,u,wg); gR=mix(gR,1.,wg); }
          float pw=smoothstep(.12,-.1,pd)*smoothstep(.4,.6,gr); if(pw>0.){ vec4 u=surfAt(P*.5,0.); c=mix(c,vec3(.17,.165,.155)*(.5+u.b),pw); gT=mix(gT,u,pw); gR=mix(gR,.88,pw); }
          float ws=smoothstep(.4,.6,sa); if(ws>0.){ c=mix(c,vec3(.56,.46,.32)*(.6+.8*t.b),ws); gR=mix(gR,.95,ws); }
          t=gT; }
        // weather
        float pud=uWet*smoothstep(.52,.7,vno(P*.31+80.)+(vKind<.5?smoothstep(-1.6,-.1,kd)*.22:-.05))*step(.0,uWet-.2); c*=mix(1.,.55,uWet*.8); gR=mix(gR,mix(.42,.05,pud),uWet*.9);
        float sn=uSnow*(vKind<.5?smoothstep(.5,.75,vno(P*.5)*.6+vno(P*4.)*.3+smoothstep(-2.4,-.3,kd)*.45-.1):smoothstep(.25,.45,vno(P*1.7)*.5+vno(P*.23)*.5+gr*.5)); c=mix(c,vec3(.78,.81,.86)*(.86+.2*b3),sn); gR=mix(gR,.8,sn);
        gN=normalize(vec3((t.rg*255.-128.)/127.*(1.-pud)*(1.-sn*.6)*mix(.35,1.,nr),1.)); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', 'if(vKind<.5||vKind>1.5&&vKind<2.5) normal=normalize((viewMatrix*vec4(gN,0.)).xyz); else normal=normalize(normal+(viewMatrix*vec4(gN.xy,0.,0.)).xyz*.6);');
  };
  ground.customProgramCacheKey = () => 'ground'; shade(ground, { wet: 0 });
  const paintM = new THREE.MeshStandardMaterial({ roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  paintM.onBeforeCompile = (s) => {
    s.uniforms.uSurf = G.uSurf; s.uniforms.uOrg = G.uOrg;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ink; varying float vInk; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk=ink; vQ=position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uSurf; uniform vec4 uOrg; varying float vInk; varying vec2 vQ;').replace('#include <map_fragment>', `{ vec2 P=vQ+uOrg.xy; vec4 t=texture(uSurf,vec3(P*.5,0.)); float w=vno(P*1.3)*.5+vno(P*7.)*.3+t.b*.45; diffuseColor.rgb=(vInk<.5?vec3(.66,.66,.63):vec3(.62,.40,.045))*(.72+.4*t.b); diffuseColor.a=.93*smoothstep(.2,.52,w+.02)*(1.-uSnow*.8*smoothstep(.3,.6,vno(P*.5+3.))); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.6,.2,uWet);');
  };
  paintM.customProgramCacheKey = () => 'paint'; shade(paintM, { wet: 0 });

  function build(c) {
    const m = c.mesh, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(m.kind, 1)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CS / 2, CS / 2, 0), CS * 0.72);
    const tex = new THREE.DataTexture(c.tex, n1, n1); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; c.map = tex;
    const org = new THREE.Vector4(((c.ox % 4096) + 4096) % 4096, ((c.oy % 4096) + 4096) % 4096, Math.cos(c.ang), Math.sin(c.ang)), pre = (mat) => () => { G.uMap.value = tex; G.uOrg.value.copy(org); mat.uniformsNeedUpdate = true; };
    c.body = new THREE.Mesh(g, ground); c.body.position.set(c.ox, c.oy, 0); c.body.receiveShadow = true; c.body.onBeforeRender = pre(ground); c.body.renderOrder = 2; group.add(c.body); c.mesh = null;
    if (c.paint) { const q = c.paint, p = new THREE.BufferGeometry(), k = new Float32Array((q.pos.length / 2) * 3); for (let i = 0; i < q.pos.length / 2; i++) { k[i * 3] = q.pos[i * 2]; k[i * 3 + 1] = q.pos[i * 2 + 1]; k[i * 3 + 2] = 0.006; } p.setAttribute('position', new THREE.BufferAttribute(k, 3)); p.setAttribute('normal', new THREE.BufferAttribute(new Int8Array((k.length / 3) * 4).map((v, i) => (i % 4 === 2 ? 127 : 0)), 4, true)); p.setAttribute('ink', new THREE.BufferAttribute(q.col, 1)); p.setIndex(new THREE.BufferAttribute(q.idx, 1)); p.boundingSphere = g.boundingSphere; c.lines = new THREE.Mesh(p, paintM); c.lines.position.copy(c.body.position); c.lines.receiveShadow = true; c.lines.renderOrder = 3; c.lines.onBeforeRender = pre(paintM); group.add(c.lines); c.paint = null; }
    c.posts = []; // round things you walk around: [x, y, radius]
    for (const [k, st, r] of [['lamps', 4, 0.2], ['hydrants', 4, 0.22], ['bins', 4, 0.34], ['mail', 4, 0.38], ['signals', 6, 0.17], ['kiosks', 4, 0.5], ['boxes', 4, 0.4]]) for (let i = 0; i < c.props[k].length; i += st) c.posts.push(c.props[k][i], c.props[k][i + 1], r); for (let i = 0; i < c.trees.length; i += 3) c.posts.push(c.trees[i], c.trees[i + 1], 0.24);
    chunks.set(`${c.i},${c.j}`, c); for (const f of on.add) f(c);
  }
  function drop(k, c) { chunks.delete(k); if (!c.ox) return; for (const f of on.drop) f(c); group.remove(c.body); c.body.geometry.dispose(); c.map.dispose(); if (c.lines) { group.remove(c.lines); c.lines.geometry.dispose(); } }
  const get = (x, y) => { const [i, j] = chunkAt(x, y), c = chunks.get(`${i},${j}`); return c?.ox ? c : null; };
  function kerb(x, y, g) { // metres from the kerb, positive on the sidewalk
    const c = get(x, y); if (!c) { if (g) g[0] = g[1] = 0; return 3; } const u = Math.max(0, Math.min(GN - 0.001, (x - c.ox) / H)), v = Math.max(0, Math.min(GN - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.sdf, q = j * n1 + i, a = S[q] / 10, b = S[q + 1] / 10, d = S[q + n1] / 10, e = S[q + n1 + 1] / 10;
    if (g) { g[0] = ((b - a) * (1 - k) + (e - d) * k) / H; g[1] = ((d - a) * (1 - f) + (e - b) * f) / H; } return (a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k;
  }
  const blocked = (x, y) => { const c = get(x, y); if (!c) return false; const i = Math.min(GN - 1, Math.max(0, ((x - c.ox) / H) | 0)), j = Math.min(GN - 1, Math.max(0, ((y - c.oy) / H) | 0)); return c.solid[j * GN + i] > 0; };
  /** Pushes a circle out of walls and posts. p = [x, y] is changed in place; returns true when something was touched. */
  function collide(p, r, extra) {
    let hit = false; const [ci, cj] = chunkAt(p[0], p[1]);
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const c = chunks.get(`${ci + di},${cj + dj}`); if (!c?.ox || p[0] < c.ox - 1 || p[1] < c.oy - 1 || p[0] > c.ox + CS + 1 || p[1] > c.oy + CS + 1) continue; const L = c.walls;
        for (let k = 0; k < L.length; k += 4) {
          const ax = L[k], ay = L[k + 1], bx = L[k + 2], by = L[k + 3]; if (Math.min(ax, bx) - r > p[0] || Math.max(ax, bx) + r < p[0] || Math.min(ay, by) - r > p[1] || Math.max(ay, by) + r < p[1]) continue;
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), ex = p[0] - ax - dx * t, ey = p[1] - ay - dy * t, d = Math.hypot(ex, ey); if (d >= r || d < 1e-6) continue; p[0] += (ex / d) * (r - d); p[1] += (ey / d) * (r - d); moved = hit = true;
        }
        const Q = c.posts; for (let k = 0; k < Q.length; k += 3) { const ex = p[0] - Q[k], ey = p[1] - Q[k + 1], R = Q[k + 2] + r, d2 = ex * ex + ey * ey; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2); p[0] += (ex / d) * (R - d); p[1] += (ey / d) * (R - d); moved = hit = true; } }
      }
      if (extra) for (const b of extra) { const c = Math.cos(b.h), s = Math.sin(b.h), dx = p[0] - b.x, dy = p[1] - b.y, u = dx * c + dy * s, v = -dx * s + dy * c, a = b.l / 2 + r, w = b.w / 2 + r; if (Math.abs(u) >= a || Math.abs(v) >= w) continue; let U = u, V = v; if (a - Math.abs(u) < w - Math.abs(v)) U = Math.sign(u) * a; else V = Math.sign(v || 1) * w; p[0] = b.x + U * c - V * s; p[1] = b.y + U * s + V * c; moved = hit = true; }
      if (!moved) break;
    }
    return hit;
  }
  /** How far a straight line gets before a wall stops it (0..1). */
  function clear(ax, ay, bx, by) {
    let best = 1; const c0 = chunkAt(Math.min(ax, bx) - 1, Math.min(ay, by) - 1), c1 = chunkAt(Math.max(ax, bx) + 1, Math.max(ay, by) + 1), ux = bx - ax, uy = by - ay;
    for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) { const c = chunks.get(`${i},${j}`); if (!c?.ox) continue; const L = c.walls; for (let k = 0; k < L.length; k += 4) { const px = L[k] - ax, py = L[k + 1] - ay, vx = L[k + 2] - L[k], vy = L[k + 3] - L[k + 1], den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) continue; const f = (px * vy - py * vx) / den, h = (px * uy - py * ux) / den; if (f >= 0 && f < best && h >= -0.01 && h <= 1.01) best = f; } }
    return best;
  }
  const ask = (msg, ok, i = 0) => new Promise((done, fail) => { const id = nextId++; pending.set(id, { done, fail, ...ok }); workers[i % workers.length].postMessage({ id, ...msg }); });
  function wantTile(tx, ty) { const k = `${tx}/${ty}`; if (tiles.has(k)) return; tiles.set(k, null); ask({ graph: [tx, ty] }, {}, tx + ty).then((g) => { if (tiles.has(k)) { tiles.set(k, g); api.version++; } }, () => tiles.delete(k)); }
  let lx = 1e9, ly = 0;
  const api = {
    group, chunks, tiles, version: 0, on, kerb, blocked, collide, clear, H, get, G,
    height: (x, y) => { const d = kerb(x, y); return d > 0.1 ? KERB : d < -0.1 ? 0 : KERB * (d + 0.1) * 5; },
    get loading() { return pending.size + ready.length; }, get near() { let n = 0; const [i, j] = chunkAt(lx, ly); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (chunks.get(`${i + a},${j + b}`)?.ox) n++; return n; },
    ask, setRadius(r) { R = r; lx = 1e9; },
    update(x, y) {
      if (ready.length) { ready.sort((a, b) => (a.d ??= Math.hypot(a.ox + CS / 2 - x, a.oy + CS / 2 - y)) - (b.d ??= Math.hypot(b.ox + CS / 2 - x, b.oy + CS / 2 - y))); const c = ready.shift(); if (chunks.has(`${c.i},${c.j}`)) build(c); } // one per frame
      if (Math.hypot(x - lx, y - ly) < 18) return; lx = x; ly = y;
      const [ci, cj] = chunkAt(x, y), k = Math.ceil(R / CS), want = []; for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const [ox, oy] = chunkOrigin(i, j), d = Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)); if (d < R && !chunks.has(`${i},${j}`)) want.push([d, i, j]); }
      want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want) { const key = `${i},${j}`; chunks.set(key, { i, j }); const id = nextId++; pending.set(id, { fail: () => { if (!chunks.get(key)?.ox) chunks.delete(key); lx = 1e9; } }); const [tx, ty] = tileAt(...chunkOrigin(i, j).map((v) => v + 5)); workers[(tx + ty) % workers.length].postMessage({ id, i, j }); }
      for (const [key, c] of chunks) { const [ox, oy] = chunkOrigin(c.i, c.j); if (Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)) > R * 1.25 + 20) drop(key, c); }
      homeTiles = new Set(); for (const dx of [-260, 260]) for (const dy of [-260, 260]) { const [tx, ty] = tileAt(x + dx, y + dy); homeTiles.add(`${tx}/${ty}`); wantTile(tx, ty); } if (tiles.size > 9) for (const key of tiles.keys()) if (!homeTiles.has(key)) { tiles.delete(key); api.version++; }
    },
    setSeason(bare) { G.uWinter.value = bare; },
    dispose() { for (const [k, c] of [...chunks]) drop(k, c); workers.forEach((w) => w.terminate()); surf.dispose(); ground.dispose(); paintM.dispose(); },
  };
  return api;
}
