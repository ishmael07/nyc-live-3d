"""Makes a person for the web page out of one of the Microsoft Rocketbox library (MIT License, https://github.com/microsoft/Microsoft-Rocketbox), dressed or as it is.

    python bake.py <raw folder> <library or dressed folder> <name of the look> <out folder> [--hero] [--keep]

raw folder: files of raw.py; library: .../Assets/Avatars; a dressed person is a folder with person.npz, <material>_{color,normal,orm}.png and look.json (scripts/people/wear).
Needs numpy, scipy, Pillow, node with the package meshoptimizer (MESHOPT = folder with its node_modules) and ktx of KTX-Software (KTX = path of the program).
Written are <look>.mdl, <look>_c.ktx2 (colour; alpha = how open to the sky, for hair cards how dense), <look>_n.ktx2 (tilt of the surface to the right in the colours, upwards in alpha) and both pictures again at half size (.s.ktx2).

One picture for the whole body: the left square is the library's picture of the head at half size (every head of the library has the same layout, so face, lips and eyes lie at the same place in all of them), the rest is packed around it by the area it covers on the body.
The points are stored once, coarser levels are lists of triangles on the same points: position (bind pose, our frame), normal, uv, tan (along u, sign of the third axis), bone, weight, kind (part, how much hair or bare skin is painted there, roughness, thin) and flow (along the hairs)."""
import difflib, json, os, subprocess, sys, tempfile, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.signal import fftconvolve
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'assets'))
import model  # scripts/assets/model.py
Image.MAX_IMAGE_PIXELS = None
SKIN, SCALP, CARD, EYE, LASH, MOUTH, TOP, BOTTOM, SHOE, COAT, HAT, SCARF, BAG, HARD, GLOVE, FUR = range(16); SEE = (CARD, LASH, FUR)  # what one can see through
PARTS = ['skin', 'scalp', 'card', 'eye', 'lash', 'mouth', 'top', 'bottom', 'shoe', 'coat', 'hat', 'scarf', 'bag', 'hard', 'glove', 'fur']
AXES = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]]); B = json.load(open(os.path.join(HERE, 'bones.json')))
SHAPES = ['AA_VI_00_Sil', 'AA_VI_01_PP', 'AA_VI_02_FF', 'AA_VI_03_TH', 'AA_VI_04_DD', 'AA_VI_05_KK', 'AA_VI_06_CH', 'AA_VI_07_SS', 'AA_VI_08_nn', 'AA_VI_09_RR', 'AA_VI_10_aa', 'AA_VI_11_E', 'AA_VI_12_I', 'AA_VI_13_O', 'AA_VI_14_U', 'AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight',
          'HB_07_MouthSmile', 'AU_15_LipCornerDepressor', 'AU_01_InnerBrowRaiser', 'AU_02_OuterBrowRaiser', 'AU_04_BrowLowerer', 'AU_05_UpperLidRaiser', 'AU_44_Squint', 'AU_61_EyesTurnLeft', 'AU_62_EyesTurnRight', 'AU_63_EyesUp', 'AU_64_EyesDown']
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype('f4')
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055).astype('f4')
luma = lambda c: c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- what is in the files
def teeth(q, r):
    """Dressing people takes away what nobody sees, and with the lips closed that is half of the mouth: whoever speaks would have gaps in his teeth. Puts it back from the undressed person r."""
    def mouth(p):
        h = next(i for i, m in enumerate(map(str, p['mats'])) if 'head' in m); t = np.where(p['M'] == h)[0]; uv = p['UV'][p['F'][t]]; mid = uv.mean(1); t = t[(mid[:, 0] < 0.205) & (mid[:, 1] < 0.38)]
        return h, t, [tuple(sorted(map(tuple, np.rint(x * 8192).astype(int)))) for x in p['UV'][p['F'][t]]]
    if list(map(str, q['bones'])) != list(map(str, r['bones'])) or list(map(str, q['shapes'])) != list(map(str, r['shapes'])): return
    h, a, ka = mouth(q); _, b, kb = mouth(r); have = dict(zip(ka, a)); gone = b[[k not in have for k in kb]]; both = [(have[k], t) for k, t in zip(kb, b) if k in have]
    if not len(gone) or len(both) < 20: return
    d = np.median([q['P'][q['F'][i]].mean(0) - r['P'][r['F'][j]].mean(0) for i, j in both], 0)                 # a head may sit a little higher on another body
    v, f = np.unique(r['F'][gone], return_inverse=True); n = len(q['P']); add = {'P': r['P'][v] + d, 'V': r['V'][v] + int(q['V'].max()) + 1}
    for k in ('P', 'N', 'UV', 'V', 'BI', 'BW'): q[k] = np.concatenate([q[k], add.get(k, r[k][v]).astype(q[k].dtype)])
    q['D'] = np.concatenate([q['D'], r['D'][:, v]], 1); q['F'] = np.concatenate([q['F'], f.reshape(-1, 3).astype(q['F'].dtype) + n]); q['M'] = np.concatenate([q['M'], np.full(len(gone), h, q['M'].dtype)]); print(f'mouth: {len(gone)} of {len(b)} triangles put back, moved by {np.linalg.norm(d) * 1000:.1f} mm')

def load(raw, lib, look):
    """→ q (arrays of raw.py), pictures { material: { color, normal, specular or orm } }, info of the wardrobe"""
    wear = os.path.join(lib, 'person.npz')
    if os.path.exists(wear):
        q = dict(np.load(wear)); info = json.load(open(os.path.join(lib, 'look.json'))) if os.path.exists(os.path.join(lib, 'look.json')) else {}; base = info.get('base') or str(q['name']); folders = [lib]
        if os.path.exists(f'{raw}/{base}.npz'): teeth(q, dict(np.load(f'{raw}/{base}.npz')))
    else: q = dict(np.load(f'{raw}/{look}.npz')); info, base, folders = {}, look, []
    info['base'] = base
    root = next((os.path.join(d, base, 'Textures') for d in (f'{lib}/Adults', f'{lib}/Professions', os.environ.get('ROCKETBOX', '') + '/Adults', os.environ.get('ROCKETBOX', '') + '/Professions') if os.path.isdir(os.path.join(d, base))), None); T = {}
    for f in [x for d in [root] + folders if d for x in sorted(os.scandir(d), key=lambda e: e.name)]:
        n, e = os.path.splitext(f.name)
        if e in ('.tga', '.png') and '_' in n: a, k = n.rsplit('_', 1); T.setdefault(a, {})[k] = f.path
    for m in map(str, q['mats']):
        if m not in T: T.update({m: T[near] for near in difflib.get_close_matches(m, T, 1, 0.8)})                 # the makers of the library misspelled one of their materials
    used = np.unique(q['M']); q['M'] = np.searchsorted(used, q['M']).astype(q['M'].dtype); q['mats'] = q['mats'][used]             # a material nothing wears any more has no pictures either
    return q, T, info, base

def shape_up(q):
    """Into our frame and size, onto the 52 bones, only the kept face shapes."""
    names = [str(b).split(' ', 1)[1] if ' ' in str(b) else str(b) for b in q['bones']]; build = 'f' if abs(q['J'][names.index('REye')][2] - 1.612) < 0.03 else 'm'; k = B[build]['scale']; to = np.zeros(len(names), int); file = B['file']
    for i in range(len(names)):
        j = i
        while names[j] not in file and q['up'][j] >= 0: j = int(q['up'][j])
        to[i] = file.index(names[j]) if names[j] in file else 0
    W = np.zeros((len(q['P']), 52), 'f4'); np.add.at(W, (np.repeat(np.arange(len(W)), 4), to[q['BI']].ravel()), q['BW'].ravel()); o = np.argsort(-W, 1, kind='stable')[:, :4]; w = np.take_along_axis(W, o, 1); w[w < 0.015] = 0; w /= np.maximum(1e-9, w.sum(1, keepdims=True)); o[w == 0] = 0
    eyes = np.array([q['J'][names.index(n)] for n in ('LEye', 'REye')]) @ AXES.T * k; sh = [str(s) for s in q['shapes']]; D = np.array([q['D'][sh.index(s)] if s in sh else np.zeros_like(q['D'][0]) for s in SHAPES], 'f4') @ AXES.T.astype('f4') * k
    return {'build': build, 'k': k, 'P': (q['P'] @ AXES.T * k).astype('f4'), 'N': unit(q['N'] @ AXES.T).astype('f4'), 'UV': np.stack([q['UV'][:, 0], 1 - q['UV'][:, 1]], 1).astype('f8'), 'F': q['F'].astype('i4'), 'M': q['M'].astype('i4'), 'BI': o.astype('u1'), 'BW': w, 'eyes': eyes, 'D': D, 'mats': [str(m) for m in q['mats']], 'raw': names, 'lead': q['BI'][:, 0]}

def charts(q):
    """Pieces of the picture that hang together: a number per triangle."""
    m = np.zeros(len(q['P']), 'i4'); m[q['F'].ravel()] = np.repeat(q['M'], 3); key = np.concatenate([np.rint(q['UV'] * 20000).astype('i8'), np.rint(q['P'] * 1e5).astype('i8'), m[:, None]], 1); _, back = np.unique(key, axis=0, return_inverse=True); f = back.ravel()[q['F']]
    e = np.concatenate([f[:, :2], f[:, 1:]]); n = f.max() + 1; c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False)[1][f[:, 0]]; return np.unique(c, return_inverse=True)[1].ravel()

def raster(xy, F, w, h, grow=0.02):
    """xy: points in pixels. → the triangle at each pixel or -1, and its place in it (weights of the second and third corner)"""
    T = np.full((h, w), -1, 'i4'); U = np.zeros((h, w, 2), 'f4'); A = xy[F] - 0.5
    for t, (a, b, c) in enumerate(A):
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1; x1, y1 = min(x1, w), min(y1, h)
        if x1 <= x0 or y1 <= y0: continue
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        x, y = np.arange(x0, x1) - a[0], (np.arange(y0, y1) - a[1])[:, None]; u = (x * (c[1] - a[1]) - (c[0] - a[0]) * y) / d; v = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / d; on = (u >= -grow) & (v >= -grow) & (u + v <= 1 + grow)
        s = T[y0:y1, x0:x1]; s[on] = t; z = U[y0:y1, x0:x1]; z[on] = np.stack([u, v], 2)[on]
    return T, U

# ---------------------------------------------------------------- pictures of the library
def picture(path, linear=False):
    a = np.asarray(Image.open(path), 'f4') / 255; a = a[..., None].repeat(3, 2) if a.ndim == 2 else a; return a if linear else np.concatenate([lin(a[..., :3]), a[..., 3:]], 2)

# Signs that belong to nobody's clothes here: a comic face, a maker's mark, letters on an arm, the red cross on a card. Boxes in the picture (x0, y0, x1, y1), and from where cloth is taken instead (dx, dy)
SIGNS = {'Male_Adult_09': [(0.44, 0.545, 0.60, 0.685, 0, -0.16), (0.53, 0.785, 0.615, 0.845, -0.12, 0), (0.085, 0.735, 0.135, 0.835, 0.07, 0)], 'on Male_Adult_16': [(0.420, 0.520, 0.578, 0.745, 0, -0.345)], 'on Female_Adult_08': [(0.415, 0.465, 0.575, 0.622, 0, -0.335)], 'Male_Adult_17': [(0.505, 0.475, 0.585, 0.535, 0, 0.0)], 'Medical_Female_02': [(0.565, 0.010, 0.59, 0.036, 0.03, 0)], 'Police_Male_03': [(0.108, 0.470, 0.176, 0.552, 0, 0), (0.828, 0.470, 0.896, 0.552, 0, 0), (0.545, 0.420, 0.592, 0.476, 0, 0)]}
def clean(a, base):
    """The picture of a body without such signs: the fine grain comes from beside them, the broad colour grows in from their edge."""
    h, w = a.shape[:2]; a = a.copy(); c = a[..., :3]
    for x0, y0, x1, y1, dx, dy in SIGNS.get(base, []):
        m = np.zeros((h, w), 'f4'); m[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 1; e = 0.010 * w; box = (slice(max(0, int((y0 - 0.06) * h)), int((y1 + 0.06) * h)), slice(max(0, int((x0 - 0.06) * w)), int((x1 + 0.06) * w))); z = c[box]; k = m[box]; soft = ndi.gaussian_filter(k, e / 3)[..., None]
        if dx == dy == 0: c[box] = z * (1 - soft) + ndi.gaussian_filter(z, (0.007 * w, 0.007 * w, 0)) * soft; continue
        low = lambda v: ndi.gaussian_filter(v, (e, e, 0)); hole = ndi.binary_dilation(k > 0.5, iterations=3); broad = low(spread(z, ~hole)); from_ = np.roll(c, (-int(dy * h), -int(dx * w)), (0, 1))[box]; c[box] = z * (1 - soft) + np.clip(broad + from_ - low(from_), 0, 1) * soft
    if base.startswith('Construction'): red = (c[..., 0] > 0.10) & (c[..., 0] > 3 * c[..., 1]) & (c[..., 0] > 2.2 * c[..., 2]); l, n = ndi.label(ndi.binary_dilation(red, iterations=2)); size = np.bincount(l.ravel()); spot = (l > 0) & (size[l] < 0.0012 * h * w); c[:] = spread(c, ~spot)
    return a

def sample(img, uv):
    """Bilinear; uv 0..1, v downwards"""
    h, w = img.shape[:2]; return np.stack([ndi.map_coordinates(img[..., c], [uv[:, 1] * h - 0.5, uv[:, 0] * w - 0.5], order=1, mode='nearest') for c in range(img.shape[2])], 1) if img.ndim == 3 else ndi.map_coordinates(img, [uv[:, 1] * h - 0.5, uv[:, 0] * w - 0.5], order=1, mode='nearest')

def kinds(q, T, c, over):
    """Which part of the clothing or the body each triangle belongs to."""
    F, UV, M = q['F'], q['UV'], q['M']; kind = np.full(len(F), TOP); mats = q['mats']; head = next(i for i, m in enumerate(mats) if 'head' in m); name = lambda i: mats[i].split('_', 1)[1].lower() if '_' in mats[i] else mats[i].lower()
    mid = UV[F].mean(1); P0 = q['P'][F].mean(1); lead = np.array(q['raw'])[q['lead'][F]]; big = np.array([np.unique(r, return_counts=True)[0][np.argmax(np.unique(r, return_counts=True)[1])] for r in lead])
    face = picture(T[mats[head]]['color']); h = face.shape[0]; cheek = face[int(0.31 * h):int(0.40 * h), int(0.41 * h):int(0.59 * h), :3].reshape(-1, 3); q['skin'] = np.median(cheek, 0); q['face'] = face
    t = M == head; kind[t] = SKIN; kind[t & (mid[:, 0] < 0.205) & (mid[:, 1] > 0.62)] = MOUTH
    for x in np.unique(c[t]):                                                  # the eyes are two small balls of their own; two heads of the library have them at another place of the picture
        j = t & (c == x); z = q['P'][F[j]].reshape(-1, 3)
        if np.ptp(z, 0).max() < 0.045 and min(np.linalg.norm(z.mean(0) - e) for e in q['eyes']) < 0.02: kind[j] = EYE
    main = np.bincount(c[t & (kind == SKIN)]).argmax(); kind[t & (kind == SKIN) & (c != main)] = SCALP                      # plaits and buns are pieces of their own
    for i, m in enumerate(mats):
        n, t = name(i), M == i
        if i == head: continue
        if n == 'opacity':
            z = q['P'][F].mean(1); near = np.min([np.linalg.norm(z - e, axis=1) for e in q['eyes']], 0); size = np.array([np.ptp(q['P'][F[c == x]].reshape(-1, 3), 0).max() for x in range(c.max() + 1)]); kind[t] = CARD; kind[t & (near < 0.032) & (size[c] < 0.05)] = LASH; continue
        for key, v in (('fur', FUR), ('coat', COAT), ('jacket', COAT), ('hood', TOP), ('hat', HAT), ('cap', HAT), ('beanie', HAT), ('helmet', HAT), ('scarf', SCARF), ('bag', BAG), ('pack', BAG), ('glove', GLOVE), ('shoe', SHOE), ('boot', SHOE), ('body', TOP)):
            if key in n: kind[t] = v; break
        else: kind[t] = HARD
        if 'body' not in n: continue
        img = picture(T[m]['color'])[..., :3]; img = ndi.zoom(ndi.uniform_filter(img, (4, 4, 0)), (0.25, 0.25, 1), order=0); w = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [2, 1, 2], [1, 2, 2.0]]); w /= w.sum(1, keepdims=True); f = np.flatnonzero(t)
        p = np.einsum('kj,tjc->tkc', w, UV[F[f]]).reshape(-1, 2); col = sample(img, p).reshape(len(f), len(w), 3); s = np.log(np.maximum(col, 2e-3)) - np.log(np.maximum(q['skin'], 2e-3)); l = s.mean(2, keepdims=True); d = np.sqrt((((s - l) * 1.6) ** 2).sum(2) + (0.55 * l[..., 0]) ** 2); like = np.median(d, 1); q.setdefault('like', np.full(len(F), 9.0))[f] = like
        bb = big[f]; hand = np.array(['Finger' in b or 'Hand' in b for b in bb]); foot = np.array(['Foot' in b or 'Toe' in b for b in bb]); leg = np.array([b in ('L Thigh', 'R Thigh', 'L Calf', 'R Calf', 'Pelvis') for b in bb]); k = np.where(foot, SHOE, np.where(leg, BOTTOM, TOP)); skin = like < np.where(hand, 0.75, 0.42)
        for x in np.unique(c[f]):                                              # hems and cuffs hang on other bones than the garment they belong to: a piece votes on what it is
            j = c[f] == x; cl = j & ~skin; only = hand[j].mean() > 0.97; vote = np.bincount(np.where(hand[cl], TOP, k[cl]), minlength=16) if cl.any() else np.zeros(16); own = GLOVE if only else int(vote.argmax()) if vote.any() else TOP; k[cl] = np.where(foot[cl] & (own == BOTTOM) & (P0[f[cl], 2] < 0.05), SHOE, own); skin[j] = skin[j] if not only or (~skin[j]).mean() > 0.6 else True
        k = np.where(skin, SKIN, k); kind[f] = k
    # single triangles follow their neighbours in the same piece
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); tri = np.tile(np.arange(len(F)), 3); key = e[:, 0].astype('i8') * len(q['P']) + e[:, 1]; o = np.argsort(key, kind='stable'); s = key[o]; same = np.flatnonzero(s[1:] == s[:-1]); a, b = tri[o][same], tri[o][same + 1]; body = (kind == SKIN) & (M != head) | (kind >= TOP) & (kind != FUR)
    for _ in range(3):
        H = np.zeros((len(F), 16)); np.add.at(H, (a, kind[b]), 1); np.add.at(H, (b, kind[a]), 1); H[np.arange(len(F)), kind] += 0.9; new = H.argmax(1); kind = np.where(body & (new != EYE) & (new != CARD) & (new != FUR), new, kind)
    for rule in over: kind = rule(q, c, kind, big)
    return kind

# ---------------------------------------------------------------- the common picture
def groups(q, c):
    """Pieces that use the same part of the picture stay together."""
    n = c.max() + 1; R = 256; X = np.zeros((n, R * R), bool); m = np.array([q['M'][c == i][0] for i in range(n)])
    for i in range(n): X[i] = raster(q['UV'][q['F'][c == i]].reshape(-1, 2) * R, np.arange(3 * (c == i).sum()).reshape(-1, 3), R, R, 0.2)[0].ravel() >= 0
    A = X.sum(1); O = X.astype('f4') @ X.T.astype('f4'); near = (O > 0.3 * np.minimum(A[:, None], A[None])) & (m[:, None] == m[None]) & (A[:, None] > 0); return connected_components(coo_matrix(near), False)[1]

def pack(q, c, g, kind, W, H, fine):
    """→ for every group: how much the picture shrinks, whether it is turned, where it goes. fine: how much finer than cloth a part is drawn"""
    CELL = 8; F, UV, P = q['F'], q['UV'], q['P']; head = next(i for i, m in enumerate(q['mats']) if 'head' in m); grp = g[c]; n = g.max() + 1; e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; area = np.linalg.norm(np.cross(e1, e2), axis=1) / 2; d1, d2 = UV[F[:, 1]] - UV[F[:, 0]], UV[F[:, 2]] - UV[F[:, 0]]; flat = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2
    side = [q['size'][q['M'][grp == i][0]] for i in range(n)]; G = []
    for i in range(n):
        t = grp == i; k = np.bincount(kind[t], area[t], minlength=16).argmax()
        if q['M'][t][0] == head: G.append(None); continue
        good = t & (flat > 1e-9); per = np.sqrt(np.median((area[good] / flat[good]).clip(1e-6, 1e6))) if good.any() else 0.5; uv = UV[F[t]].reshape(-1, 2); G.append({'uv': uv, 'lo': uv.min(0), 'hi': uv.max(0), 'm': per * fine.get(int(k), 1.0), 's': side[i]})  # m: metres that one width of the picture covers, weighted
    occ0 = np.zeros((H // CELL, W // CELL), bool); hc = raster(UV[F[q['M'] == head]].reshape(-1, 2) * 1024 / CELL, np.arange(3 * (q['M'] == head).sum()).reshape(-1, 3), W // CELL, H // CELL, 0.3)[0] >= 0; occ0 |= ndi.binary_dilation(hc, np.ones((3, 3)))
    def lay(D):  # D: pixels a metre of cloth
        occ = occ0.copy(); out = {}; order = sorted((i for i in range(n) if G[i]), key=lambda i: -np.prod((G[i]['hi'] - G[i]['lo']) * G[i]['m']))
        for i in order:
            o = G[i]; k = min(o['m'] * D, o['s'] * 1.0); size = np.ceil((o['hi'] - o['lo']) * k / CELL).astype(int) + 2; xy = (o['uv'] - o['lo']) * k / CELL + 1; m = ndi.binary_dilation(raster(xy, np.arange(len(xy)).reshape(-1, 3), *size, 0.4)[0] >= 0, np.ones((2, 2))); best = None
            for r, mm in ((0, m), (1, np.rot90(m, -1))):
                if mm.shape[0] > occ.shape[0] or mm.shape[1] > occ.shape[1]: continue
                v = fftconvolve(occ.astype('f4'), mm[::-1, ::-1].astype('f4'), 'valid'); y, x = np.nonzero(v < 0.5)
                if len(x) == 0: continue
                s = (y + mm.shape[0]) * 1.0 + (x + mm.shape[1]) * 0.55; j = s.argmin()
                if best is None or s[j] < best[0]: best = (s[j], r, x[j], y[j], mm)
            if best is None: return None
            _, r, x, y, mm = best; occ[y:y + mm.shape[0], x:x + mm.shape[1]] |= mm; out[i] = {'k': k, 'r': r, 'x': int(x) * CELL, 'y': int(y) * CELL, 'size': size * CELL, 'lo': o['lo'], 'pad': CELL}
        return out
    a, b, best = 200.0, 1300.0, None
    for _ in range(7):
        d = (a * b) ** 0.5; r = lay(d)
        if r: a, best = d, r
        else: b = d
    return best, a, head

def tuck(q, kind, room=((BOTTOM, 0.034), (SKIN, 0.022), (TOP, 0.012), (SHOE, 0.02))):
    """Legs and shirts under a coat are pulled in: when somebody walks they would come through the cloth."""
    P, F = q['P'], q['F']; over = np.isin(kind, (COAT, SCARF)); head = q['M'] == next(i for i, m in enumerate(q['mats']) if 'head' in m)
    if not (kind == COAT).any(): return
    f = F[over]; u = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) / np.array([[3], [6], [6], [6.0]]); C = np.einsum('kj,tjc->tkc', u, P[f]).reshape(-1, 3); fn = unit(np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])); fn = np.repeat(fn, 4, 0); tree = cKDTree(C); want = np.zeros(len(P)); seen = np.zeros(len(P), bool)
    for k, r in room: v = np.unique(F[(kind == k) & ~head]); want[v] = np.maximum(want[v], r)
    want[np.unique(F[over | head])] = 0; v = np.flatnonzero(want > 0); d, i = tree.query(P[v], 24, distance_upper_bound=0.11); ok = np.isfinite(d); i = np.where(ok, i, 0); to = C[i] - P[v][:, None]; out = (to * q['N'][v][:, None]).sum(2); side = np.where(ok & (out > 0.25 * d) & ((fn[i] * q['N'][v][:, None]).sum(2) > 0.2), d, 9).min(1); inside = np.where(ok & (out < 0) & ((fn[i] * q['N'][v][:, None]).sum(2) > 0.2) & (d < 0.02), d, 0).max(1)
    push = np.zeros(len(P)); push[v] = np.where(side < 1, np.maximum(0, want[v] - side), 0) + np.where((side > 1) & (inside > 0), inside + want[v] * 0.6, 0); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); at = np.unique(np.rint(P * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel(); n = at.max() + 1; A = coo_matrix((np.ones(len(e) * 2), (np.r_[at[e[:, 0]], at[e[:, 1]]], np.r_[at[e[:, 1]], at[e[:, 0]]])), (n, n)).tocsr(); A.data[:] = 1; deg = np.maximum(A.sum(1).A1 if hasattr(A.sum(1), 'A1') else np.asarray(A.sum(1)).ravel(), 1); g = np.zeros(n); np.maximum.at(g, at, push); cap = np.zeros(n); np.maximum.at(cap, at, want); N = np.zeros((n, 3)); np.add.at(N, at, q['N']); N = unit(N)
    for _ in range(4): g = np.where(cap > 0, np.maximum(g * 0.9, (A @ g) / deg), 0)
    q['P'] = (P - (N[at] * g[at][:, None])).astype('f4'); print(f'tucked in: {(g > 0.002).sum()} places, up to {g.max() * 1000:.0f} mm')

def carry(uv, p, W, H):
    """Place in the old picture → place in the common one, in pixels"""
    x, y = ((uv - p['lo']) * p['k'] + p['pad']).T
    return np.stack([p['x'] + p['size'][1] - y, p['y'] + x], 1) if p['r'] else np.stack([p['x'] + x, p['y'] + y], 1)

def resized(img, box, w, h):
    """Part of a picture (box in pixels, may stick out) at a new size, channel by channel in floating point"""
    x0, y0, x1, y1 = box; H, W = img.shape[:2]; a, b, c, d = max(0, int(np.floor(x0)) - 8), max(0, int(np.floor(y0)) - 8), min(W, int(np.ceil(x1)) + 8), min(H, int(np.ceil(y1)) + 8); pad = [(max(0, 8 - int(np.floor(y0))), max(0, int(np.ceil(y1)) + 8 - H)), (max(0, 8 - int(np.floor(x0))), max(0, int(np.ceil(x1)) + 8 - W))]
    s = np.pad(img[b:d, a:c], pad + [(0, 0)] * (img.ndim - 2), 'edge'); ox, oy = a - pad[1][0], b - pad[0][0]; s = s if s.ndim == 3 else s[..., None]
    return np.stack([np.asarray(Image.fromarray(s[..., k]).resize((w, h), Image.BOX if (x1 - x0) > 1.02 * w else Image.BICUBIC, box=(x0 - ox, y0 - oy, x1 - ox, y1 - oy))) for k in range(s.shape[2])], 2)

class Sky:
    """How much of the sky a place sees past the body: the body is looked at once from 72 sides, how far it reaches there is kept, and any number of places can then be asked for."""
    def __init__(self, P, F, solid, dirs=72, cell=0.006):
        rng = np.random.default_rng(1); a, b, c = P[F[solid]].transpose(1, 0, 2); area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; m = np.maximum(1, np.ceil(area / (cell * 0.7) ** 2)).astype(int); t = np.repeat(np.arange(len(m)), m); u = rng.random((len(t), 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; S = (a[t] + (b - a)[t] * u[:, :1] + (c - a)[t] * u[:, 1:]).astype('f4')
        i = np.arange(dirs) + 0.5; z = 1 - 2 * i / dirs; r = np.sqrt(1 - z * z); D = np.stack([r * np.cos(i * 2.399963), r * np.sin(i * 2.399963), z], 1).astype('f4'); lo, hi = S.min(0), S.max(0); box8 = np.array([[(lo, hi)[i >> k & 1][k] for k in range(3)] for i in range(8)], 'f4'); self.cell = cell; self.side = []
        for d in D:
            x = unit(np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0])); X = np.stack([x, np.cross(d, x), d], 1).astype('f4'); s = S @ X; z8 = box8 @ X; lo = z8.min(0).astype('f4'); n = np.ceil((z8.max(0) - lo) / cell).astype(int) + 3; ij = ((s[:, :2] - lo[:2]) / cell + 1).astype('i4'); top = np.full(n[0] * n[1], -9, 'f4'); np.maximum.at(top, ij[:, 0] * n[1] + ij[:, 1], s[:, 2]); self.side.append((d, X, lo, n, top))
    def open(self, Q, N):
        """Places Q with normals N → 0..1"""
        cell = self.cell; N = N.astype('f4'); got = np.zeros(len(Q), 'f4'); full = np.zeros(len(Q), 'f4'); Q = (Q + N * 0.002).astype('f4')
        for d, X, lo, n, top in self.side:
            w = N @ d; on = w > 0.03; p = Q[on] @ X; k = np.clip(((p[:, :2] - lo[:2]) / cell + 1).astype('i4'), 0, n[:2] - 1); v = w[on]; free = top[k[:, 0] * n[1] + k[:, 1]] < p[:, 2] + 0.004 + 0.8 * cell * np.sqrt(1 - v ** 2) / np.maximum(v, 0.15); got[on] += v * free; full[on] += v
        return got / np.maximum(full, 1e-6)

def spread(img, ok, soft=0):
    """Fills what is not ok with the nearest ok pixel"""
    i = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True); return img[tuple(i)]

# ---------------------------------------------------------------- hair, skin, light
def hairy(f):
    """f: the head picture, 1024 square. → how much of what is painted at each pixel is hair, 0..1 (told by colour, by the restless pattern of strands and by where on a head hair can be)"""
    n = f.shape[0]; y, x = np.mgrid[0:n, 0:n] / n; ax = abs(x - 0.5); s = np.log(np.maximum(np.median(f[int(0.31 * n):int(0.40 * n), int(0.41 * n):int(0.59 * n)].reshape(-1, 3), 0), 1e-3)); L = np.log(np.maximum(f, 1.5e-3)); lu = L.mean(2)
    b = np.stack([ndi.gaussian_filter(L[..., k], 4) for k in range(3)], 2) - s; l = b.mean(2); chroma = np.sqrt(((b - l[..., None]) ** 2).sum(2)); dark = np.maximum(-l, 0); e = ndi.gaussian_filter(np.hypot(ndi.gaussian_filter(lu, 1, order=(0, 1)), ndi.gaussian_filter(lu, 1, order=(1, 0))), 7)
    face = np.exp(-(((ax) / 0.155) ** 2 + ((y - 0.335) / 0.20) ** 2) ** 2); neck = smooth(0.50, 0.62, y) * smooth(0.42, 0.25, ax); ear = np.exp(-((ax - 0.262) / 0.05) ** 4 - ((y - 0.37) / 0.075) ** 4); above = np.minimum(1, smooth(0.30, 0.12, y) + smooth(0.27, 0.40, ax) * smooth(0.55, 0.35, y))
    v = 2.4 * (dark - 0.55) + 3.2 * (chroma - 0.30) + 34 * (e - 0.045) - 3.2 * face - 3.5 * neck - 7.0 * ear + 1.1 * above; p = ndi.gaussian_filter(1 / (1 + np.exp(-2.6 * v)), 3)
    hole = np.maximum.reduce([np.exp(-(((ax - 0.083) / 0.062) ** 2 + ((y - 0.287) / 0.034) ** 2) ** 3), np.exp(-((ax / 0.05) ** 2 + ((y - 0.352) / 0.03) ** 2) ** 3), np.exp(-((ax / 0.082) ** 2 + ((y - 0.412) / 0.026) ** 2) ** 3), np.exp(-(((ax - 0.085) / 0.082) ** 2 + ((y - 0.248) / 0.030) ** 2) ** 3)])  # eyes, nostrils, lips, brows
    p = np.where(p > 0.5, np.maximum(p, ndi.gaussian_filter(ndi.binary_closing(p > 0.5, np.ones((3, 3)), 12).astype('f4'), 3)), np.maximum(p, ndi.gaussian_filter((ndi.binary_closing(p > 0.5, np.ones((3, 3)), 12) & (above > 0.5)).astype('f4'), 3)))
    lab, k = ndi.label(p < 0.5); home = lab[int(0.34 * n), n // 2]; ears = {lab[int(0.37 * n), int((0.5 + d) * n)] for d in (-0.262, 0.262)}; size = np.bincount(lab.ravel()); bare = np.isin(lab, [i for i in range(1, k + 1) if i == home or i in ears or size[i] > 0.012 * n * n]); p = np.maximum(p, ndi.gaussian_filter(((p < 0.5) & ~bare).astype('f4'), 3))  # a bald spot in the middle of the hair is a mistake
    lab, k = ndi.label(p > 0.5); size = np.bincount(lab.ravel()); p = p * ndi.gaussian_filter((~np.isin(lab, [i for i in range(1, k + 1) if size[i] < 0.012 * n * n]) | (lab == 0)).astype('f4'), 3) if k else p  # and so is a tuft on the cheek
    return np.clip(p * (1 - hole), 0, 1).astype('f4')

LAB = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]); WP = np.array([0.95047, 1, 1.08883])
def lab(c): f = np.cbrt(np.maximum(c @ LAB.T / WP, 1e-3)); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def complexion(c):
    """The colour of a cheek (linear) → the same lightness with the hue and strength that skin really has: a and b as measured on people from very light to very dark skin"""
    f = np.cbrt(np.maximum(LAB @ c / WP, 0.009)); L, a, b = 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2]); g = lambda v: np.interp(L, [22, 32, 42, 52, 62, 70], v); a2, b2 = g([7.5, 10.5, 12.5, 13.0, 12.5, 11.0]), g([8.0, 12.5, 16.5, 18.5, 17.0, 15.0]); a, b = a + (a2 - a) * 0.75, b + (b2 - b) * 0.75
    fy = (L + 16) / 116; return np.maximum(np.linalg.solve(LAB, np.array([fy + a / 500, fy, fy - b / 200]) ** 3 * WP), 0.004)

def soft_hair(q, kind):
    """Normals of the hair cards: as if the hair were one soft body, so that neighbouring strips take the light alike whichever way they are bent"""
    P, F, N = q['P'], q['F'], q['N']; i = np.unique(F[kind == CARD])
    if not len(i): return
    eye = q['eyes'].mean(0); s = P[np.unique(F[np.isin(kind, (SKIN, SCALP))])]; s = s[s[:, 2] > eye[2]]; a, b = s.min(0), s.max(0); c = np.array([(a[0] + b[0]) / 2, 0, eye[2] + 0.02]); r = np.array([(b[0] - a[0]) / 2, b[1], b[2] - c[2]]); p = P[i]; z = np.clip(p[:, 2], c[2] - 0.16, c[2]); o = unit(np.stack([(p[:, 0] - c[0]) / r[0] ** 2, p[:, 1] / r[1] ** 2, (p[:, 2] - z) / r[2] ** 2 + 0.15 / r[2]], 1)); n = N[i]; n = n * np.where((n * o).sum(1) < 0, -1, 1)[:, None]; N[i] = unit(o * 0.65 + n * 0.45)

def opening(q, kind):
    """Shape of the open eye as seen from the middle of the ball, in ball radii: where its corners are (nose side, outer side), their heights, how far the upper lid rises and the lower one hangs between them; and the colour of the iris"""
    out = []; F, P = q['F'], q['P']; near = np.isin(kind, (SKIN, SCALP))
    for e, side in zip(q['eyes'], (1, -1)):
        v = P[np.unique(F[kind == EYE])]; r = np.median(np.linalg.norm(v[v[:, 1] * side > 0] - e, axis=1)); d = (P - e) * [1, side, 1]; l = np.linalg.norm(d, axis=1); t = near & (l[F] < r * 1.9).all(1) & (l[F] > r * 0.99).any(1) & (d[F][..., 0] > 0.1 * r).all(1)
        a = np.stack([np.arctan2(d[:, 1], d[:, 0]), np.arcsin(np.clip(d[:, 2] / l, -1, 1))], 1); n = 480; T = raster((a[F[t]].reshape(-1, 2) + 1.2) / 2.4 * n, np.arange(3 * t.sum()).reshape(-1, 3), n, n, 0.0)[0]; lab, _ = ndi.label(T < 0); m = lab == lab[n // 2, n // 2]; h = m.sum(0); x = np.flatnonzero(h > 3); at = lambda i: i / n * 2.4 - 1.2
        if len(x) < 30 or len(x) > 0.8 * n: out.append([np.nan] * 7); continue
        up = np.array([at(np.flatnonzero(m[:, i]).max() + 1) for i in x]); lo = np.array([at(np.flatnonzero(m[:, i]).min()) for i in x]); x = at(x + 0.5); c = (x[0] + x[-1]) / 2; w = (x[-1] - x[0]) / 2; u = (x - c) / w; A = lambda p: np.stack([np.ones_like(u), u, 1 - np.abs(u) ** p], 1); k = np.zeros((2 * len(u), 4)); k[:len(u), :3] = A(2.3); k[len(u):, :2] = A(2.4)[:, :2]; k[len(u):, 3] = -A(2.4)[:, 2]; s = np.linalg.lstsq(k, np.concatenate([up, lo]), rcond=None)[0]; out.append([c, w, *s, np.abs(k @ s - np.concatenate([up, lo])).mean()])
    o = np.nanmean(out, 0) if np.isfinite(out).any() else np.array([0.1637, 0.8856, -0.0822, -0.0016, 0.3446, 0.2238, 0.02] if q['build'] == 'f' else [0.1675, 0.7975, -0.094, -0.0174, 0.2785, 0.2088, 0.02])     # hair or fur before both eyes: the middle of all the others
    f = q['face']; h = f.shape[0]; y, x = np.mgrid[0:h, 0:h] / h; r = np.hypot(x - 0.2635, y - (1 - 0.068)); ring = f[(r > 0.0075) & (r < 0.0135)][:, :3]; return [round(float(v), 4) for v in o[:6]], float(o[6]), [round(float(v), 4) for v in np.median(ring, 0)]

def flatten(col, w, N, A, keep=0.0, tint=0.6):
    """Takes light out that is painted into the colours: what follows the openness and the direction of the surface. col: (n, 3) linear, w: how sure we are that a place shows the plain material"""
    on = w > 0.5
    if on.sum() < 400: return col
    X = np.stack([np.ones(len(col)), np.log(A + 0.08), N[:, 2], N[:, 2] ** 2, N[:, 0], N[:, 0] ** 2], 1); i = np.flatnonzero(on); i = i[:: max(1, len(i) // 60000)]; out = np.log(np.maximum(col, 1e-3)); lum = out @ np.array([0.3, 0.6, 0.1], 'f4'); ref = np.average(X[i], 0, w[i] * (A[i] > 0.6) + 1e-6)
    def fit(y):
        q = i
        for _ in range(3): x = X[q]; a = np.linalg.solve(x.T @ x + np.diag([0, 1, 1, 1, 1, 1.0]) * len(q) * 0.004, x.T @ y[q]); r = y[i] - X[i] @ a; q = i[abs(r - np.median(r)) < 2.0 * max(np.median(abs(r - np.median(r))) * 1.48, 0.02)]
        return (X - ref) @ a
    f = np.clip(fit(lum), -1.2, 0.5) * (1 - keep)
    for k in range(3): out[:, k] -= f + tint * np.clip(fit(out[:, k] - lum), -0.35, 0.35)
    return np.where(w[:, None] > 0, np.exp(out) * w[:, None] + col * (1 - w[:, None]), col).astype('f4')

def strands(l, w):
    """Direction along the strands at every pixel as the cosine and sine of twice the angle (to the right, upwards), length = how sure"""
    gx, gy = ndi.gaussian_filter(l, 1.2, order=(0, 1)), ndi.gaussian_filter(l, 1.2, order=(1, 0)); s = lambda a: ndi.gaussian_filter(a * w, 9); xx, yy, xy = s(gx * gx), s(gy * gy), s(gx * gy); m = np.sqrt((xx - yy) ** 2 + 4 * xy * xy) + 1e-12; a = m / (xx + yy + 1e-12); return -(xx - yy) / m * a, 2 * xy / m * a

def pictures(q, T, c, g, kind, W, H, place, head, info):
    """→ colours (sRGB, alpha), tilt of the surface (x, y), and what is where (0 skin .. 1 hair or cloth, strands, roughness) at a quarter of the size, place of all corners in the picture"""
    F = q['F']; grp = g[c]; n = g.max() + 1; xy = np.zeros((len(F), 3, 2)); col = np.zeros((H, W, 3), 'f4'); alp = np.zeros((H, W), 'f4'); nor = np.zeros((H, W, 2), 'f4'); rough = np.full((H, W), 0.7, 'f4'); shade0 = np.ones((H, W), 'f4'); own = np.zeros((H, W), bool); real = np.zeros((H, W), bool); cache = {}
    def pics(m):
        if m not in cache:
            t = T[q['mats'][m]]; borrowed = info.get('body', '') if q['mats'][m] == 'legs_body' else ''; a = picture(t['color']); a = clean(a, info['base'] if not borrowed else borrowed) if '_body' in q['mats'][m] else a; a = clean(a, 'on ' + borrowed) if borrowed else a; nm = picture(t['normal'], True)[..., :3] if 'normal' in t else None; orm = picture(t['orm'], True) if 'orm' in t else None; sp = picture(t['specular'], True)[..., :3].max(2) if 'specular' in t else None; cache.clear(); cache[m] = (a, nm, orm, sp)
        return cache[m]
    for i in sorted(range(n), key=lambda i: (q['M'][grp == i][0], i)):
        t = grp == i; m = int(q['M'][t][0]); a, nm, orm, sp = pics(m); hh, ww = a.shape[:2]; uv = q['UV'][F[t]].reshape(-1, 2); cards = kind[t][0] in SEE
        if m == head: xy[t] = (uv * 1024).reshape(-1, 3, 2); x0, y0, w, h, r = 0, 0, 1024, 1024, 0; box = (0, 0, ww, hh)
        else: p = place[i]; xy[t] = carry(uv, p, W, H).reshape(-1, 3, 2); w, h = (int(v) for v in p['size']); r = p['r']; x0, y0 = p['x'], p['y']; k = p['k'] / ww; lo = p['lo'] * [ww, hh] - p['pad'] / k; box = (lo[0], lo[1], lo[0] + w / k, lo[1] + h / k)
        rot = (lambda z: np.rot90(z, -1)) if r else (lambda z: z); on = raster(xy[t].reshape(-1, 2) - [x0, y0], np.arange(3 * t.sum()).reshape(-1, 3), h if r else w, w if r else h, 0.05)[0] >= 0; wide = ndi.binary_dilation(on, np.ones((3, 3)), 4); sl = (slice(y0, y0 + wide.shape[0]), slice(x0, x0 + wide.shape[1])); wide &= ~own[sl]; Z = lambda z: rot(resized(z, box, w, h))[..., :]
        A = Z(a[..., 3:]) [..., 0] if a.shape[2] > 3 and cards else np.ones(wide.shape, 'f4')
        if cards:                                                              # colours under the see-through parts come from the strands beside them
            al = np.clip(a[..., 3:], 0, 1); pre = Z(a[..., :3] * al); C = pre / np.maximum(A[..., None], 0.02); C = spread(C, (A > 0.25) & on); A = np.where(on, A, 0)
        else: C = Z(a[..., :3])
        col[sl][wide] = C[wide]; alp[sl][wide] = A[wide]; own[sl] |= wide; real[sl] |= on
        if nm is not None:
            v = Z(nm) * 2 - 1; v = v / np.maximum(0.2, np.linalg.norm(v, axis=2, keepdims=True)); v = np.stack([v[..., 1], -v[..., 0]], 2) if r else v[..., :2]; nor[sl][wide] = v[wide]
        if orm is not None: o = Z(orm); shade0[sl][wide] = o[..., 0][wide]; rough[sl][wide] = o[..., 1][wide]
        elif sp is not None: rough[sl][wide] = 10 + Z(sp)[..., 0][wide]                                    # sorted out below
    # ---- light and places of the surface at half size
    P, N = q['P'], q['N']; flatF = np.arange(3 * len(F)).reshape(-1, 3); isc = np.flatnonzero((kind == CARD) | (kind == FUR)); solid = (kind != LASH) & (kind != EYE); solid[isc] = sample(alp, xy[isc].mean(1) / [W, H]) > 0.45 if len(isc) else False; sky = q['sky'] = Sky(P, F, solid)
    u3 = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) / np.array([[3], [6], [6], [6.0]]); q['air'] = sky.open(np.einsum('kj,tjc->tkc', u3, P[F]).reshape(-1, 3), np.repeat(unit(N[F].sum(1)), 4, 0)).reshape(-1, 4).max(1); lay = np.argsort(q['air'], kind='stable')
    draw = lambda k, g: (lambda T, U: (np.where(T >= 0, lay[T], -1), U))(*raster(xy.reshape(-1, 2) / k, flatF[lay], W // k, H // k, g))  # where a lining or the back of a scarf uses the same place of the picture, the side one sees gives the shade
    T2, U2 = draw(2, 0.08); hit = T2 >= 0; tt, uu = T2[hit], U2[hit]; w3 = np.stack([1 - uu.sum(1), uu[:, 0], uu[:, 1]], 1)[..., None]; Qp = (P[F[tt]] * w3).sum(1); Qn = unit((N[F[tt]] * w3).sum(1)); k2 = kind[tt]
    T4, U4 = draw(4, 0.12); h4 = T4 >= 0; t4, u4 = T4[h4], U4[h4]; w4 = np.stack([1 - u4.sum(1), u4[:, 0], u4[:, 1]], 1)[..., None]; op = sky.open((P[F[t4]] * w4).sum(1), unit((N[F[t4]] * w4).sum(1))); k4 = kind[t4]; op = np.where(np.isin(k4, SEE), 1, np.where(k4 == EYE, np.maximum(op, 0.35), op))
    O4 = np.zeros((H // 4, W // 4), 'f4'); O4[h4] = op; O4 = np.where(h4, ndi.gaussian_filter(O4, 0.7) / np.maximum(ndi.gaussian_filter(h4.astype('f4'), 0.7), 0.05), 0); O4 = spread(O4, h4); O2 = np.asarray(Image.fromarray(O4.astype('f4')).resize((W // 2, H // 2), Image.BILINEAR))
    # ---- what is skin
    Hd = np.zeros((H, W), 'f4'); Hd[:1024, :1024] = hairy(col[:1024, :1024]); K2 = np.full((H // 2, W // 2), -1); K2[hit] = k2; K = np.repeat(np.repeat(K2, 2, 0), 2, 1); inhead = np.zeros((H, W), bool); mainhead = np.repeat(np.repeat(np.where(hit, q['M'][T2] == head, False), 2, 0), 2, 1); cover = np.where(mainhead & (K == SKIN), Hd, np.where(K == SKIN, 0, 1.0)).astype('f4')
    if info.get('bald'): cover[mainhead & (K == SKIN)] *= 0.0
    ms = mainhead & (K == SKIN); yy1, xx1 = np.mgrid[0:H, 0:W] / 1024.0; cheek = ms & (abs(xx1 - 0.5) < 0.12) & (yy1 > 0.30) & (yy1 < 0.40); lc = np.log(np.maximum(col, 2e-3)); ls = np.median(lc[cheek], 0)
    if (Hd[ms] > 0.85).mean() > 0.05: # the border of the hair lies where the colour changes, which is far finer than the first guess
        lh = np.median(lc[ms & (Hd > 0.85)], 0); d = lh - ls; far = np.linalg.norm(d); t = np.clip(((lc - ls) @ d) / max(far * far, 1e-6), -0.5, 1.5); t = ndi.gaussian_filter(np.where(ms, t, 0), 1.2) / np.maximum(ndi.gaussian_filter(ms.astype('f4'), 1.2), 0.1); k = float(smooth(0.7, 1.3, far)); deep = smooth(26, 60, ndi.distance_transform_edt(Hd > 0.5)); fine = smooth(0.12, 0.55, Hd) * np.maximum(smooth(0.28, 0.62, t), deep); cover = np.where(ms, cover * (1 - k) + fine * k, cover).astype('f4')
    # ---- painted light out, part by part, and into the range of real materials
    tone = {}; half = lambda z: z.reshape(H // 2, 2, W // 2, 2, -1).mean((1, 3)); c2 = half(col); lum0 = luma(c2)
    def treat(sel, w, **o):
        nonlocal col
        i = sel & hit; v = np.zeros(hit.shape, bool); v[i] = True; idx = v[hit]; new = flatten(c2[v], w[v], Qn[idx], O2[v], **o); f = np.ones(c2.shape, 'f4'); f[v] = new / np.maximum(c2[v], 1e-4); m = v; f = np.stack([ndi.gaussian_filter(np.where(m, f[..., k], 0), 1.5) / np.maximum(ndi.gaussian_filter(m.astype('f4'), 1.5), 1e-3) for k in range(3)], 2); big = ndi.binary_dilation(v, np.ones((3, 3)), 3); f = np.where(big[..., None], f, 1); up = np.repeat(np.repeat(f, 2, 0), 2, 1); col = col * up
    hs = half(cover[..., None])[..., 0]; sk = K2 == SKIN; hm = half(mainhead[..., None].astype('f4'))[..., 0] > 0.5; yy, xx = np.mgrid[0:H // 2, 0:W // 2] / 512.0; ax = abs(xx - 0.5); lips = np.exp(-((ax / 0.075) ** 2 + ((yy - 0.412) / 0.024) ** 2) ** 3) * hm; eyes = np.exp(-(((ax - 0.083) / 0.06) ** 2 + ((yy - 0.283) / 0.034) ** 2) ** 3) * hm
    treat(sk & hm, np.clip((1 - hs) * (1 - lips) * (1 - eyes), 0, 1), keep=0.15); treat(sk & ~hm, 1 - hs, keep=0.1)
    for k in range(TOP, GLOVE + 1): treat(K2 == k, np.ones(hit.shape), keep=0.35, tint=0.2)
    c2 = half(col); lin2 = c2
    skin = np.median(c2[sk & hm & (hs < 0.1) & (ax < 0.12) & (yy > 0.30) & (yy < 0.40)], 0); want = complexion(skin); f = want / skin; L = luma(want); f *= np.clip(L, 0.040, 0.42) / L; skm = np.clip(1 - cover, 0, 1)[..., None] * np.isin(K, (SKIN,))[..., None]; hands = sk & ~hm; body = np.median(c2[hands], 0) if hands.sum() > 300 else skin
    near = np.exp(np.clip(np.log(skin / body), -0.45, 0.45) * 0.6); col = np.where(skm > 0, col * (1 + skm * (f * np.where(mainhead[..., None], 1, near) - 1)), col); tone['skin'] = skin * f
    cloth = K >= TOP; y = luma(col); y2 = 0.020 + 0.76 * y; col = np.where(cloth[..., None], col * (y2 / np.maximum(y, 1e-3))[..., None].clip(0, 12), col); mouth = K == MOUTH; col = np.where(mouth[..., None], col * [0.80, 0.80, 0.86], col)
    hr = (mainhead & (K == SKIN) & (cover > 0.55)).astype('f4')
    if hr.sum() > 4000: # painted shine and grey patches in the hair: the light on it is ours
        lg0 = np.log(np.maximum(luma(col), 3e-3)); low = ndi.gaussian_filter(lg0 * hr, 14) / np.maximum(ndi.gaussian_filter(hr, 14), 1e-3); mid = np.median(low[hr > 0]); f = np.exp(np.clip((mid - low) * np.where(low > mid, 0.75, 0.4), -0.9, 0.5) * hr); col = col * f[..., None]
    if (cover[mainhead & (K == SKIN)] > 0.8).any(): tone['hair'] = np.median(col[mainhead & (K == SKIN) & (cover > 0.8)], 0)
    for k in range(TOP, FUR + 1):                                              # the main colour of each part and which places have it: only those take another tint
        m = (K == k) & own
        if not m.any(): continue
        v = col[m]; L = lab(v); mid = np.median(L, 0)
        for _ in range(6): d = np.sqrt((((L - mid) * [0.55, 1, 1]) ** 2).sum(1)); mid = np.median(L[d < max(14, np.percentile(d, 25))], 0)
        on = d < 14; tone[PARTS[k]] = v[on].mean(0); q.setdefault('plain', {})[PARTS[k]] = round(float(on.mean()), 3); cover[m] = 1 - smooth(13, 26, d)
    # ---- roughness
    r = rough; lib = r >= 10; sp = np.where(lib, r - 10, 0); m = lib & mainhead & (K == SKIN) & (cover < 0.3); hi = np.percentile(sp[m], 96) if m.any() else 1; face = np.clip(sp / max(hi, 0.02), 0, 1.4); lo = lib & cloth; h2 = np.percentile(sp[lo], 99.5) if lo.any() else 1
    r = np.where(lib, np.where(K == SKIN, 0.60 - 0.22 * np.sqrt(face), np.where(cloth, 0.86 - 0.45 * smooth(0.35, 1.0, sp / max(h2, 0.12)), 0.5)), r); r = np.where(K == MOUTH, 0.28, r)
    # ---- strands
    lg = np.log(np.maximum(luma(col), 2e-3)).astype('f4'); fx, fy = strands(lg, (((K == SKIN) | (K == SCALP) | (K == CARD) | (K == FUR)) & real & (np.where((K == CARD) | (K == FUR), alp, 1) > 0.4)).astype('f4'))
    q4 = lambda z: z.reshape(H // 4, 4, W // 4, 4).mean((1, 3)); ok4 = q4(real.astype('f4')) > 0.3; mask = np.stack([spread(q4(np.where(real, z, 0)) / np.maximum(q4(real.astype('f4')), 0.05), ok4) for z in (cover, fx.astype('f4') * 0.5 + 0.5, fy.astype('f4') * 0.5 + 0.5, r.astype('f4'))], 2)
    # ---- put together
    O1 = np.asarray(Image.fromarray(O2).resize((W, H), Image.BICUBIC)); O1 = np.sqrt(np.clip(O1, 0, 1) ** 2 + np.where(K >= TOP, 0.17, 0.09) ** 2) # never quite black: coats swing open and cloth hands light on
    a = np.where(np.isin(K, SEE) | ((K < 0) & (alp < 0.999) & own), alp, np.clip(O1, 0, 1) * shade0); col = spread(col, own); a = np.where(own, a, spread(a, own)); nor = np.where(own[..., None], nor, 0)
    q['glance'] = glance(np.clip(col, 0, 1), np.clip(a, 0, 1), cover, K, own); return srgb(np.clip(col, 0, 1)), np.clip(a, 0, 1), nor, np.clip(mask, 0, 1), xy, {k: [round(float(x), 4) for x in v] for k, v in tone.items()}

# ---------------------------------------------------------------- points, levels, files
def points(q, kind, xy, W, H):
    """One point per place, normal, place in the picture and part. → arrays per point, triangles"""
    F = q['F']; n = len(F); old = F.ravel(); uv = xy.reshape(-1, 2) / [W, H]; k = np.repeat(kind, 3); key = np.concatenate([old[:, None], np.rint(uv * 60000).astype('i8'), k[:, None]], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); F2 = back.reshape(-1, 3); o = old[first]
    p = {'position': q['P'][o], 'normal': q['N'][o], 'uv': uv[first], 'bone': q['BI'][o], 'weight': q['BW'][o], 'part': k[first], 'old': o}
    # along u, and on which side the picture's up lies
    P, U = p['position'], p['uv'] * [W, H]; a, b, c = F2.T; d1, d2, u1, u2 = P[b] - P[a], P[c] - P[a], U[b] - U[a], U[c] - U[a]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; s = np.sign(det)[:, None]; t = (d1 * u2[:, 1:] - d2 * u1[:, 1:]) * s; v = -(d2 * u1[:, :1] - d1 * u2[:, :1]) * s; T, V = np.zeros_like(P), np.zeros_like(P)
    for i in (a, b, c): np.add.at(T, i, t); np.add.at(V, i, v)
    N = p['normal']; T = unit(T - N * (T * N).sum(1, keepdims=True)); side = np.where((np.cross(N, T) * V).sum(1) < 0, -1, 1); p['tan'] = np.concatenate([T, side[:, None]], 1); return p, F2

def lining(q, p, a, W, H):
    """0 .. 1: the inside of a coat shares its picture with the outside but lies in the dark. For the parts of the clothing; everywhere else 1"""
    c = (p['part'] >= TOP) & (p['part'] != FUR); r = np.ones(len(c))
    if c.any():
        o = q['sky'].open(p['position'][c] + p['normal'][c] * 0.004, p['normal'][c]); t = sample(a, p['uv'][c]); r[c] = np.where(t - o > 0.15, np.clip(1.3 * (o + 0.05) / (t + 0.05), 0.24, 1), 1)
    return r

def thin(q, p, W, H):
    """Where light comes through: ears, wings of the nose, fingers. The places on the head are the same in every picture of the library."""
    x, y = p['uv'][:, 0] * W / 1024, p['uv'][:, 1] * H / 1024; ax = abs(x - 0.5); head = (x < 1) & (y < 1) & (p['bone'][:, 0] == 4) & (p['part'] == SKIN); ear = np.exp(-((ax - 0.262) / 0.052) ** 4 - ((y - 0.37) / 0.08) ** 4); nose = 0.55 * np.exp(-((ax - 0.036) / 0.026) ** 2 - ((y - 0.345) / 0.025) ** 2)
    return np.where(head, np.maximum(ear, nose), np.where((p['bone'][:, 0] >= 22) & (p['part'] == SKIN), 0.45, 0))

def levels(p, F, goals, tmp, deep, most=9600):
    """Triangle lists of all levels. The finest keeps everything but is put in a good order: head first, then the body, then what one can see through."""
    k = p['part'][F[:, 0]]; see = np.isin(k, SEE); hot = np.eye(16)[p['part']] * 1.0; att = np.concatenate([p['normal'], p['uv'] * [2, 1], hot], 1).astype('f4'); w = [0.4] * 3 + [0.25] * 2 + [1.0] * 16
    p['position'].astype('f4').tofile(f'{tmp}/pos.f32'); att.tofile(f'{tmp}/att.f32'); runs = []; sets = {'head': np.isin(k, (SKIN, SCALP, EYE, MOUTH)) & (p['bone'][F[:, 0], 0] == 4), 'card': (k == CARD) | (k == FUR), 'lash': k == LASH}; sets['body'] = ~(sets['head'] | see); put = lambda n, f: f.astype('u4').tofile(f'{tmp}/{n}.u32')
    for n, m in sets.items(): put(n, F[m]); runs.append({'in': n, 'out': n + '0', 'target': 0}) if m.any() else None
    if sets['body'].sum() > most: runs[-1].update(target=most, error=0.004, lock=1)
    deep = deep & (p['position'][F][..., 2].mean(1) < 1.36); dark = np.zeros(len(p['position']), 'u1'); dark[F[deep]] = 1; dark[F[~deep]] = 0; dark.tofile(f'{tmp}/deep.u8')               # what lies in deep shade under something else comes through it when the triangles get few; one looks into a hood, though
    at = np.unique(np.rint(p['position'] * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel(); on = [np.isin(at, at[np.unique(F[sets[n]])]) for n in ('head', 'body')]; (on[0] & on[1]).astype('u1').tofile(f'{tmp}/lock.u8')  # the ring where head and body meet stays
    cards = int(((k == CARD) | (k == FUR)).sum())                                           # head and body thin out apart from each other: a face needs its triangles
    for i, (gh, gb, gc, e) in enumerate(goals): runs += [{'in': 'head', 'out': f'head{i + 1}', 'target': gh, 'error': e, 'flags': [], 'lock': 1}, {'in': 'body0', 'out': f'body{i + 1}', 'target': gb, 'error': e * 1.5, 'flags': ['Prune'], 'lock': 1, 'drop': 1}] + ([{'in': 'card', 'out': f'card{i + 1}', 'target': int(min(cards, gc)), 'error': 0.2}] if cards else [])
    json.dump({'stride': att.shape[1], 'weights': w, 'runs': [r for r in runs if r]}, open(f'{tmp}/job.json', 'w')); r = subprocess.run(['node', os.path.join(HERE, 'levels.mjs'), tmp], capture_output=True, text=True); print(r.stdout.strip().replace('\n', '; '), r.stderr[-800:]); get = lambda n: np.fromfile(f'{tmp}/{n}.u32', 'u4').reshape(-1, 3).astype(int) if os.path.exists(f'{tmp}/{n}.u32') else np.zeros((0, 3), int); both = lambda f: np.concatenate([f, f[:, ::-1]])
    full = [('head', get('head0')), ('body', get('body0')), ('card', both(get('card0'))), ('lash', both(get('lash0')))]; return [full] + [[('head', get(f'head{i + 1}')), ('body', get(f'body{i + 1}')), ('card', both(get(f'card{i + 1}')))] for i in range(len(goals))]

def nets(S, cell, lo):
    """A closed skin around what is more than half full. S: values at the corners of a grid. → points, triangles (seen from outside)"""
    s = S > 0.5; n = [k - 1 for k in S.shape]; C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda c: s[c[0]:n[0] + c[0], c[1]:n[1] + c[1], c[2]:n[2] + c[2]]; some = np.zeros(n, bool); full = np.ones(n, bool)
    for c in C: some |= at(c); full &= at(c)
    I = np.argwhere(some & ~full); no = np.full(n, -1); no[tuple(I.T)] = np.arange(len(I)); V = np.stack([S[I[:, 0] + c[0], I[:, 1] + c[1], I[:, 2] + c[2]] for c in C], 1); acc = np.zeros((len(I), 3)); cnt = np.zeros(len(I)); G = np.array(C, float)
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(G[a] - G[b]).sum() != 1: continue
            m = (V[:, a] > 0.5) != (V[:, b] > 0.5); t = (0.5 - V[m, a]) / (V[m, b] - V[m, a]); acc[m] += G[a] + t[:, None] * (G[b] - G[a]); cnt[m] += 1
    F = []
    for x in range(3):
        y, z = (x + 1) % 3, (x + 2) % 3; sl = [slice(None)] * 3; sl[x] = slice(0, -1); up = [slice(None)] * 3; up[x] = slice(1, None); low = s[tuple(sl)]; E = np.argwhere(low != s[tuple(up)]); E = E[(E[:, y] > 0) & (E[:, z] > 0) & (E[:, y] < n[y]) & (E[:, z] < n[z])]
        def cube(dy, dz): q = E.copy(); q[:, y] -= dy; q[:, z] -= dz; return no[tuple(q.T)]
        Q = np.stack([cube(1, 1), cube(0, 1), cube(0, 0), cube(1, 0)], 1); inside = low[tuple(E.T)]; Q = np.where(inside[:, None], Q, Q[:, ::-1]); F += [Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]
    return lo + (I + acc / np.maximum(cnt, 1)[:, None]) * cell, np.concatenate(F)

FOLD = np.array([2 if b in (19,) else 5 if b == 20 else 8 if b == 21 else 7 if 22 <= b <= 36 else 10 if b >= 37 else b for b in range(52)])
def far(q, c, kind, xy, W, H, alp, tmp, goal=330, cell=0.009):
    """The body for a distance: one closed skin of a few hundred triangles around everything one sees, cards of hair and layers of cloth included. Every triangle takes its colours from one piece of the picture."""
    P, F, N = q['P'], q['F'], q['N']; see = ~np.isin(kind, (LASH, MOUTH, EYE)); A = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 2; rng = np.random.default_rng(3); m = np.where(see, np.maximum(1, np.ceil(A / 0.0045 ** 2)), 0).astype(int); t = np.repeat(np.arange(len(F)), m); u = rng.random((len(t), 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; w = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1)[..., None]
    place = (xy[t] * w).sum(1); thick = np.where(np.isin(kind[t], (CARD, FUR)), sample(alp, place / [W, H]) > 0.45, True); t, w, place = t[thick], w[thick], place[thick]; X = (P[F[t]] * w).sum(1); Xn = unit((N[F[t]] * w).sum(1))
    lo = X.min(0) - 6 * cell; n = np.ceil((X.max(0) - lo) / cell).astype(int) + 6; G = np.zeros(n, bool); G[tuple(np.floor((X - lo) / cell).astype(int).T)] = True; G = ndi.binary_closing(G, ndi.generate_binary_structure(3, 1), 2)
    for ax in (2, 0, 1): # legs, sleeves and coats are open pipes: filled slice by slice
        for i in range(n[ax]): sl = [slice(None)] * 3; sl[ax] = i; G[tuple(sl)] = ndi.binary_fill_holes(G[tuple(sl)])
    lab_, k = ndi.label(G); G = lab_ == (np.bincount(lab_.ravel())[1:].argmax() + 1); S = ndi.gaussian_filter(G.astype('f4'), 0.8); V, T = nets(S, cell, lo + cell / 2); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); Vn = np.zeros_like(V); [np.add.at(Vn, T[:, i], fn) for i in range(3)]; Vn = unit(Vn)
    V.astype('f4').tofile(f'{tmp}/pos.f32'); Vn.astype('f4').tofile(f'{tmp}/att.f32'); np.zeros(len(V), 'u1').tofile(f'{tmp}/lock.u8'); T.astype('u4').tofile(f'{tmp}/net.u32'); json.dump({'stride': 3, 'weights': [0.02] * 3, 'runs': [{'in': 'net', 'out': 'few', 'target': goal, 'error': 0.5, 'flags': []}]}, open(f'{tmp}/job.json', 'w')); r = subprocess.run(['node', os.path.join(HERE, 'levels.mjs'), tmp], capture_output=True, text=True); few = np.fromfile(f'{tmp}/few.u32', 'u4').reshape(-1, 3).astype(int); print(r.stdout.strip(), r.stderr[-400:])
    used, back = np.unique(few.ravel(), return_inverse=True); few = back.reshape(-1, 3); V, Vn = V[used], Vn[used]; tree = cKDTree(X); piece = c[t]
    d, i = tree.query(V, 24); s = d + 0.02 * (1 - (Xn[i] * Vn[:, None]).sum(2)); b = i[np.arange(len(V)), s.argmin(1)]; W4 = np.zeros((len(V), 52)); VI, VW = q['BI'][F[t[b]]], q['BW'][F[t[b]]]  # bones: the two that matter most, no fingers
    for j in range(3): np.add.at(W4, (np.repeat(np.arange(len(V)), 4), FOLD[VI[:, j]].ravel()), (VW[:, j] * w[b, j]).ravel())
    o = np.argsort(-W4, 1)[:, :2]; v = np.take_along_axis(W4, o, 1); share = v[:, 0] / np.maximum(v.sum(1), 1e-9)
    mid = V[few].mean(1); mn = unit(np.cross(V[few[:, 1]] - V[few[:, 0]], V[few[:, 2]] - V[few[:, 0]])); d, i = tree.query(mid, 48); s = d + 0.03 * (1 - (Xn[i] * mn[:, None]).sum(2)); b = i[np.arange(len(mid)), s.argmin(1)]; part = kind[t[b]]; uv = np.zeros((len(few), 3, 2))
    for x in np.unique(piece[b]):
        j = np.flatnonzero(piece == x); near = cKDTree(X[j]); f = np.flatnonzero(piece[b] == x); d, i = near.query(V[few[f]], min(6, len(j))); z = place[j][i]; g = 1 / (d + 0.002) ** 2; uv[f] = (z * g[..., None]).sum(2) / g.sum(2)[..., None] if z.ndim == 4 else z
    key = np.concatenate([few.reshape(-1, 1), np.rint(uv.reshape(-1, 2) * 2).astype(int), np.repeat(part, 3)[:, None]], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); at = few.ravel()[first]
    return {'position': V[at].astype('f4'), 'normal': Vn[at].astype('f4'), 'uv': (uv.reshape(-1, 2)[first] / [W, H]).astype('f4'), 'bones': o[at].astype('u1'), 'share': share[at].astype('f4'), 'part': np.repeat(part, 3)[first].astype('u1'), 'index': back.reshape(-1, 3).astype('u2')}

def glance(col, a, cover, K, own):
    """The picture for a distance, an eighth of the size: colours with the shade in them, alpha = how much of a tint a place takes"""
    see = own & ~np.isin(K, (LASH,)); w = see * np.where((K == CARD) | (K == FUR), np.maximum(a, 0.03), 1.0); shade = np.where(np.isin(K, SEE), 0.8, 0.30 + 0.70 * a); k = np.where(K >= TOP, cover, 0); h, v = col.shape[0] // 8, col.shape[1] // 8; f = lambda z: z.reshape(h, 8, v, 8, -1).mean((1, 3)); s = f(w[..., None]); X = np.concatenate([col * shade[..., None], k[..., None]], 2); X = f(X * w[..., None]) / np.maximum(s, 1e-4); return spread(X, s[..., 0] > 0.05)

def ktx(path, img, srgb_=True, q=200):
    """One picture as .ktx2, ETC1S with all its smaller sizes. img: (h, w, 4) 0..1"""
    exe = os.environ.get('KTX', 'ktx'); h, w = img.shape[:2]
    with tempfile.TemporaryDirectory() as d:
        Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype('u1'), 'RGBA').save(f'{d}/a.png', compress_level=1); r = subprocess.run([exe, 'create', '--format', 'R8G8B8A8_SRGB' if srgb_ else 'R8G8B8A8_UNORM', '--assign-tf', 'srgb' if srgb_ else 'linear', '--encode', 'basis-lz', '--clevel', '2', '--qlevel', str(q), '--generate-mipmap', '--threads', '2', f'{d}/a.png', path], capture_output=True, text=True)
        if r.returncode: raise SystemExit(r.stderr + r.stdout)
    return os.path.getsize(path)

def bake(raw, lib, look, out, hero=False, keep=None, over=()):
    """One person, all files. → what stands in the head of the .mdl"""
    q, T, info, base = load(raw, lib, look); q = shape_up(q); c = charts(q); kind = kinds(q, T, c, over); q['kind'] = kind; tuck(q, kind); soft_hair(q, kind); q['size'] = [Image.open(T[m]['color']).size[0] if m in T else 2048 for m in q['mats']]; W, H = (2048, 2048) if hero else (2048, 1024); g = groups(q, c); place, dens, head = pack(q, c, g, kind, W, H, {SKIN: 1.7, SHOE: 1.2, CARD: 1.2, LASH: 3.0, HAT: 1.4, SCARF: 1.3})
    col, a, nor, mask, xy, tone = pictures(q, T, c, g, kind, W, H, place, head, info); p, F = points(q, kind, xy, W, H); tmp = tempfile.mkdtemp(); L = levels(p, F, [(1700, 2800, 400, 0.02), (560, 1100, 130, 0.06)], tmp, (q['air'] < 0.13) & np.isin(kind, (TOP, BOTTOM, COAT, SKIN, SCARF, BAG))); dist = far(q, c, kind, xy, W, H, a, tmp)
    allF = np.concatenate([f for _, f in L[0]]); u, first = np.unique(allF.ravel(), return_index=True); order = u[np.argsort(first)]; new = np.full(len(p['position']), -1); new[order] = np.arange(len(order)); heads = len(np.unique(L[0][0][1])); parts = lambda l: [(n, sum(len(f) for _, f in l[:i]), len(f)) for i, (n, f) in enumerate(l)]; pick = lambda k: np.asarray(p[k])[order]
    th = np.where(p['part'] >= TOP, lining(q, p, a, W, H), thin(q, p, W, H))[order]; near_eye = np.zeros(len(q['P']), bool); near_eye[np.unique(q['F'][kind == EYE])] = True; lids, _, iris = opening(q, kind); D = q['D'][:, p['old'][order[:heads]]]; D[:, near_eye[p['old'][order[:heads]]]] = 0; big = float(np.abs(D).max()); near = np.stack([pick('part'), np.rint(th * 255)], 1); lods = [{'index': new[allF], 'parts': parts(L[0]), 'at': {'position': (pick('position'), 'q16'), 'normal': (pick('normal'), 'i8n'), 'uv': (pick('uv'), 'q16'), 'aTan': (pick('tan'), 'i8n'), 'aBone': (pick('bone'), 'u8'), 'aWeight': (weigh(pick('weight')), 'u8'), 'aPart': (near, 'u8')}}]
    for l in L[1:]: lods.append({'index': new[np.concatenate([f for _, f in l])], 'parts': parts(l), 'at': {'position': (np.zeros((1, 1)), 'u8')}})
    lods.append({'index': np.zeros((1, 3), int), 'parts': [('shapes', 0, 1)], 'at': {'position': (np.zeros((heads, 1)), 'u8'), 'D': ((D / big).transpose(1, 0, 2).reshape(heads, -1), 'i8n')}})
    lods.append({'index': np.zeros((1, 3), int), 'parts': [('mask', 0, 1)], 'at': {'position': (np.zeros((mask.shape[0] * mask.shape[1], 1)), 'u8'), 'mask': (np.rint(mask.reshape(-1, 4) * [255, 63, 63, 63]), 'u8')}})
    cloth = {}  # what each part is made of, as the wardrobe says it for its materials
    for m, k in sorted(info.get('cloth', {}).items(), key=lambda e: -int((q['M'] == q['mats'].index(e[0])).sum()) if e[0] in q['mats'] else 0):
        if m in q['mats']: cloth.setdefault(PARTS[int(np.bincount(kind[q['M'] == q['mats'].index(m)], minlength=16).argmax())], k)
    eyes = [[round(float(v), 5) for v in e] for e in q['eyes']]; P = q['P']; ball = np.linalg.norm(P[F_eye(q, kind)] - q['eyes'][0], axis=1); meta = {'build': q['build'], 'eyes': eyes, 'ball': round(float(np.median(ball)), 5), 'lids': lids, 'iris': iris, 'move': round(big, 6), 'heads': heads, 'mask': [mask.shape[1], mask.shape[0]], 'size': [W, H], 'ppm': round(float(dens), 1), 'tone': tone, 'plain': q.get('plain', {}), 'cloth': cloth, 'base': base, 'top': round(float(P[:, 2].max()), 4), **{k: info[k] for k in ('tags', 'tint', 'season') if k in info}}
    os.makedirs(out, exist_ok=True); s = [model.write(f'{out}/{look}.mdl', lods, meta)]; C = np.concatenate([col, a[..., None]], 2); Nn = np.concatenate([np.repeat(nor[..., :1], 3, 2), nor[..., 1:]], 2) * 0.5 + 0.5; half = lambda z: z.reshape(z.shape[0] // 2, 2, z.shape[1] // 2, 2, 4).mean((1, 3)); Nh = half(Nn)
    small = half(np.concatenate([lin(col), a[..., None]], 2)); small[..., :3] = srgb(small[..., :3]); s += [ktx(f'{out}/{look}_c.ktx2', C, True, 158), ktx(f'{out}/{look}_n.ktx2', Nh, False, 160), ktx(f'{out}/{look}_c.s.ktx2', small, True, 140), ktx(f'{out}/{look}_n.s.ktx2', half(Nh), False, 130)]
    os.makedirs(f'{out}/far', exist_ok=True); np.savez_compressed(f'{out}/far/{look}.npz', pic=q['glance'].astype('f4'), **dist)
    if keep: np.savez(keep, col=(C * 255).astype('u1'), nor=nor.astype('f2'), mask=mask)
    print(look, f'{dens:.0f} pixels a metre;', f"{len(order)} points, triangles {[len(l['index']) for l in lods[:3]]}; bytes model {s[0]}, pictures {s[1:]}, together {sum(s) / 1e6:.2f} MB"); subprocess.run(['rm', '-rf', tmp]); return meta

def F_eye(q, kind):
    v = np.unique(q['F'][kind == EYE]); return v[q['P'][v, 1] > 0]

def weigh(w):
    """Four weights as whole numbers that add up to 255"""
    r = np.floor(w * 255 + 0.5); r[np.arange(len(r)), w.argmax(1)] += 255 - r.sum(1); return r

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; bake(*a[:4], hero='--hero' in sys.argv, keep=f'{a[3]}/{a[2]}.npz' if '--keep' in sys.argv else None)
