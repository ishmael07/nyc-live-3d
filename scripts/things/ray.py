"""ray.c for numpy: built with the C compiler of the machine when it is missing or older than its source."""
import ctypes as ct, os, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('THINGS', '.cache/things'); f32 = np.float32
def lib():
    so, src = os.path.join(WORK, 'ray.so'), os.path.join(HERE, 'ray.c'); os.makedirs(WORK, exist_ok=True)
    if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(src): subprocess.run(['cc', '-O3', '-march=native', '-ffast-math', '-fno-finite-math-only', '-fopenmp', '-shared', '-fPIC', '-w', '-o', so, src, '-lm'], check=True)
    L = ct.CDLL(os.path.abspath(so)); L.bvh_new.restype = ct.c_void_p; return L
L = lib(); p = lambda a: None if a is None else a.ctypes.data_as(ct.c_void_p); fl = ct.c_float; arr = lambda a, t=f32: np.ascontiguousarray(a, t)
class Tree:
    def __init__(s, P, F): s.P, s.F = arr(P), arr(F, np.int32); s.h = ct.c_void_p(L.bvh_new(p(s.P), p(s.F), len(s.F)))
    def __del__(s): L.bvh_free(s.h)
    def trace(s, O, D, far=10):
        O, D = arr(O), arr(D); n = len(O); far = arr(np.broadcast_to(far, n)); T, I, U = np.empty(n, f32), np.empty(n, np.int32), np.empty((n, 2), f32); L.bvh_trace(s.h, n, p(O), p(D), p(far), p(T), p(I), p(U)); return T, I, U
    def open(s, P, N, rays=32, far=.4, bias=.001, side=1, ground=None, fade=True):
        """Share of the sky over each point that nothing covers within `far` metres. side -1: looks into the thing."""
        P, N = arr(P), arr(N); o = np.empty(len(P), f32); L.bvh_open(s.h, len(P), p(P), p(N), rays, fl(far), None, fl(bias), side, fl(-1e9 if ground is None else ground), int(fade), p(o)); return o
def raster(xy, A, w, h):
    """xy (m, 3, 2) texels, A (m, 3, k) → (h, w, k), covered (h, w)"""
    A = arr(A); k = A.shape[-1]; O, M = np.zeros((h, w, k), f32), np.zeros((h, w), np.uint8); L.raster(len(A), p(arr(xy)), p(A), k, w, h, p(O), p(M)); return O, M.astype(bool)
def noise(P, size, oct=4, k=(1, 1, 1), seed=0, ridge=0, lac=2.03, gain=.5): P = arr(P); o = np.empty(len(P), f32); L.noise(len(P), p(P), p(arr(np.array(k, f32) / size)), oct, fl(lac), fl(gain), seed, ridge, p(o)); return o
def cells(P, size, k=(1, 1, 1), seed=0): P = arr(P); n = len(P); a, b, c = (np.empty(n, f32) for _ in range(3)); L.cells(n, p(P), p(arr(np.array(k, f32) / size)), seed, p(a), p(b), p(c)); return a, b, c
def picture(tree, N, UV, MX, kind, inst, TI, A, C, G, cam, light, W, H, spp=16, bounce=2):
    """Corners flat: N (3m, 3), UV (3m, 2), MX (3m, 4); kind and copy per triangle."""
    o = np.empty((H, W, 3), f32); L.render(tree.h, p(tree.P), p(tree.F), p(arr(N)), p(arr(UV)), p(arr(MX)), p(arr(kind, np.uint8)), p(arr(inst, np.int32)), p(arr(TI)), p(arr(A, np.uint8)), A.shape[1], A.shape[0], p(arr(C, np.uint8)), C.shape[1], C.shape[0], p(arr(G, np.uint8)), p(arr(cam)), p(arr(light)), W, H, spp, bounce, p(o)); return o
def cloth(X, a, b, boxes, neck, rn=.022, suck=.0009, g=.0006, bend=.25, damp=.90, friction=.35, shear=.35, iters=420, sweeps=6):
    """Film over lumps (see ray.c). X (rows, columns, 3); a, b: rest lengths down and along each row; boxes: (middle, half size, rounding, 3x3 turn)."""
    X = arr(X).copy(); M, N = X.shape[:2]; r = arr(np.r_[np.broadcast_to(a, M), np.broadcast_to(b, M)]); B = arr([[*m, *h, q, *np.asarray(R).ravel()] for m, h, q, R in boxes]) if len(boxes) else np.zeros((0, 16), f32); par = arr([neck, rn, suck, g, bend, damp, friction, shear]); L.cloth(p(X), M, N, p(r), p(par), p(B), len(B), iters, sweeps); return X.astype(float)
