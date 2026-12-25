"""From folds to a thing the page can draw: a light mesh with thickness, its pieces packed into one picture, folds, seams and weave baked into colour, normal and shade."""
import os, subprocess, tempfile, numpy as np, scipy.ndimage as nd
from kit import *; from drape import edges, normals; from tailor import nearest, mixed

def simplify(P, A, F, want, err=.02, weights=None, lock=None, bits=2):
    """meshoptimizer: P places, A more values per point (normals), points at the same place are the two sides of a seam."""
    P, A = f32(P), f32(A); k = A.shape[1]; w = f32(np.full(k, .5) if weights is None else weights); L = np.zeros(len(P), U8) if lock is None else np.asarray(lock, U8); pad = b'\0' * (-len(L) % 4)
    with tempfile.TemporaryDirectory(dir=TMP) as t:
        with open(f'{t}/i', 'wb') as f: f.write(np.array([len(P), k, F.size, want * 3, bits], I32).tobytes() + np.array([err], F32).tobytes() + P.tobytes() + A.tobytes() + w.tobytes() + L.tobytes() + pad + np.ascontiguousarray(F, np.uint32).tobytes())
        r = subprocess.run(['node', f'{HERE}/simplify.mjs', f'{t}/i', f'{t}/o'], env=dict(os.environ, WEAR_TMP=TMP), capture_output=True, text=True)
        if r.returncode: raise SystemExit(r.stderr)
        return np.fromfile(f'{t}/o', np.uint32).reshape(-1, 3).astype(int), r.stdout.strip()

def pack(sizes, masks, px, gap=5, cell=8):
    """Places charts (boolean pictures, row 0 on top) in a square of px pixels; returns [(x, y, turns by 90 degrees)] or None. Works on cells of a few pixels, lowest place first."""
    n = px // cell; occ = np.zeros((n, n), bool); out = [None] * len(masks)
    def coarse(m): m = np.pad(m, gap); h, w = m.shape; m = np.pad(m, ((0, -h % cell), (0, -w % cell))); return m.reshape(m.shape[0] // cell, cell, -1, cell).any((1, 3))
    for i in sorted(range(len(masks)), key=lambda i: -max(masks[i].shape) * 2 - min(masks[i].shape)):
        best = None
        for k in range(4):
            c = coarse(np.rot90(masks[i], k)); h, w = c.shape
            if h > n or w > n: continue
            s = (n * 2, n * 2); hit = np.fft.irfft2(np.fft.rfft2(occ.astype(float), s) * np.conj(np.fft.rfft2(c.astype(float), s)), s)[:n - h + 1, :n - w + 1] > .5; y, x = np.nonzero(~hit)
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
    """One chart as the painter sees it: u to the right, v upwards, metres; pictures have row 0 on top. inside: the piece itself."""
    def __init__(s, name, U, F, dens, scale=1.0, pad=3):
        s.name, s.scale, s.d, s.pad = name, scale, dens * scale, pad; s.lo = U.min(0); e = U.max(0) - s.lo; s.w, s.h = [int(np.ceil(x * s.d)) + 2 * pad for x in e]; I, _ = raster2(s.px(U), F, s.w, s.h); s.inside = I >= 0; s.u = s.lo[0] + (np.arange(s.w) + .5 - pad) / s.d; s.v = s.lo[1] + (s.h - np.arange(s.h) - .5 - pad) / s.d; s.U, s.V = np.meshgrid(s.u.astype(F32), s.v.astype(F32))
        s.height = np.zeros((s.h, s.w), F32); s.color = np.ones((s.h, s.w, 3), F32) * .5; s.rough = np.full((s.h, s.w), .85, F32); s.metal = np.zeros((s.h, s.w), F32); s.shade = np.ones((s.h, s.w), F32)
    def px(s, U): return np.stack([(U[:, 0] - s.lo[0]) * s.d + s.pad, s.h - ((U[:, 1] - s.lo[1]) * s.d + s.pad)], 1)
    def place(s, x, y, k, T): s.x, s.y, s.k, s.T = x, y, k, T
    def uv(s, U):
        """Flat place on the piece -> place in the whole picture (0 .. 1, v upwards)"""
        q = s.px(U); w, h = s.w, s.h
        for _ in range(s.k): q = np.stack([q[:, 1], w - q[:, 0]], 1); w, h = h, w
        return np.stack([(q[:, 0] + s.x) / s.T, 1 - (q[:, 1] + s.y) / s.T], 1)
    def paste(s, A, a): a = np.rot90(a, s.k); A[s.y:s.y + a.shape[0], s.x:s.x + a.shape[1]] = np.where(np.rot90(s.grown, s.k).reshape(a.shape[:2] + (1,) * (a.ndim - 2)), a, A[s.y:s.y + a.shape[0], s.x:s.x + a.shape[1]])
    @property
    def grown(s): return nd.binary_dilation(s.inside, iterations=4)

def layout(charts, T, fill=1.0):
    """charts: [(name, U, F, scale)]; finds the greatest pixels per metre with which all fit into T x T."""
    area = sum((np.abs((U[F[:, 1]] - U[F[:, 0]])[:, 0] * (U[F[:, 2]] - U[F[:, 0]])[:, 1] - (U[F[:, 1]] - U[F[:, 0]])[:, 1] * (U[F[:, 2]] - U[F[:, 0]])[:, 0]).sum() / 2) * sc * sc for _, U, F, sc in charts); d = T / np.sqrt(area) * .93
    while True:
        C = [Canvas(n, U, F, d, sc) for n, U, F, sc in charts]; at = pack(None, [c.grown for c in C], T)
        if at: break
        d *= .965
    for c, a in zip(C, at): c.place(*a, T)
    return C, d

class Outer:
    """The hung garment with one point per piece and place (seams are doubled), as the finisher needs it."""
    def __init__(s, h):
        S = h.S; s.h, s.S = h, S; s.wp, s.wn = np.empty(len(S.UV), int), np.empty(len(S.UV), int); k = 0
        for no, (ids, Q, t) in enumerate(S.sheet): s.wp[k:k + len(Q)] = ids; s.wn[k:k + len(Q)] = no; k += len(Q)
        s.U, s.F, s.pid = S.UV, S.C, S.pid; s.X = h.x; s.N = normals(h.x, S.F); s.P = s.X[s.wp]; s.names = [q.name for q in h.P]

def light(o, want, err=.004, fine=None):
    """Light mesh out of the fine one: indices into the points of the fine one."""
    N = o.N[o.wp]; F, note = simplify(o.P, N * 1.0, o.F, want, err, weights=[.25] * 3); return F, note
def borders(F, wp):
    """Open edges of a mesh [(a, b)] in the sense of the triangles, seams closed."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = set(map(tuple, wp[e].tolist())); return np.array([x for x, q in zip(e.tolist(), wp[e].tolist()) if (q[1], q[0]) not in k], int).reshape(-1, 2)

def bake(o, C, F, NL, thick=1.0):
    """Folds of the fine mesh and heights of the painter as normals against the light mesh F (indices into the points of o) with normals NL (per place). C: { piece: Canvas }"""
    S = o.S; X, N, wp = o.X, o.N, o.wp; e = X[S.F[:, 1:]] - X[S.F[:, :1]]; U3 = S.flat3(); d = U3[:, 1:] - U3[:, :1]; J = np.einsum('nki,nkj->nij', e, np.linalg.inv(d).transpose(0, 2, 1)); tu, tv = np.zeros((len(S.UV), 3)), np.zeros((len(S.UV), 3))   # columns of J: how places move with u and v
    for k in range(3): np.add.at(tu, S.C[:, k], unit(J[:, :, 0])); np.add.at(tv, S.C[:, k], unit(J[:, :, 1]))
    tu, tv = unit(tu), unit(tv); eL = X[wp[F[:, 1:]]] - X[wp[F[:, :1]]]; dL = o.U[F[:, 1:]] - o.U[F[:, :1]]; JL = np.einsum('nki,nkj->nij', eL, np.linalg.inv(dL + 1e-12 * np.eye(2)).transpose(0, 2, 1)); piece = o.wn[F[:, 0]]
    for name, c in C.items():
        no = o.names.index(name); f = S.C[o.pid == no]; I, B = raster2(c.px(o.U), f, c.w, c.h); ok = I >= 0; t = f[I[ok]]; b = B[ok].astype(F32); mixv = lambda V: np.einsum('nk,nki->ni', b, V[t].astype(F32)); n = unit(mixv(N[wp])); a, q = unit(mixv(tu)), unit(mixv(tv)); H = spread(c.height, c.inside) if not c.inside.all() else c.height; gy, gx = np.gradient(H * c.d); n = unit(n - (gx[ok] * thick)[:, None] * a + (gy[ok] * thick)[:, None] * q)
        k = np.nonzero(piece == no)[0]; I2, B2 = raster2(c.px(o.U), F[k], c.w, c.h); I2 = spread(I2, I2 >= 0); B2 = spread(B2, B2.sum(2) > 0) if False else B2; miss = B2.sum(2) == 0; tl = F[k][I2[ok]]; bl = B2[ok].astype(F32); bl[miss[ok]] = 1 / 3; nl = unit(np.einsum('nk,nki->ni', bl, NL[wp][tl].astype(F32))); Jk = JL[k][I2[ok]].astype(F32); a, q = Jk[:, :, 0], Jk[:, :, 1]; a = unit(a - nl * (a * nl).sum(1, keepdims=True)); q = unit(q - nl * (q * nl).sum(1, keepdims=True))
        v = np.stack([(n * a).sum(1), (n * q).sum(1), np.maximum((n * nl).sum(1), .12)], 1); m = np.zeros((c.h, c.w, 3), F32); m[..., 2] = 1; m[ok] = unit(v); c.normal = spread(m, ok); c.place3 = np.zeros((c.h, c.w, 3), F32); c.place3[ok] = mixv(X[wp]); c.place3 = spread(c.place3, ok); c.up3 = np.zeros((c.h, c.w, 3), F32); c.up3[ok] = n; c.up3 = spread(c.up3, ok); c.ok = ok
def turned(c):
    n = c.normal.copy()
    for _ in range(c.k): n = np.dstack([-n[..., 1], n[..., 0], n[..., 2]])
    return n
def pictures(C, T):
    """All charts together: colour, normal (OpenGL), and shade, roughness, metal."""
    col, nor, orm = np.full((T, T, 3), .5, F32), np.zeros((T, T, 3), F32), np.ones((T, T, 3), F32); nor[..., 2] = 1; orm[..., 2] = 0
    for c in C:
        i = c.inside; c.paste(col, spread(c.color, i)); c.paste(nor, turned(c) if hasattr(c, 'normal') else np.dstack([np.zeros((c.h, c.w, 2), F32), np.ones((c.h, c.w), F32)])); c.paste(orm, spread(np.dstack([c.shade, c.rough, c.metal]), i))
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(U8); return u8(col), u8(nor * .5 + .5), u8(orm)
