# Cuts single bricks out of a CC0 scan and lays them again in American sizes and bond: the clay stays real, size, bond and joints are ours.
import numpy as np
from collections import deque
from tex import *
import brick as BK
from neutral import scan
def pick(H, courses):
    """Every brick of the scan: what sits above the joints, one label per brick (flood fill that wraps)."""
    n = H.shape[0]; loc = blur(H, n / courses * .9); m = blur(H, 1.2) > loc; lab = np.zeros((n, n), np.int32); k = 0; out = []
    for y, x in np.argwhere(m[::6, ::6]) * 6:
        if lab[y, x]: continue
        k += 1; q = deque([(y, x, 0, 0)]); lab[y, x] = k; y0 = x0 = y1 = x1 = cnt = 0
        while q:
            j, i, dy, dx = q.popleft(); cnt += 1; y0 = min(y0, dy); y1 = max(y1, dy); x0 = min(x0, dx); x1 = max(x1, dx)
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                jj, ii = (j + a) % n, (i + b) % n
                if m[jj, ii] and not lab[jj, ii] and abs(dx + b) < n // 2: lab[jj, ii] = k; q.append((jj, ii, dy + a, dx + b))
        out.append((k, y + y0, x + x0, y1 - y0 + 1, x1 - x0 + 1, cnt))
    ch = n / courses; good = [b for b in out if ch * .5 < b[3] < ch * 1.15 and b[4] > ch * 1.6 and b[5] > .80 * b[3] * b[4]]; med = np.median([b[4] for b in good]); return m, lab, [b for b in good if abs(b[4] / med - 1) < .12]
def bil(a, x, y):
    n = a.shape[0]; i = np.floor(x).astype(int); j = np.floor(y).astype(int); u = (x - i)[..., None]; v = (y - j)[..., None]; i0, i1, j0, j1 = i % n, (i + 1) % n, j % n, (j + 1) % n
    return (a[j0, i0] * (1 - u) + a[j0, i1] * u) * (1 - v) + (a[j1, i0] * (1 - u) + a[j1, i1] * u) * v
def relay(n, d, name, courses, joint=9.5, depth=4., seed=4, relief=2.2, jit=.7, even=.5, sat=.6, gain=1., inset=0., tilt=.35):
    """Returns detail (1 = no change, on brick and on mortar alike), face mask, normal, roughness, occlusion, bricks found. even = how much of a brick's own cloudiness is kept, sat = of its hue, inset = share of the brick's rim in the scan left out, tilt = how much of a brick's lean is kept."""
    s = scan(d, name); D, H = s[..., :3], s[..., 7]; m, lab, good = pick(H, courses); r = np.random.default_rng(seed); mm = BK.L / n; cid, U, V, HW, HH, hdr, N = BK.layout(n, r, joint, jit)
    q = r.integers(0, len(good), N)[cid]; g = np.array([b[1:5] for b in good], float); mean = np.array([D[lab == b[0]].mean(0) for b in good]); lean = np.array([s[lab == b[0]][:, 3:5].mean(0) for b in good]) * (1 - tilt); fl = r.random((N, 2)) > .5; side = r.random(N) * .5
    su, sv = U / (2 * HW) + .5, V / (2 * HH) + .5; fx, fy = fl[cid, 0], fl[cid, 1]; su = np.where(fx, 1 - su, su); sv = np.where(fy, 1 - sv, sv); su = np.where(hdr, side[cid] + su * .5, su); su, sv = inset + su * (1 - 2 * inset), inset + sv * (1 - 2 * inset)
    x = g[q, 1] + .5 + np.clip(su, -.04, 1.04) * (g[q, 3] - 1); y = g[q, 0] + .5 + np.clip(sv, -.06, 1.06) * (g[q, 2] - 1); t = bil(s, x, y); t[..., 3:5] -= lean[q]; same = bil(blur(m.astype(np.float32), .7)[..., None], x, y)[..., 0]
    f = lambda w: BK.L / w; w1, w2 = spectral(n, seed + 1, f(90), f(18), .8), spectral(n, seed + 2, f(20), f(4), .6); rc = 3.
    qx, qy = np.abs(U) - HW + rc, np.abs(V) - HH + rc; e = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rc + w1 * .5 + w2 * .35  # mm to the edge of the brick, ragged
    face = (1 - ss(-1.5, .7, e)) * np.where(np.abs(U) > HW - 12, ss(.25, .6, same), 1); sand, sid = stamp(n, 60000, seed + 10, .7 / mm, 2.0 / mm, 2.2); cl = spectral(n, seed + 12, f(200), f(8), 1.)
    hm = -depth * (1 - .3 * ss(0, joint / 2, e)) + sand * .55 + w2 * .3 + w1 * .3; hb = (t[..., 7] - .6) * relief + r.normal(0, .45, N)[cid] - ss(-6, 0, e) ** 2 * .9; h = hm + (hb - hm) * face
    k = t[..., :3] / mean[q]; l = k.mean(-1, keepdims=True); k = l + (k - l) * sat; big = np.stack([blur(k[..., i], 12 / mm) for i in range(3)], -1); k = np.clip(1 + (k / big ** (1 - even) - 1) * gain, .15, 2)
    mo = (1 + (sid - .45) * .5 * (sand > 0) + .08 * cl)[..., None] * np.ones(3); cav = np.clip((blur(h, 3 / mm) - h) / 3, 0, 1); inside = face > .95; k = k / k[inside].mean(0); c = mix(mo, k, face); c = mix(c, np.ones(3) * .18, np.clip(cav * .5, 0, .6))
    gn = normal(blur(h, .45), mm); sn = np.stack([np.where(fx, -t[..., 3], t[..., 3]), np.where(fy, -t[..., 4], t[..., 4])], -1); inn = ss(-3, -8, e) * face; N2 = mix(gn[..., :2], sn, inn)
    return c, face, N2, mix(np.full((n, n), .95), t[..., 5], face), ao(h, mm), len(good)
