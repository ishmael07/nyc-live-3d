"""From folds to a thing the page can draw: a light mesh with thickness, its pieces packed into one picture, folds, seams and weave baked into colour, normal and shade."""
import os, subprocess, tempfile, numpy as np, scipy.ndimage as nd
from scipy.spatial import cKDTree
from kit import *; from drape import edges, four; from tailor import nearest, mixed
from hull import even

def simplify(P, A, F, want, err=.02, weights=None, lock=None, bits=2):
    """meshoptimizer: P places, A more values per point (normals), points at the same place are the two sides of a seam. bits: 1 keeps the border, 2 even triangles, 8 error in metres."""
    P, A = f32(P), f32(A); k = A.shape[1]; w = f32(np.full(k, .5) if weights is None else weights); L = np.zeros(len(P), U8) if lock is None else np.asarray(lock, U8); pad = b'\0' * (-len(L) % 4)
    with tempfile.TemporaryDirectory(dir=TMP) as t:
        with open(f'{t}/i', 'wb') as f: f.write(np.array([len(P), k, F.size, want * 3, bits], I32).tobytes() + np.array([err], F32).tobytes() + P.tobytes() + A.tobytes() + w.tobytes() + L.tobytes() + pad + np.ascontiguousarray(F, np.uint32).tobytes())
        r = subprocess.run(['node', f'{HERE}/simplify.mjs', f'{t}/i', f'{t}/o'], env=dict(os.environ, WEAR_TMP=TMP), capture_output=True, text=True)
        if r.returncode: raise SystemExit(r.stderr)
        return np.fromfile(f'{t}/o', np.uint32).reshape(-1, 3).astype(int), r.stdout.strip()

# ------------------------------------------------------------------ one picture for all pieces
def pack(masks, px, gap=5, cell=8):
    """Places charts (boolean pictures, row 0 on top) in a square of px pixels; returns [(x, y, turns by 90 degrees)] or None. Works on cells of a few pixels, lowest place first."""
    n = px // cell; occ = np.zeros((n, n), bool); out = [None] * len(masks)
    def coarse(m): m = np.pad(m, gap); h, w = m.shape; m = np.pad(m, ((0, -h % cell), (0, -w % cell))); return m.reshape(m.shape[0] // cell, cell, -1, cell).any((1, 3))
    for i in sorted(range(len(masks)), key=lambda i: -max(masks[i].shape) * 2 - min(masks[i].shape)):
        best = None; s = (n * 2, n * 2); fo = np.fft.rfft2(occ.astype(float), s)
        for k in range(4):
            c = coarse(np.rot90(masks[i], k)); h, w = c.shape
            if h > n or w > n: continue
            hit = np.fft.irfft2(fo * np.conj(np.fft.rfft2(c.astype(float), s)), s)[:n - h + 1, :n - w + 1] > .5; y, x = np.nonzero(~hit)
            if len(y): j = np.lexsort((x, y + h))[0]; q = (y[j] + h, x[j], y[j], k, c); best = q if best is None or q[:2] < best[:2] else best
        if best is None: return None
        _, x, y, k, c = best; occ[y:y + c.shape[0], x:x + c.shape[1]] |= c; out[i] = (x * cell + gap, y * cell + gap, k)
    return out
def spread(A, ok):
    """Fills what lies outside a chart with the nearest value inside."""
    if ok.all(): return A
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); return A[tuple(i)]
def raster2(U, F, W, H):
    """Triangles in pixels (y down) -> number of the triangle per pixel and its weights."""
    S = f32(np.c_[U, np.ones(len(U))]); Z, I, B = np.zeros(W * H, F32), np.full(W * H, -1, I32), np.zeros(W * H * 2, F32); f = i32(F); lib().raster(len(f), ptr(f), ptr(S), None, None, None, W, H, ptr(Z), ptr(I), ptr(B), 0); B = B.reshape(H, W, 2); return I.reshape(H, W), np.dstack([1 - B.sum(2), B])

class Canvas:
    """One chart as the painter sees it: u to the right, v upwards, metres; pictures have row 0 on top. inside: the piece itself; lines: its borders by name (flat)."""
    def __init__(s, name, U, F, dens, scale=1.0, lines=None, pad=3):
        s.name, s.scale, s.d, s.pad, s.lines = name, scale, dens * scale, pad, lines or {}; s.lo = U.min(0); e = U.max(0) - s.lo; s.hi = U.max(0); s.w, s.h = [int(np.ceil(x * s.d)) + 2 * pad for x in e]; I, _ = raster2(s.px(U), F, s.w, s.h); s.inside = I >= 0; s.u = s.lo[0] + (np.arange(s.w) + .5 - pad) / s.d; s.v = s.lo[1] + (s.h - np.arange(s.h) - .5 - pad) / s.d; s.U, s.V = np.meshgrid(s.u.astype(F32), s.v.astype(F32)); s.blank()
    def blank(s): s.height = np.zeros((s.h, s.w), F32); s.color = np.full((s.h, s.w, 3), .5, F32); s.rough = np.full((s.h, s.w), .85, F32); s.metal = np.zeros((s.h, s.w), F32); s.shade = np.ones((s.h, s.w), F32)
    def px(s, U): return np.stack([(U[:, 0] - s.lo[0]) * s.d + s.pad, s.h - ((U[:, 1] - s.lo[1]) * s.d + s.pad)], 1)
    def place(s, x, y, k, T): s.x, s.y, s.k, s.T = x, y, k, T
    def uv(s, U):
        """Flat place on the piece -> place in the whole picture (0 .. 1, v upwards)"""
        q = s.px(U); w, h = s.w, s.h
        for _ in range(s.k): q = np.stack([q[:, 1], w - q[:, 0]], 1); w, h = h, w
        return np.stack([(q[:, 0] + s.x) / s.T, 1 - (q[:, 1] + s.y) / s.T], 1)
    def paste(s, A, a): a = np.rot90(a, s.k); m = np.rot90(s.grown, s.k); q = A[s.y:s.y + a.shape[0], s.x:s.x + a.shape[1]]; q[m] = a[m]
    @property
    def grown(s): return nd.binary_dilation(s.inside, iterations=4)
def layout(charts, T):
    """charts: [(name, U, F, scale, lines)]; finds the greatest pixels per metre with which all fit into T x T."""
    a2 = lambda U, F: np.abs((U[F[:, 1]] - U[F[:, 0]])[:, 0] * (U[F[:, 2]] - U[F[:, 0]])[:, 1] - (U[F[:, 1]] - U[F[:, 0]])[:, 1] * (U[F[:, 2]] - U[F[:, 0]])[:, 0]).sum() / 2; d = T / np.sqrt(sum(a2(U, F) * sc * sc for _, U, F, sc, _ in charts)) * .93; q = 4 if T > 1024 else 2
    while True:                                                                   # tried out on small pictures first
        C = [Canvas(n, U, F, d / q, sc, ln) for n, U, F, sc, ln in charts]; ok = pack([nd.binary_dilation(c.inside, iterations=2) for c in C], T // q, gap=2, cell=4)
        if ok:
            C = [Canvas(n, U, F, d, sc, ln) for n, U, F, sc, ln in charts]; at = pack([c.grown for c in C], T)
            if at: break
        d *= .97
    for c, a in zip(C, at): c.place(*a, T)
    return {c.name: c for c in C}, d
def patch2(w, h): return np.array([[0, 0], [w, 0], [w, h], [0, h]], float), np.array([[0, 1, 2], [0, 2, 3]])   # a chart for buttons, lining and the like

# ------------------------------------------------------------------ the mesh
class Outer:
    """The hung garment with one point per piece and place (seams are doubled), as the finisher needs it."""
    def __init__(s, x, sheet, F, C, UV, pid, W, pieces, seams, calm=4):
        s.wp, s.wn = np.empty(len(UV), int), np.empty(len(UV), int); k = 0; s.sheet = sheet
        for no, (ids, Q, t) in enumerate(sheet): s.wp[k:k + len(Q)] = ids; s.wn[k:k + len(Q)] = no; k += len(Q)
        s.U, s.C, s.F, s.pid, s.W, s.seams = UV, C, F, pid, W, seams; s.names = [q.name for q in pieces]; s.pieces = pieces; s.X = even(x, F, calm, .4) if calm else x; s.N = normals(s.X, F); s.P = s.X[s.wp]
    @classmethod
    def of(cls, h, **k): S = h.S; return cls(h.x, S.sheet, S.F, S.C, S.UV, S.pid, h.W, h.P, S.seams, **k)
    def lines(s, no):
        d = {}
        for n, q in s.pieces[no].lines: d[n + '2' if n in d else n] = s.pieces[no].U[q]           # (both ends of a collar that is closed with a zipper have the same name)
        return d
    def spot(s, name, q):
        """Flat place on a piece -> place, normal, upwards (along the thread) on the hung garment."""
        from tailor import locate
        no = s.names.index(name); ids, Q, t = s.sheet[no]; T, B, _ = locate(Q, t, np.atleast_2d(q)); T2, B2, _ = locate(Q, t, np.atleast_2d(q) + [0, .008]); x = mixed(s.X[ids], t, T, B)[0]; n = unit(mixed(s.N[ids], t, T, B)[0]); u = mixed(s.X[ids], t, T2, B2)[0] - x; u = unit(u - n * (u @ n)); W = mixed(s.W[ids], t, T, B)[0]; return x, n, u, W
    def flat(s, name, x):
        """The other way round: flat place on a piece for a place in space."""
        no = s.names.index(name); ids, Q, t = s.sheet[no]; T, B, _ = nearest(s.X[ids], t, np.atleast_2d(np.asarray(x, float)), .5, .03); return mixed(Q, t, T, B)[0]

class Mesh:
    """What will be handed over: P, N, F, W (all bones), UV in the picture."""
    def __init__(s): s.P, s.N, s.F, s.W, s.UV, s.k = [], [], [], [], [], 0
    def add(s, P, N, F, W, UV): s.P.append(P); s.N.append(N); s.F.append(np.asarray(F) + s.k); s.W.append(W); s.UV.append(UV); s.k += len(P); return s
    def done(s): s.P, s.N, s.F, s.W, s.UV = [np.concatenate(a) for a in (s.P, s.N, s.F, s.W, s.UV)]; u, i = np.unique(s.F, return_inverse=True); s.F = i.reshape(-1, 3); s.P, s.N, s.W, s.UV = s.P[u], s.N[u], s.W[u], s.UV[u]; return s
def light(o, want, err=.02, rim=.028, fine=(), folds=.35):
    """The light net: triangles between points of the fine one. rim: open edges keep a point at least that often; fine: (name of the border, metres) for others."""
    E = borders(o.C, o.wp); nx = dict(E.tolist()); lock = np.zeros(len(o.wp), bool); left = set(nx)
    while left:                                                                   # walk along every open line and hold a point now and then
        a = min(left); way = 0; lock[a] = True
        while a in left:
            left.discard(a); b = nx[a]; way += np.linalg.norm(o.X[o.wp[b]] - o.X[o.wp[a]])
            if way > rim: lock[b] = True; way = 0
            a = b if b in nx else next((c for c in np.nonzero(o.wp == o.wp[b])[0] if c in left), -1)
    lock |= np.isin(o.wp, o.wp[lock]); return simplify(o.P, o.N[o.wp], o.C, want, err, weights=[folds] * 3, lock=lock)
def borders(F, wp):
    """Open edges of a mesh [(a, b)] in the sense of the triangles, seams closed."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); w = wp[e]; k = set(map(tuple, w.tolist())); return np.array([x for x, q in zip(e.tolist(), w.tolist()) if (q[1], q[0]) not in k], int).reshape(-1, 2)

def shell(o, C, F, thick=.004, inner=None, lining='lining', part=.4, sink=.004):
    """Light outside F (points of o) plus rounded rims along all open edges and a lining as far in as inner says: { name of the border: metres }. Returns the mesh and the normals of the outside per place."""
    m = Mesh(); wp = o.wp; NL = np.zeros_like(o.X); X = o.X; g = np.cross(X[wp[F[:, 1]]] - X[wp[F[:, 0]]], X[wp[F[:, 2]]] - X[wp[F[:, 0]]])
    for k in range(3): np.add.at(NL, wp[F[:, k]], g)
    NL = unit(NL); UV = np.zeros((len(wp), 2))
    for no, n in enumerate(o.names): i = o.wn == no; UV[i] = C[n].uv(o.U[i])
    m.add(X[wp], NL[wp], F, o.W[wp], UV); m.outer = len(F); E = borders(F, wp)
    if thick <= 0 or not len(E): return m.done(), NL
    a, b = E.T; out = np.zeros_like(X); d = unit(np.cross(X[wp[b]] - X[wp[a]], NL[wp[a]] + NL[wp[b]])); np.add.at(out, wp[a], d); np.add.at(out, wp[b], d); out = unit(out); ids, inv = np.unique(E, return_inverse=True); inv = inv.reshape(-1, 2); w = wp[ids]; n, r = NL[w], out[w]; r = unit(r - n * (r * n).sum(1, keepdims=True)); P0, P1, P2 = X[w], X[w] - n * thick * .5 + r * thick * .28, X[w] - n * thick; k = len(ids); away = np.zeros((k, 2)); du = o.U[E[:, 1]] - o.U[E[:, 0]]; dn = np.stack([du[:, 1], -du[:, 0]], 1); np.add.at(away, inv[:, 0], dn); np.add.at(away, inv[:, 1], dn); away = unit(away); U2 = np.zeros((k, 2))
    for no, nm in enumerate(o.names): i = o.wn[ids] == no; U2[i] = C[nm].uv(o.U[ids][i] + away[i] * .0012) if i.any() else 0
    Rf = []
    for q in range(2): A, B, A2, B2 = inv[:, 0] + q * k, inv[:, 1] + q * k, inv[:, 0] + (q + 1) * k, inv[:, 1] + (q + 1) * k; Rf += [np.stack([B, A, A2], 1), np.stack([B, A2, B2], 1)]
    m.add(np.concatenate([P0, P1, P2]), np.concatenate([unit(n * .75 + r * .66), r, unit(-n * .75 + r * .66)]), np.concatenate(Rf), np.tile(o.W[w], (3, 1)), np.concatenate([UV[ids], U2, U2]))
    if inner:                                                                     # the lining: the same net seen from the other side, much lighter, its edge at the rim
        keep = np.zeros(len(F), bool)
        for no, p in enumerate(o.pieces):
            f = np.nonzero(o.wn[F[:, 0]] == no)[0]; c = o.U[F[f]].mean(1)
            for nm, q in p.lines:
                deep = inner.get(nm, inner.get(nm[:-1], 0))
                if deep and len(f): L = np.concatenate([p.U[q[:-1]] + (p.U[q[1:]] - p.U[q[:-1]]) * t for t in (0, .25, .5, .75)]); keep[f[cKDTree(L).query(c)[0] < deep]] = True
        f = F[keep][:, ::-1]
        if len(f):
            v, g = np.unique(wp[f], return_inverse=True); g = g.reshape(-1, 3); lock = np.isin(v, w); deep = cKDTree(X[w]).query(X[v])[0]; p = X[v] - NL[v] * (thick + sink * smooth(.004, .03, deep))[:, None]; g, _ = simplify(p, -NL[v], g, int(len(g) * part), .02, lock=lock); first = np.full(len(X), -1); first[wp[::-1]] = np.arange(len(wp))[::-1]; q = first[v]; u = o.U[q].copy(); c = C[lining]
            for no in range(len(o.names)): i = o.wn[q] == no; lo, hi = o.U[o.wn == no].min(0), o.U[o.wn == no].max(0); u[i] = c.lo + (c.hi - c.lo) * (.04 + .92 * (u[i] - lo) / (hi - lo))
            m.add(p, -NL[v], g, o.W[v], c.uv(u))
    return m.done(), NL
def button(m, o, c, name, q, r=.0125, high=.0035, lift=.001, n=14, spin=0, off=(0, 0)):
    """A real button: rim and face, drawn from the chart c, sitting on the piece at the flat place q."""
    x, nn, u, W = o.spot(name, q); s = np.cross(u, nn); a = np.arange(n) * 2 * np.pi / n + spin; ring = np.cos(a)[:, None] * s + np.sin(a)[:, None] * u; x = x + nn * lift; mid = (c.lo + c.hi) / 2; k = (c.hi[0] - c.lo[0]) / 2 * .92; U = lambda f: c.uv(mid + np.stack([np.cos(a), np.sin(a)], 1) * k * f)
    P = np.concatenate([x + ring * r, x + ring * r + nn * high * .6, x + ring * r * .84 + nn * high, [x + nn * high * .8]]); N = np.concatenate([unit(ring + nn * .1), unit(ring * .8 + nn * .6), unit(ring * .3 + nn), [nn]]); V = np.concatenate([U(1), U(.96), U(.8), [c.uv(mid[None])[0]]]); i = np.arange(n); j = (i + 1) % n
    F = np.concatenate([np.stack([i, j, j + n], 1), np.stack([i, j + n, i + n], 1), np.stack([i + n, j + n, j + 2 * n], 1), np.stack([i + n, j + 2 * n, i + 2 * n], 1), np.stack([i + 2 * n, j + 2 * n, np.full(n, 3 * n)], 1)]); m.add(P, N, F, np.tile(W, (len(P), 1)), V)

def lump(m, o, c, name, q, size=(.022, .030, .020), n=(12, 6), sink=.004, turn=0, power=.8):
    """A knot, a toggle, a pompom's half: a round lump on the piece at the flat place q, drawn from the whole chart c. size: half width, half height, how far it stands out."""
    x, nn, u, W = o.spot(name, q); s = np.cross(u, nn); a = np.radians(turn); s, u = s * np.cos(a) + u * np.sin(a), u * np.cos(a) - s * np.sin(a); f = np.linspace(0, 2 * np.pi, n[0], endpoint=False); mid, hw = (c.lo + c.hi) / 2, (c.hi - c.lo) / 2 * .96; P, V = [], []
    sg = lambda v: np.sign(v) * np.abs(v) ** power
    for k in range(n[1]): t = np.pi / 2 * k / n[1]; e = np.cos(t); P.append(x - nn * sink + (sg(np.cos(f)) * size[0] * e)[:, None] * s + (sg(np.sin(f)) * size[1] * e)[:, None] * u + nn * (size[2] + sink) * np.sin(t)); r = 1 - k / n[1]; V.append(mid + np.stack([sg(np.cos(f)), sg(np.sin(f))], 1) * hw * r)
    P.append((x + nn * size[2])[None]); V.append(mid[None]); P, V = np.concatenate(P), np.concatenate(V); i = np.arange(n[0]); j = (i + 1) % n[0]; F = [np.concatenate([np.stack([i + k * n[0], j + k * n[0], j + (k + 1) * n[0]], 1), np.stack([i + k * n[0], j + (k + 1) * n[0], i + (k + 1) * n[0]], 1)]) for k in range(n[1] - 1)] + [np.stack([i + (n[1] - 1) * n[0], j + (n[1] - 1) * n[0], np.full(n[0], n[1] * n[0])], 1)]; F = np.concatenate(F); m.add(P, normals(P, F), F, np.tile(W, (len(P), 1)), c.uv(V))

# ------------------------------------------------------------------ baking
def bake(o, C, F, NL, strong=1.0):
    """Folds of the fine mesh and heights of the painter as normals against the light mesh F (indices into the points of o) with normals NL (per place)."""
    X, N, wp = o.X, o.N, o.wp; tan = lambda f: np.einsum('nki,nkj->nij', X[wp[f[:, 1:]]] - X[wp[f[:, :1]]], np.linalg.inv(o.U[f[:, 1:]] - o.U[f[:, :1]] + 1e-12 * np.eye(2)).transpose(0, 2, 1)); J = tan(o.C); tu, tv = np.zeros((len(wp), 3)), np.zeros((len(wp), 3))   # columns of J: how places move with u and v
    for k in range(3): np.add.at(tu, o.C[:, k], unit(J[:, :, 0])); np.add.at(tv, o.C[:, k], unit(J[:, :, 1]))
    tu, tv = unit(tu), unit(tv); JL = tan(F); piece = o.wn[F[:, 0]]
    for no, name in enumerate(o.names):
        c = C[name]; f = o.C[o.pid == no]; I, B = raster2(c.px(o.U), f, c.w, c.h); ok = I >= 0; t = f[I[ok]]; b = B[ok].astype(F32); mx = lambda V: np.einsum('nk,nki->ni', b, V[t].astype(F32)); n = unit(mx(N[wp])); a, q = unit(mx(tu)), unit(mx(tv)); H = spread(c.height, c.inside); gy, gx = np.gradient(H * c.d * strong); n = unit(n - gx[ok][:, None] * a + gy[ok][:, None] * q)
        k = np.nonzero(piece == no)[0]; I2, B2 = raster2(c.px(o.U), F[k], c.w, c.h); hit = I2 >= 0; B2 = spread(B2, hit); I2 = spread(I2, hit); tl = F[k][I2[ok]]; bl = B2[ok].astype(F32); nl = unit(np.einsum('nk,nki->ni', bl, NL[wp][tl].astype(F32))); Jk = JL[k][I2[ok]].astype(F32); a, q = Jk[:, :, 0], Jk[:, :, 1]; a = unit(a - nl * (a * nl).sum(1, keepdims=True)); q = unit(q - nl * (q * nl).sum(1, keepdims=True))
        v = np.stack([(n * a).sum(1), (n * q).sum(1), np.maximum((n * nl).sum(1), .12)], 1); M = np.zeros((c.h, c.w, 3), F32); M[..., 2] = 1; M[ok] = unit(v); c.normal = spread(M, ok); c.ok = ok
def places(o, C):
    """Every pixel's place, normal and shade in the room, for the painter (dust below, light above)."""
    for no, name in enumerate(o.names):
        c = C[name]; f = o.C[o.pid == no]; I, B = raster2(c.px(o.U), f, c.w, c.h); ok = I >= 0; t = o.wp[f[I[ok]]]; b = B[ok].astype(F32)
        for k, V in (('X3', o.X), ('N3', o.N)): A = np.zeros((c.h, c.w, 3), F32); A[ok] = np.einsum('nk,nki->ni', b, V[t].astype(F32)); setattr(c, k, spread(A, ok))
        if hasattr(o, 'open'): A = np.ones((c.h, c.w), F32); A[ok] = (b * o.open[t]).sum(1); c.open = spread(A, ok)
def flatnormal(c): gy, gx = np.gradient(spread(c.height, c.inside) * c.d); c.normal = unit(np.dstack([-gx, gy, np.ones_like(gx)])).astype(F32)
def pictures(C, T, base=(.3, .3, .3)):
    """All charts together: colour, normal (OpenGL), and shade, roughness, metal."""
    col, nor, orm = np.full((T, T, 3), base, F32), np.zeros((T, T, 3), F32), np.ones((T, T, 3), F32); nor[..., 2] = 1; orm[..., 2] = 0
    for c in C.values():
        if not hasattr(c, 'normal'): flatnormal(c)
        n = c.normal
        for _ in range(c.k): n = np.dstack([-n[..., 1], n[..., 0], n[..., 2]])
        i = c.inside; c.paste(col, spread(c.color, i)); c.paste(nor, n); c.paste(orm, spread(np.dstack([c.shade, c.rough, c.metal]), i))
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(U8); return u8(col), u8(nor * .5 + .5), u8(orm)
