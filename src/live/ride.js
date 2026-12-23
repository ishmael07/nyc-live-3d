// Ride cameras: the operator's view, the front of the train, trackside, and standing on a platform.
// Above ground the map's own camera is placed there; below ground the scene is drawn with its own camera (see scene.js override).
import * as THREE from 'three';
import { toLngLat } from '../geo.js';
import { Path } from './network.js';
const V = () => new THREE.Vector3(); const UP = new THREE.Vector3(0, 0, 1);
export function createRide({ map, sc, net, tunnel, trainOf, lengthOf, clock, onTunnel, onExit }) {
  let R = null, bear = 0, yaw = 0, pitch = 0, inTunnel = false; const cam = new THREE.PerspectiveCamera(52, 1, 0.12, 1400); cam.up.copy(UP);
  const eye = V(), look = V(), t3 = V(), t1 = [0, 0, 0], t2 = [0, 0, 0], dir = V(), el = map.getCanvasContainer();
  const lateral = (path, s, lat, h, out, w = 5) => { path.point(s - w, t1); path.point(s + w, t2); const L = Math.hypot(t2[0] - t1[0], t2[1] - t1[1]) || 1, rx = (t2[1] - t1[1]) / L, ry = -(t2[0] - t1[0]) / L; return out.set((t1[0] + t2[0]) / 2 + rx * lat, (t1[1] + t2[1]) / 2 + ry * lat, (t1[2] + t2[2]) / 2 + h); };
  // drag to look around
  let drag = null;
  const down = (e) => { if (R) { drag = [e.clientX, e.clientY, yaw, pitch]; e.stopPropagation(); } };
  const move = (e) => { if (R && drag) { yaw = drag[2] + (e.clientX - drag[0]) * 0.005; pitch = Math.max(-0.7, Math.min(0.7, drag[3] + (e.clientY - drag[1]) * 0.004)); } };
  el.addEventListener('pointerdown', down, true); addEventListener('pointermove', move); addEventListener('pointerup', () => (drag = null)); addEventListener('pointercancel', () => (drag = null));
  const handlers = ['dragPan', 'dragRotate', 'scrollZoom', 'touchZoomRotate', 'touchPitch', 'doubleClickZoom', 'keyboard', 'boxZoom'];
  el.addEventListener('wheel', (e) => { if (R) { e.preventDefault(); cam.fov = Math.max(18, Math.min(75, cam.fov + Math.sign(e.deltaY) * 2.5)); } }, { passive: false });
  function setTunnel(v) { if (v === inTunnel) return; inTunnel = v; onTunnel(v); }
  return {
    get active() { return R; }, get inTunnel() { return inTunnel; }, get bearing() { return bear; }, now: clock(),
    start(o) { if (!R) { for (const h of handlers) map[h]?.disable(); map.stop(); R = {}; R.saved = { padding: map.getPadding(), center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), maxPitch: map.getMaxPitch() }; map.setMaxPitch(95); map.setMaxZoom(25); map.setCenterClampedToGround?.(false); map.setPadding({ left: 0, right: 0, top: 0, bottom: 0 }); }
      Object.assign(R, { mode: 'cab', id: null, stop: null }, o); yaw = pitch = 0; R.wide = 0; cam.fov = R.mode === 'cab' ? 58 : 48;
      if (R.stop) { const s = R.stop.id, d = R.stop.dir, len = (a, b) => net.edges.get(`${a}>${b}>${d}`).len, nx = [...(net.next[d].get(s) || [])].sort((a, b) => len(s, a) - len(s, b))[0], pv = [...net.next[d]].filter(([, l]) => l.includes(s)).map((q) => q[0]).sort((a, b) => len(a, s) - len(b, s))[0]; R.dir = d; R.path = new Path(net, [pv, s, nx].filter(Boolean), d); R.at = R.path.at[R.path.ids.indexOf(s)]; } },
    stop() { if (!R) return; const s = R.saved; setTunnel(false); tunnel.hide(); sc.override = null; map.setVerticalFieldOfView?.(36.87); R = null; for (const h of handlers) map[h]?.enable(); map.setMaxZoom(23); map.setCenterClampedToGround?.(true); map.jumpTo({ padding: s.padding, center: s.center, zoom: Math.min(s.zoom, 17), pitch: Math.min(s.pitch, 65), bearing: s.bearing, elevation: 0 }); map.setMaxPitch(s.maxPitch); onExit?.(); },
    // called right before the frame is drawn
    frame(time) {
      if (!R) return; const now = (this.now = time || clock()); let path, s, railZ, pd = R.dir;
      if (R.stop) { path = R.path; s = R.at; const q = path.side(path.ids.indexOf(R.stop.id)) === 'L' ? -1 : 1; lateral(path, s - 34.3, (path.point(s, t1)[2] > -1.2 ? 3.4 : q < 0 ? 4.4 : 4.1) * q, 1.06 + 1.62, eye); lateral(path, s - 90, 1.2 * q, 1.75, look); railZ = path.point(s, t1)[2]; }
      else {
        const t = trainOf(R.id); if (!t || !t.path) return this.stop(); t.step(now); path = t.path; pd = t.dir; const L = lengthOf(t); s = t.dist + L / 2; railZ = path.point(s, t1)[2];
        if (R.mode === 'cab') { lateral(path, s + 0.45, 0.45, 2.45, eye); lateral(path, s + 26, 0.1, 1.9, look); }
        else if (R.mode === 'front') { lateral(path, s + 9.5, -1.5, 2.3, eye); lateral(path, s - 1, 0.1, 1.85, look); }
        else { lateral(path, s + 3.5, -4.3, 2.5, eye); lateral(path, s - 12, 0, 1.8, look); }
      }
      dir.subVectors(look, eye).normalize(); let az = Math.atan2(dir.x, dir.y) - yaw, alt = Math.asin(dir.z) + pitch;
      bear = (az * 180) / Math.PI; const under = railZ < -1.2; setTunnel(under);
      tunnel.show(path, pd, s, R.mode === 'cab' && !R.stop ? 60 : 330, R.mode === 'cab' && !R.stop ? 380 : R.stop ? 260 : 120);
      const c = map.getCanvas(); cam.aspect = c.width / c.height; if (cam.aspect < 1 && !R.wide) { cam.fov = Math.min(80, cam.fov + 14); R.wide = 1; }
      if (!under) { alt = Math.min(-0.062, alt); eye.z = Math.max(1.2, eye.z); } // the map needs to look slightly down
      cam.far = under ? 1400 : 12000; cam.position.copy(eye); cam.lookAt(eye.x + Math.sin(az) * Math.cos(alt), eye.y + Math.cos(az) * Math.cos(alt), eye.z + Math.sin(alt)); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
      sc.override = { matrix: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), zoom: 21, clear: under ? [0.012, 0.012, 0.016] : null };
      if (under) { tunnel.light(eye, cam.getWorldDirection(t3), R.stop ? 0 : R.mode === 'cab' ? 1 : 0.12, now); map.triggerRepaint(); }
      else { map.setVerticalFieldOfView?.(cam.fov); map.jumpTo(map.calculateCameraOptionsFromCameraLngLatAltRotation(toLngLat(eye.x, eye.y), eye.z, (az * 180) / Math.PI, 90 + (alt * 180) / Math.PI)); }
    },
  };
}
