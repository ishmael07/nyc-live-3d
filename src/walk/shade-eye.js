// Eyes get used to the shade: is the player standing in the shadow of a building?
export function createShadeEye({ streets, me, env, view }) {
  let t = 0, want = 0;
  function blocked() { // a line towards the sun against the house fronts around
    const s = env.sunDir, h = Math.hypot(s.x, s.y); if (s.z < 0.02 || h < 1e-3) return 0; const dx = s.x / h, dy = s.y / h, up = s.z / h;
    for (const c of streets.chunks.values()) { const F = c.fronts; if (!F) continue; for (let i = 0; i < F.length; i += 11) {
      const ex = F[i + 2] - F[i], ey = F[i + 3] - F[i + 1], ax = F[i] - me.x, ay = F[i + 1] - me.y, k = dx * ey - dy * ex; if (Math.abs(k) < 1e-6) continue; const r = (ax * ey - ay * ex) / k, u = (ax * dy - ay * dx) / k; if (r > 0 && r < 260 && u >= 0 && u <= 1 && F[i + 4] > 1.6 + r * up) return 1;
    } } return 0;
  }
  return { update({ dt }, inside) { if ((t -= dt) < 0) { t = 0.3; want = inside ? 0 : blocked(); } view.shade += (want - view.shade) * (1 - Math.exp(-dt * 1.2)); } };
}
