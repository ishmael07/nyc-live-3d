"""People who sit in the cars: persons of the Microsoft Rocketbox library (MIT License), bent into a seat, their hands on the steering wheel or in the lap, few triangles, colours by zone (skin, hair, shirt, trousers) that the program chooses car by car.
RAW: the folder with what scripts/people/raw.py makes of a person (points, bones, weights); ROCKETBOX: the library with the pictures."""
from mesh import *
RAW = os.environ.get('PEOPLE_RAW', '/tmp/claude-0/s/700453696458/scratchpad/r4/raw'); BOX_ = os.environ.get('ROCKETBOX', '/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/Adults')
ZONE = dict(skin=0, hair=1, shirt=2, trousers=3, shoes=4); CAR_ = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.]])  # a person of the library looks along -y, his left hand at +x; in a car ahead is x, left y

def rot(axis, a): x, y, z = norm(np.asarray(axis, float)); c, s = np.cos(a), np.sin(a); t = 1 - c; return np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])
def onto(a, b):
    """The smallest turn that brings direction a to direction b."""
    a, b = norm(np.asarray(a, float)), norm(np.asarray(b, float)); v = np.cross(a, b); s = np.linalg.norm(v); return np.eye(3) if s < 1e-9 else rot(v, np.arctan2(s, a @ b))
def elbow(S, T, a, b, down):
    """Where an elbow (or a knee) is between S and T when the two bones are a and b long; down: the way it points."""
    d = T - S; L = min(np.linalg.norm(d), (a + b) * .995); u = norm(d); h = (a * a - b * b + L * L) / (2 * L); w = down - u * (u @ down); return S + u * h + norm(w) * np.sqrt(max(0, a * a - h * h)), S + u * L
def zones(z, folder):
    """Colour of every point out of the pictures -> (zone, light against the middle of its zone)."""
    m = np.zeros(len(z['P']), int); m[z['F'].ravel()] = np.repeat(z['M'], 3); col = np.zeros((len(m), 3)); names = [str(n) for n in z['mats']]; bone = np.array([str(b) for b in z['bones']])[z['BI'][:, 0]]
    for i, n in enumerate(names):
        f = glob.glob(f'{folder}/Textures/{n}_color.tga')
        if not f: continue
        A = np.asarray(Image.open(f[0]).convert('RGB').resize((256, 256), Image.BOX)).astype(float); k = m == i; u = z['UV'][k] % 1; col[k] = A[np.clip(((1 - u[:, 1]) * 256).astype(int), 0, 255), np.clip((u[:, 0] * 256).astype(int), 0, 255)]
    head = np.array(['head' in names[i] for i in m]); hand = np.array([any(w in b for w in ('Hand', 'Finger')) for b in bone]); y = z['P'][:, 1]; Hj = z['J'][[str(b) for b in z['bones']].index('Bip01 Head')]
    lum = col.mean(1); face = np.median(lum[head & (y < Hj[1] - .05) & (np.abs(z['P'][:, 2] - Hj[2] - .04) < .03)]); zone = np.full(len(m), ZONE['shirt'])
    leg = np.array([any(w in b for w in ('Pelvis', 'Thigh', 'Calf')) for b in bone]) & (z['P'][:, 2] < z['J'][0][2] + .06); zone[leg] = ZONE['trousers']; zone[np.array([any(w in b for w in ('Foot', 'Toe')) for b in bone])] = ZONE['shoes']
    zone[head] = np.where(lum[head] > face * .56, ZONE['skin'], ZONE['hair']); zone[hand] = ZONE['skin']; zone[m == [i for i, n in enumerate(names) if 'opacity' in n][0] if any('opacity' in n for n in names) else np.zeros(len(m), bool)] = ZONE['hair']
    r = np.ones(len(m))
    for v in range(5): k = zone == v; r[k] = lum[k] / max(8, np.median(lum[k])) if k.any() else 1
    return zone, np.clip(r, .25, 1.75)
def sit(name, hip, helm=None, lean=.36, knees=.30, spread=.13, size=1.):
    """A person in a seat. hip: middle between the hips; helm: (middle, axis pointing ahead, radius) of the wheel in his hands. -> Soup with zone and light"""
    z = np.load(f'{RAW}/{name}.npz', allow_pickle=False); bones = [str(b) for b in z['bones']]; no = {b.replace('Bip01 ', ''): i for i, b in enumerate(bones)}; J = z['J'].astype(float) @ CAR_.T * size; up = z['up']; Q = np.tile(np.eye(3), (len(bones), 1, 1)); own = {}; X = np.zeros_like(J); y_ = np.array([0, 1., 0])
    own['Pelvis'] = rot(y_, -lean); own['Spine'] = rot(y_, .10); own['Spine1'] = rot(y_, .08); own['Neck'] = rot(y_, .10); own['Head'] = rot(y_, lean - .28 + .06)
    def run():
        for i, b in enumerate(bones):
            p = up[i]; n = b.replace('Bip01 ', ''); Q[i] = own.get(n, np.eye(3)) @ (Q[p] if p >= 0 else np.eye(3)) if n not in fixed else fixed[n]; X[i] = X[p] + Q[p] @ (J[i] - J[p]) if p >= 0 else np.asarray(hip, float) + (J[i] - J[0])
    fixed = {}; run(); hip2 = (X[no['L Thigh']] + X[no['R Thigh']]) / 2; X0 = np.asarray(hip) - hip2; at0 = np.asarray(hip) + X0
    def go():
        run(); d = np.asarray(hip) - (X[no['L Thigh']] + X[no['R Thigh']]) / 2; X[:] += d
    go()
    for s, k in ((1, 'L'), (-1, 'R')):
        T, C, F = (no[f'{k} {n}'] for n in ('Thigh', 'Calf', 'Foot')); a, b = np.linalg.norm(J[C] - J[T]), np.linalg.norm(J[F] - J[C]); knee = X[T] + a * norm(np.array([1, s * spread * (1.3 if helm is None else 1), knees])); foot = knee + b * norm(np.array([.62 if helm is not None else .22, s * .02, -1.])); fixed[f'{k} Thigh'] = onto(J[C] - J[T], knee - X[T]); fixed[f'{k} Calf'] = onto(J[F] - J[C], foot - knee); fixed[f'{k} Foot'] = rot(y_, -.35 if helm is not None else 0)
    go()
    for s, k in ((1, 'L'), (-1, 'R')):
        U, E, H = (no[f'{k} {n}'] for n in ('UpperArm', 'Forearm', 'Hand')); a, b = np.linalg.norm(J[E] - J[U]), np.linalg.norm(J[H] - J[E]); hand = norm(J[no[f'{k} Finger2']] - J[H])
        if helm is not None: c, ax, R = helm; u = norm(np.cross(ax, y_)); u = u * np.sign(u[2]); g = np.radians(12 if s > 0 else 22); grip = c + R * (np.cos(g) * s * y_ + np.sin(g) * u); T = grip - ax * .035 + s * y_ * .012 - .075 * norm(ax + .25 * u - s * .35 * y_); way = norm(grip - T + .02 * u)
        else: T = X[no[f'{k} Calf']] * .42 + X[no[f'{k} Thigh']] * .58 + np.array([0, -s * .03, .105]); way = norm(np.array([1, -s * .55, -.10]))
        e, t = elbow(X[U], T, a, b, np.array([-.15, s * .55, -1.])); fixed[f'{k} UpperArm'] = onto(J[E] - J[U], e - X[U]); fixed[f'{k} Forearm'] = onto(J[H] - J[E], t - e); W = onto(hand, way); th = J[no[f'{k} Finger0']] - J[H]; th = W @ th; th = norm(th - way * (th @ way)); want = np.array([0, -s * .55, .85]) if helm is not None else np.array([.2, -s, .25]); want = norm(want - way * (want @ way)); tw = np.arctan2(np.cross(th, want) @ way, th @ want); fixed[f'{k} Hand'] = rot(way, tw) @ W
        side = norm(np.cross(way, fixed[f'{k} Hand'] @ hand if False else want))
        for f in range(1, 5):
            for j, a_ in enumerate((.75, 1.0, .6)):
                n = f'{k} Finger{f}{["", "1", "2"][j]}'
                if n in no: own[n] = rot(side, (1 if helm is not None else .35) * a_ * s)
    go(); own_ = [Q[i] for i in range(len(bones))]
    P, N = z['P'].astype(float) @ CAR_.T * size, z['N'].astype(float) @ CAR_.T; w = z['BW']; bi = z['BI']; V, M = np.zeros_like(P), np.zeros_like(N)
    for j in range(4): q = Q[bi[:, j]]; V += w[:, j:j + 1] * (np.einsum('nab,nb->na', q, P - J[bi[:, j]]) + X[bi[:, j]]); M += w[:, j:j + 1] * np.einsum('nab,nb->na', q, N)
    zone, light = zones(z, f'{BOX_}/{name}'); F_ = z['F']; q = Soup(V[F_], norm(M)[F_], np.zeros((len(F_), 3, 2)), zone=np.array([np.bincount(t, minlength=5).argmax() for t in zone[F_]]), light=light[F_], strand=np.array(['opacity' in str(n) for n in z['mats']])[z['M']]); return q
def fit(name, hip, helm, solid):
    """As sit, but somebody whose head fits under the roof: he sinks into the seat, leans back further, is not quite as tall. solid: Bvh of the car."""
    for size, lean, dz in ((1, .36, 0), (.985, .38, -.02), (.97, .40, -.04), (.955, .42, -.06), (.94, .44, -.08), (.925, .46, -.10), (.91, .48, -.12), (.90, .50, -.14)):
        q = sit(name, np.asarray(hip) + [0, 0, dz], helm, lean, size=size); p = q.P.reshape(-1, 3); t = p[p[:, 2] > p[:, 2].max() - .10][::5]; T, _, _ = solid.hit(np.c_[t[:, :2], np.full(len(t), 4.)], np.tile([0, 0, -1.], (len(t), 1)), 5); r = 4 - T - .028 - t[:, 2]; r = r[r > -.30]; room = float(r.min()) if len(r) else 9.  # a ray that falls through a slit of the roof says nothing
        if room > .02: break
    print(f'  {name}: {size:.2f} of his height, leans {lean:.2f}, sinks {-dz * 100:.0f} cm, {room * 100:.0f} cm above the head', flush=True); return q
def few(q, n, low=None, cards=True):
    """The same person in n triangles, without what lies below the height low; cards=False: without loose strands of hair."""
    if low is not None: q = q.cut(q.C[:, 2] > low)
    if not cards: q = q.cut(~q.strand)
    k = len(q) * 3; _, first, inv = np.unique(np.round(q.P.reshape(k, 3) / 2e-4).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); s = lambda a: np.stack([np.bincount(inv, a[:, i]) for i in range(a.shape[1])], 1); P = q.P.reshape(k, 3)[first]; w = np.repeat(q.area + 1e-9, 3)[:, None]; N = norm(s(q.N.reshape(k, 3) * w)); L = s(q.light.reshape(k, 1) * w) / s(w); Z = np.stack([np.bincount(inv, w[:, 0] * (np.repeat(q.zone, 3) == z), len(first)) for z in range(5)], 1).argmax(1).astype(float)
    r = thin(P, np.c_[N, L, Z[:, None]], [.04] * 3 + [.06, .5], [(0, k)], [dict(total=n, groups=[[0, 1, ['Prune', 'Permissive'], 0]], most=.4)], inv.astype(np.uint32))[0][1][0]; return Soup(P[r], N[r], np.zeros((len(r), 3, 2)), zone=np.array([np.bincount(t, minlength=5).argmax() for t in Z[r].astype(int)]), light=L[r][..., 0])
if __name__ == '__main__':
    import sys
    q = sit(sys.argv[1], (.24, 0, .62), (np.array([.566, 0, .902]), norm(np.array([.914, 0, -.4055])), .2)); print(len(q), q.P.reshape(-1, 3).min(0), q.P.reshape(-1, 3).max(0), np.bincount(q.zone))
