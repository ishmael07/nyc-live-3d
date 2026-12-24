# Where the bricks of a wall lie. The tile is 64 x 64 inches (1625.6 mm): 8 stretchers x 24 courses, every sixth course headers.
import numpy as np
L = 1625.6; CW = L / 8; CH = L / 24
def layout(n, r, joint, jit):
    """For each pixel: brick id, position from the middle of its brick (mm), half sizes (mm), header or not. jit = how crooked they are laid."""
    mm = L / n; c = (np.arange(n) + .5) * mm; cid = np.empty((n, n), np.int32); U, V, HW, HH = (np.empty((n, n), np.float32) for _ in range(4)); hdr = np.zeros((n, n), bool); k = 0
    for row in range(24):
        ys = np.where((c >= row * CH) & (c < (row + 1) * CH))[0]; header = row % 6 == 3; per = CW / 2 if header else CW; off = CW / 4 if header else (row % 2) * CW / 2
        x = (c - off) % L; b = np.floor(x / per).astype(int); u = x - b * per - per / 2; m = int(round(L / per)); q = b % m; j = r.normal(0, 1, (m, 4)) * jit
        cid[ys] = k + q; U[ys] = u - j[q, 0] * 1.1; V[ys] = (c[ys] - (row + .5) * CH)[:, None] - (j[q, 1] * .7)[None] - (u * j[q, 2] * .0035)[None]
        HW[ys] = (per - joint) / 2 + j[q, 3] * .8; HH[ys] = (CH - joint) / 2; hdr[ys] = header; k += m
    return cid, U, V, HW, HH, hdr, k
