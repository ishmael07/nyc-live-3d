"""Recorded movements of the Microsoft Rocketbox library (MIT License, https://github.com/microsoft/Microsoft-Rocketbox) for src/walk/people/capture.js.

    python moves.py <folder Assets/Animations of the library> <man.npz> <woman.npz> <public/data/walk/people> [--list] [--cache <folder>] [name ...]      (needs numpy and scipy, no Blender; the two people are made by raw.py)

Writes moves.bin (steps, standing, telephone, talk: what is wanted at once) and moves2.bin (everything else). Both are gzip streams of: 'NYMV', length of the index, the index as JSON, padding to a
whole four, the clips. One clip: the turn of every bone against the bone it follows (PARENT of rig.js, both seen from the rest pose), as a turn vector from the middle turn of the whole clip; then the shift of the
hips, how far the root of the spine has slipped on them, and, for clips that go somewhere, the way of the body itself (x, y, heading).
In the index, by clip: n name, b build, T seconds, K keys (evenly over T; a loop closes behind the last one), loop, at and len in bytes, od order of the differences, c the channels that move, v speed over ground (m/s at
1.78 m), e for steps: when the right foot leaves, comes down and the left one leaves (the left one comes down at 0; shares of the loop), up for all others: when the left and the right foot are in the air."""
import sys, os, re, json, glob, struct, zlib, gzip, argparse, numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import splu
from scipy.ndimage import gaussian_filter1d

BONES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bones.json'))); CHAIN = BONES['parent']; PARENT = list(CHAIN); PARENT[2] = 1; PARENT[5] = PARENT[8] = 2
SHOE = {'m': (.07, .203), 'f': (.056, .186)}; FPS = 30.0; TICK = 46186158000; D = np.pi / 180
# angles in the file: a tenth of a degree and a bit for the body, a third for fingers, finer for steps; millimetres for the hips
STEP_BODY, STEP_FINGER, STEP_HIP, STEP_ROOT, STEP_HEAD = .12 * D, .36 * D, .00025, .001, .05 * D

# ---------------------------------------------------------------- the FBX file
def read(path):
    d = open(path, 'rb').read(); assert d[:18] == b'Kaydara FBX Binary', path; ver = struct.unpack_from('<I', d, 23)[0]; head = '<QQQB' if ver >= 7500 else '<IIIB'; hs = struct.calcsize(head)
    def prop(o):
        t = chr(d[o]); o += 1
        if t in 'YCIFDL': f = {'Y': '<h', 'C': '<?', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[t]; return struct.unpack_from(f, d, o)[0], o + struct.calcsize(f)
        if t in 'SR': n = struct.unpack_from('<I', d, o)[0]; v = d[o + 4:o + 4 + n]; return (v.decode('latin1') if t == 'S' else v), o + 4 + n
        n, enc, cl = struct.unpack_from('<III', d, o); o += 12; b = d[o:o + cl]; b = zlib.decompress(b) if enc else b; return np.frombuffer(b, {'f': '<f4', 'd': '<f8', 'l': '<i8', 'i': '<i4', 'b': '?'}[t], n), o + cl
    def node(o):
        end, n, pl, nl = struct.unpack_from(head, d, o); o += hs
        if end == 0: return None, o
        name = d[o:o + nl].decode(); o += nl; P, C, q = [], [], o
        for _ in range(n): v, q = prop(q); P.append(v)
        o += pl
        while o < end:
            c, o = node(o)
            if c is None: break
            C.append(c)
        return (name, P, C), end
    o, out = 27, []
    while o < len(d) - 160:
        n, o = node(o)
        if n is None: break
        out.append(n)
    return {n[0]: n for n in out}
kid = lambda n, name: next((c for c in n[2] if c[0] == name), None)
def props(n): p = kid(n, 'Properties70'); return {c[1][0]: c[1][4:] for c in p[2]} if p else {}
def euler(v):
    r = np.radians(v); cx, cy, cz = np.moveaxis(np.cos(r), -1, 0); sx, sy, sz = np.moveaxis(np.sin(r), -1, 0)
    return np.stack([np.stack([cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx], -1), np.stack([sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx], -1), np.stack([-sy, cy * sx, cy * cx], -1)], -2)

TURNED = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]]); AXES = TURNED @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.0]]); BIND = {} # people look along -y with z up, clips along +z with y up -> x forward, y left, z up
def bind(k, path): q = np.load(path); names = [re.sub(r'^Bip\d+ ?', '', str(n)) for n in q['bones']]; BIND[k] = np.array([TURNED @ q['R'][names.index(f)] for f in BONES['file']])
def load(path, k):
    """Turns (quaternions x y z w, seen from the rest pose) and joints (metres) of the 52 bones, 30 frames a second."""
    top = read(path); O = top['Objects'][2]; M = {c[1][0]: c for c in O if c[0] == 'Model'}; node = {c[1][0] for c in O if c[0] == 'AnimationCurveNode'}; cur = {c[1][0]: c for c in O if c[0] == 'AnimationCurve'}; up, an, cv = {}, {}, {}
    for c in top['Connections'][2]:
        t, a, b = c[1][:3]
        if t == 'OO' and a in M and b in M: up[a] = b
        elif t == 'OP' and a in node and b in M: an.setdefault(b, {})[c[1][3]] = a
        elif t == 'OP' and a in cur and b in node: cv.setdefault(b, {})[c[1][3]] = a
    n = int(round(max(kid(c, 'KeyTime')[1][0][-1] for c in cur.values()) / TICK * FPS)) + 1; at = np.arange(n) * TICK / FPS; G = {}
    def channel(m, what, default):
        v = np.tile(np.asarray(default, float), (n, 1)); a = an.get(m, {}).get(what)
        for i, x in enumerate('XYZ'):
            q = cv.get(a, {}).get('d|' + x)
            if q is not None: v[:, i] = np.interp(at, kid(cur[q], 'KeyTime')[1][0].astype(float), kid(cur[q], 'KeyValueFloat')[1][0].astype(float))
        return v
    def world(m):
        if m in G: return G[m]
        p = props(M[m]); t = channel(m, 'Lcl Translation', p.get('Lcl Translation', [0, 0, 0])); r = euler(channel(m, 'Lcl Rotation', p.get('Lcl Rotation', [0, 0, 0])))
        if 'PreRotation' in p: r = euler(np.array(p['PreRotation'], float)) @ r
        if m in up: R, q = world(up[m]); G[m] = (R @ r, q + np.einsum('tij,tj->ti', R, t))
        else: G[m] = (r, t)
        return G[m]
    names = {re.sub(r'^Bip\d+ ?', '', M[m][1][1].split('\0')[0]): m for m in M}; d = BONES[k]; C = np.array(d['C']).reshape(-1, 3, 3); W = np.zeros((n, 52, 3, 3)); J = np.zeros((n, 52, 3))
    for i, f in enumerate(BONES['file']): r, p = world(names[f]); W[:, i] = np.einsum('ij,tjk->tik', AXES, r) @ BIND[k][i].T @ C[i]; J[:, i] = p @ AXES.T * d['scale'] / 100
    return quat(W), J

# ---------------------------------------------------------------- turns
def quat(R):
    m = R.reshape(-1, 3, 3); a = lambda r, c: m[:, r, c]; K = np.stack([1 + a(0, 0) - a(1, 1) - a(2, 2), 1 - a(0, 0) + a(1, 1) - a(2, 2), 1 - a(0, 0) - a(1, 1) + a(2, 2), 1 + a(0, 0) + a(1, 1) + a(2, 2)], 1); k = K.argmax(1); s = np.sqrt(np.maximum(K[np.arange(len(m)), k], 1e-12)) * 2; q = np.zeros((len(m), 4))
    S01, S02, S12, A21, A02, A10 = (a(0, 1) + a(1, 0)) / s, (a(0, 2) + a(2, 0)) / s, (a(1, 2) + a(2, 1)) / s, (a(2, 1) - a(1, 2)) / s, (a(0, 2) - a(2, 0)) / s, (a(1, 0) - a(0, 1)) / s
    for j, o in enumerate([(s / 4, S01, S02, A21), (S01, s / 4, S12, A02), (S02, S12, s / 4, A10), (A21, A02, A10, s / 4)]): q = np.where((k == j)[:, None], np.stack(o, 1), q)
    return q.reshape(R.shape[:-2] + (4,))
def mul(a, b): x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0); return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)
inv = lambda q: q * np.array([-1, -1, -1, 1.0])
def rot(q, v): u = q[..., :3]; t = 2 * np.cross(u, np.broadcast_to(v, u.shape)); return v + q[..., 3:] * t + np.cross(u, t)
def log(q): q = q * np.where(q[..., 3:] < 0, -1, 1); v = q[..., :3]; s = np.linalg.norm(v, axis=-1, keepdims=True); return v * np.where(s > 1e-9, 2 * np.arctan2(s, q[..., 3:]) / np.maximum(s, 1e-9), 2)
def exp(r): a = np.linalg.norm(r, axis=-1, keepdims=True); return np.concatenate([r * np.where(a > 1e-9, np.sin(a / 2) / np.maximum(a, 1e-9), .5), np.cos(a / 2)], -1)
yaw = lambda q: np.arctan2(2 * (q[..., 0] * q[..., 1] + q[..., 2] * q[..., 3]), 1 - 2 * (q[..., 1] ** 2 + q[..., 2] ** 2))
about = lambda a: np.stack([0 * a, 0 * a, np.sin(a / 2), np.cos(a / 2)], -1)
def middle(q):
    """The turn from which the farthest one of a clip is least far: vectors from there stay short and never flip over."""
    q = q[::max(1, len(q) // 150)]; m = np.array([np.linalg.eigh(q[:, b].T @ q[:, b])[1][:, -1] for b in range(q.shape[1])])
    for s in np.linspace(.3, .02, 60): r = log(mul(inv(m)[None], q)); i = np.linalg.norm(r, axis=-1).argmax(0); m = mul(m, exp(r[i, np.arange(len(i))] * s))
    return m / np.linalg.norm(m, axis=-1, keepdims=True)

# ---------------------------------------------------------------- feet
def soles(Q, J, k):
    """Heel, ball and tip of both feet, (foot, point, time, xyz)."""
    O = np.array(BONES[k]['O']).reshape(-1, 3); h, t = SHOE[k]; out = []
    for i in (13, 17): y = O[i][1] + .005 * np.sign(O[i][1]); out.append([J[:, i + q] + rot(Q[:, i + q], np.array([x, y, 0]) - O[i + q]) for q, x in ((0, -h), (0, O[i + 1][0]), (1, t))])
    return np.array(out)
def smooth_speed(S, loop):
    if loop: d = S[:, -1:] - S[:, :1]; E = np.concatenate([S[:, -2:-1] - d, S, S[:, 1:2] + d], 1)
    else: E = np.concatenate([S[:, :1], S, S[:, -1:]], 1)
    return np.linalg.norm(E[:, 2:] - E[:, :-2], axis=2) * FPS / 2
def steps(S, v):
    """For a loop at v m/s: when each foot comes down and leaves, in frames with fractions. A foot is down while a part of its sole is low and slow against the body."""
    out = []; T = S.shape[2] - 1; most = v * (.7 if v < 2.2 else .45)
    for f in range(2):
        w = smooth_speed(S[f], True)[:, :-1]; z = S[f][:, :-1, 2]; w = np.where(z < z.min(1, keepdims=True) + .035, w, 99).min(0); down = w < most; n, i = max((next((m for m in range(T) if not down[(i + m) % T]), T), i) for i in range(T) if down[i] and not down[i - 1])
        cut = lambda a, b: np.clip((most - a) / max(1e-6, min(b, 3 * most) - a), 0, 1); out.append((i - cut(w[i], w[i - 1]), i + n - 1 + cut(w[(i + n - 1) % T], w[(i + n) % T])))
    return out
def flat(Q, J, k):
    """Where both feet would stand if they lay flat, as rig.js counts it (ankle, roll): x, y, turn, height of the sole; (foot, time, 4)."""
    O = np.array(BONES[k]['O']).reshape(-1, 3); heel, tip = SHOE[k]; out = []
    for i in (13, 17):
        x, y, z, w = np.moveaxis(Q[:, i], -1, 0); r20, r00, r10, r01, r11 = 2 * (x * z - y * w), 1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z); a = np.arctan2(-r20, np.hypot(r00, r10)); turn = np.arctan2(-r01, r11); ank, ball = O[i][2], O[i + 1][0]; c, s = np.cos(a), np.sin(a); t = np.where(a > 0, a * (.25 + .2865 * a), 0); l = tip - ball
        gx = np.where(a < 0, -heel + heel * c + ank * s, tip - l * np.cos(t) - ball * c + ank * s); gz = np.where(a < 0, -heel * s + ank * c, l * np.sin(t) + ball * s + ank * c); out.append(np.stack([J[:, i, 0] - np.cos(turn) * gx, J[:, i, 1] - np.sin(turn) * gx, np.unwrap(turn), J[:, i, 2] - gz], 1))
    return np.array(out)
def tread(F, S, v, go):
    """The place where each foot of a loop stands, and from when to when it keeps to it: (from, to), frames with fractions, for both feet, and the way per round. Some feet slide evenly in the recording: then the body has been moved too
    slowly or too fast for its steps, the way per round is what the feet say. What is left is noise of a centimetre or two."""
    T = F.shape[1] - 1; at = lambda f, t: (lambda n, u: (lambda i, q: F[f][i] * (1 - q) + F[f][i + 1] * q + np.array([n * go, 0, 0, 0]))(min(int(u), T - 1), u - min(int(u), T - 1)))(int(np.floor(t / T)), t % T)
    E = steps(S, v); drift = []
    for f, (a, b) in enumerate(E): q = np.linspace(a + (b - a) * .18, a + (b - a) * .78, 15); drift.append(np.polyfit(q, [at(f, t)[0] for t in q], 1)[0])
    more = -np.mean(drift) * T; more = np.clip(more, -.12 * go, .16 * go); out = []
    for f, (a, b) in enumerate(E):
        on = lambda t: at(f, t) + np.array([more * t / T, 0, 0, 0]); mid = np.median([on(a + (b - a) * q) for q in np.linspace(.25, .7, 10)], 0); far = lambda t: (lambda d: np.hypot(d[0], d[1]) + max(0, d[3]))(on(t) - mid); most = .045 * T; u, w = a, b
        while u < a + most and far(u) > .025: u += .1
        while w > b - most and far(w) > .025: w -= .1
        out.append((u, w))
    return out[0], out[1], go + more
def lifted(S, n):
    """When a foot is in the air or slides, for clips that are no steps: pairs of seconds."""
    out = []
    for f in range(2):
        v = smooth_speed(S[f], False); z = S[f][:, :, 2]; free = (v[1] > .16) | (z[1] > z[1].min() + .022); free = np.convolve(free, np.ones(3), 'same') > 0; e = np.flatnonzero(np.diff(np.r_[0, free.astype(int), 0])); out.append([round(float(x) / FPS, 3) for x in e.clip(0, n - 1)])
    return out

# ---------------------------------------------------------------- one clip
def weights(u, K, loop):
    """Catmull-Rom through K keys: how much each key does at places u."""
    i = np.floor(u).astype(int); i = i if loop else np.clip(i, 0, K - 2); t = u - i; w = [.5 * t * (-1 + t * (2 - t)), 1 + .5 * t * t * (-5 + 3 * t), .5 * t * (1 + t * (4 - 3 * t)), .5 * t * t * (t - 1)]
    return sp.csc_matrix((np.concatenate(w), (np.tile(np.arange(len(u)), 4), np.concatenate([(i + j - 1) % K if loop else np.clip(i + j - 1, 0, K - 1) for j in range(4)]))), shape=(len(u), K))
def packed(x):
    """Whole numbers as bytes: one where that is enough, else 128 and two more."""
    v = x.T.ravel(); big = np.abs(v) > 127; n = np.where(big, 3, 1); at = np.concatenate([[0], np.cumsum(n)[:-1]]); out = np.zeros(n.sum(), 'u1'); out[at] = np.where(big, 128, v & 255); b = at[big]; out[b + 1] = v[big] & 255; out[b + 2] = v[big] >> 8 & 255; return out.tobytes()
def around(v, a):
    """A loop that begins a frames later, a with a fraction: straight between the frames, turns keep their length."""
    T = len(v) - 1; u = (np.arange(T + 1) + a) % T; i = np.floor(u).astype(int); t = (u - i)[:, None, None]; p, q = v[i], v[i + 1]
    if v.shape[-1] == 4: q = q * np.where((p * q).sum(-1, keepdims=True) < 0, -1, 1); r = p * (1 - t) + q * t; return r / np.linalg.norm(r, axis=-1, keepdims=True)
    return p * (1 - t) + q * t
def window(L):
    """Some clips begin and end with empty hands. From where to where can the part with the thing in the hand go round in a circle? (shares of the clip)"""
    q = L[::2, [2, 3, 4, 5, 6, 7, 8, 9, 10]]; far = lambda a, b: (1 - np.abs((a * b).sum(-1)).clip(0, 1)).sum(-1); d = far(q, q[:1]); ok = d > np.median(d) * .7; n = len(q); I = [i for i in range(3, int(n * .42)) if ok[i - 2:i + 3].all()]; E = [i for i in range(int(n * .6), n - 3) if ok[i - 2:i + 3].all()]
    f = lambda i, j: far(q[i], q[j]) + 2 * far(q[i + 2], q[j + 2]) + 2 * far(q[i - 2], q[j - 2]); i, j = min(((i, j) for i in I for j in E), key=lambda p: f(*p) + .02 * (1 - (p[1] - p[0]) / n)); return [round(i / (n - 1), 4), round(j / (n - 1), 4)]
def once(Q, J):
    """Two rounds of steps in one recording make one: the first goes over into the second, whose end is where the first began."""
    n = (len(Q) - 1) // 2; go = (J[-1, 0] - J[0, 0]) * [1, 1, 0]; way = np.arange(len(Q))[:, None, None] / (len(Q) - 1) * go; J = J - way; t = np.arange(n + 1) / n; t = (t * t * (3 - 2 * t))[:, None, None]; a, b = Q[:n + 1], Q[n:2 * n + 1]
    q = a * (1 - t) + b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1) * t; return q / np.linalg.norm(q, axis=-1, keepdims=True), J[:n + 1] * (1 - t) + J[n:2 * n + 1] * t + way[:n + 1]
def convert(path, name, k, rate, cache=None):
    keep = cache and f'{cache}/{os.path.basename(path)[:-8]}.npz'
    if keep and os.path.exists(keep): z = np.load(keep); Q, J = z['Q'].astype(float), z['J'].astype(float)
    else:
        Q, J = load(path, k)
        if keep: np.savez(keep, Q=Q.astype('f4'), J=J.astype('f4'))
    if f'{k} {name}' in TWICE: Q, J = once(Q, J)
    n = len(Q); O = np.array(BONES[k]['O']).reshape(-1, 3); L = mul(inv(Q[:, [max(0, p) for p in PARENT]]), Q); L[:, 0] = Q[:, 0]; go = J[-1, 0, :2] - J[0, 0, :2]; h = np.unwrap(yaw(Q[:, 0])); gap = np.degrees(np.linalg.norm(log(mul(inv(L[0]), L[-1])), axis=-1)).max()
    loop = gap < 2 and abs(go[1]) < .05 and abs(h[-1] - h[0]) < .1; stride = loop and go[0] > .4; moves = not loop and (np.hypot(*go) > .05 or abs(h[-1] - h[0]) > .1); info = {'n': name, 'b': k, 'T': round((n - 1) / FPS, 4), 'loop': int(loop)}; root = np.zeros((n, 3))
    if stride: # the body goes on evenly, the hips move against it; the left foot comes down at 0
        S = soles(Q, J, k); T = n - 1; v = float(go[0]) / (T / FPS); F = flat(Q, J, k); (a, b), (c, d), way = tread(F, S, v, float(go[0])); info['v'] = round(way / (T / FPS), 3); info['e'] = [round(float((x - a) % T / T), 4) for x in (d, c, b)]; o = np.arange(n) * go[0] / T; J = J.copy(); J[:, :, 0] -= o[:, None]; L, J = around(L, a), around(J, a)
    elif moves: # where the body is and looks: the way of the hips without their swaying
        p = np.concatenate([J[:, 0, :2] - J[0, 0, :2], (h - h[0])[:, None]], 1); root = gaussian_filter1d(p, 5, axis=0, mode='nearest'); root -= root[0]; info['go'] = [round(float(x), 3) for x in root[-1]]; c, s = np.cos(-root[:, 2]), np.sin(-root[:, 2]); x, y = J[:, 0, 0] - root[:, 0], J[:, 0, 1] - root[:, 1]; S = soles(Q, J, k); info['up'] = lifted(S, n)
        J = J.copy(); J[:, 0, 0] = x * c - y * s; J[:, 0, 1] = x * s + y * c; L[:, 0] = mul(about(-root[:, 2]), L[:, 0])
    else: info['up'] = lifted(soles(Q, J, k), n)
    if re.search(HOLD, name): info['hold'] = window(L)
    P0 = L[:, 0]; slip = rot(inv(P0), J[:, 1] - J[:, 0]) - (O[1] - O[0]); K = (n - 1 if loop else n) if rate >= FPS else int(round((n - 1) / FPS * rate)) + (0 if loop else 1); u = np.arange(n) / (n - 1) * (K if loop else K - 1); u = u[:-1] if loop else u; m = middle(L); r = np.concatenate([log(mul(inv(m)[None], L)).reshape(n, -1), J[:, 0] - O[0], root, slip], 1)[:len(u)]
    unit = np.r_[np.full(66, STEP_BODY * (.5 if stride else 1)), np.full(90, STEP_FINGER), np.full(3, STEP_HIP), STEP_ROOT, STEP_ROOT, STEP_HEAD, np.full(3, STEP_HIP * 2)]; A = weights(u, K, loop); keys = r if len(u) == K else splu((A.T @ A + 1e-9 * sp.eye(K)).tocsc()).solve(A.T @ r); I = np.rint(keys / unit).astype(int); back = A @ (I * unit)
    err = np.degrees(np.linalg.norm((back - r)[:, :156].reshape(-1, 52, 3), axis=2)); act = np.flatnonzero(np.abs(I).max(0) > 0); one = np.diff(I[:, act], axis=0, prepend=0); two = np.diff(one, axis=0, prepend=0); od, x = (1, one) if np.log2(1 + np.abs(one)).sum() < np.log2(1 + np.abs(two)).sum() else (2, two); d = packed(x)
    info.update(K=K, od=od, c=ranges(act), half=int(stride)); return info, np.rint(m * 32767).astype('<i2').tobytes() + d, len(zlib.compress(d, 6)), err[:, :22].max(), np.percentile(err[:, :22], 99.5)
def ranges(a):
    """[3, 4, 5, 9] -> [3, 3, 9, 1]: first, how many"""
    out = []
    for x in a.tolist():
        if out and out[-2] + out[-1] == x: out[-1] += 1
        else: out += [x, 1]
    return out

# ---------------------------------------------------------------- which ones
STEPS = 'walk_neutral walk_neutral_01 walk_neutral_02 walk_neutral_03 walk_neutral_04 walk_cool_01 walk_cool_02 walk_fast_01 walk_fast_02 walk_fast_03 walk_slow_01 walk_slow_02 walk_stroll_01 walk_stroll_02 walk_self-assured walk_injured walk_bruised walk_start walk_stop run_neutral run_neutral_01 run_neutral_02 run_fast_01 run_fast_02 run_slow_01 run_slow_02 run_injured'.split()
SOON = 'idle_breathe_02 idle_neutral_01 idle_neutral_02 idle_neutral_03 idle_neutral_05 idle_neutral_07 idle_waiting_01 idle_look_around_01 cell_phone_textmessage cell_phone_talk_01 gestic_talk_neutral_01 gestic_talk_neutral_02 gestic_talk_relaxed_01 gestic_listen_neutral_01 gestic_listen_relaxed_01 sit_chair_idle_neutral_01 sit_chair_breathe_01 umbrella_idle_01 drink_idle hold_bag_idle hold_bag_idle_01'.split()
LATER = r'(cell_phone|cheer|claphands|crouch|dancing|documentfile|documents|drink|gestic|headphones|hold_bag|idle|invite_sit|knock_door|moderate|newspaper|sit_|take_picture|trolley|try_door|umbrella|waiting_walk|wave|work|listen_door)'
SKIP = r'(crouch|documents|documentfile|headphones|invite|knock|try_door|listen_door|dancing_(aggressive|affective)|cheer_02|newspaper_arm|idle_nervous|idle_angry_02|idle_breathe_01|_table_(left|right)|chair_(left|right)|sit_table_(?!gestic_thought|idle_neutral|idle_waiting)|gestic_(laugh_extreme|listen_(excited|nervous|sad)|listen_deny_0[3-6]|talk_(excited_02|nervous|sad|femalestressed))|_walk$(?<!waiting_walk))'
TWINS = {'walk_neutral', 'm run_neutral_02'} # the same movement under two names
TWICE = {'m walk_bruised'} # two rounds of steps in one recording
FAST, QUICK = r'(clap|laugh|angry|excited|shrug|wave|shake|cough|knock|sit_down|stand_up|stress)', r'(cheer|dancing)' # they need more keys
HOLD = r'(cell_phone|take_picture|headphones_idle)'

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('source'); ap.add_argument('man'); ap.add_argument('woman'); ap.add_argument('out'); ap.add_argument('names', nargs='*'); ap.add_argument('--list', action='store_true'); ap.add_argument('--cache'); a = ap.parse_args(); bind('m', a.man); bind('f', a.woman); files = {os.path.basename(f)[:-8]: f for f in glob.glob(a.source + '/*/*.max.fbx')}; lots = [[], []]
    for full in sorted(files):
        k, name = full[0], full[2:].replace(' ', '-'); step = name in STEPS; soon = step or name in SOON
        if name in TWINS or f'{k} {name}' in TWINS or not soon and (not re.match(LATER, name) or re.search(SKIP, name)): continue
        lots[0 if soon else 1].append((name, k, files[full], 30 if step or re.search(QUICK, name) else 20 if re.search(FAST, name) else 15))
    for lot, name in zip(lots, ('moves.bin', 'moves2.bin')):
        index, data, size = [], bytearray(), 0
        for n, k, f, rate in lot:
            if a.names and n not in a.names: continue
            i, d, z, worst, most = convert(f, n, k, rate, a.cache); i['at'] = len(data); i['len'] = len(d); data += d; index.append(i); size += z
            if a.list or worst > 4: print(flush=True, end='') or print(f"{k} {n:34s} {i['T']:6.2f} s {i['K']:5d} keys {z / 1000:6.1f} kB  off by {most:.2f} (99.5 %) {worst:.2f} degrees", i.get('v', ''), i.get('e', ''), i.get('go', ''))
        head = json.dumps({'step': [STEP_BODY, STEP_FINGER, STEP_HIP, STEP_ROOT, STEP_HEAD], 'clips': index}, separators=(',', ':')).encode(); raw = b'NYMV' + struct.pack('<I', len(head)) + head; raw += b' ' * (-len(raw) % 4) + bytes(data); z = gzip.compress(raw, 9, mtime=0); open(f'{a.out}/{name}', 'wb').write(z)
        print(f'{name}: {len(index)} clips, {sum(i["T"] for i in index):.0f} s, {len(z) / 1e6:.2f} MB, {len(raw) / 1e6:.2f} MB unpacked')
