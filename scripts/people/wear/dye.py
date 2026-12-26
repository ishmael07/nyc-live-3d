"""Other colours for what somebody of the library has on already: hair, trousers, tights, shoes. The changed pictures belong to this look alone (Person.own) and are handed over with it."""
import numpy as np, scipy.ndimage as nd
from PIL import Image, ImageDraw
from kit import *
from cloths import hexa
LEGS = [f'{a} {b}' for a in 'LR' for b in ('Thigh', 'Calf')]; FEET = [f'{a} {b}' for a in 'LR' for b in ('Foot', 'Toe0')]
def lin_(a): a = np.asarray(a, np.float32) / 255; return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def out(a): a = np.clip(a, 0, 1); return (np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)
def lum(a): return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mats_of(p, part): return [m for m in range(len(p.mats)) if p.part(m) == part and (p.M == m).any()]
def isles(p, m, top=.30):
    """Triangles of a material that belong to shoes: pieces of the net that end below this height."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f = p.F[p.M == m]; n = len(p.P); e = np.concatenate([f[:, :2], f[:, 1:]]); c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1]; hi = np.full(c.max() + 1, -9.0); np.maximum.at(hi, c[f.ravel()], p.P[f.ravel(), 2]); return hi[c[f[:, 0]]] < top
def reach(p, m):
    """How high the piece of the net goes to which each triangle of a material belongs: a shirt ends at the shoulders, trousers at the waist, whatever bones carry the hem."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f = p.F[p.M == m]; n = len(p.P); e = np.concatenate([f[:, :2], f[:, 1:]]); c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1]; hi = np.full(c.max() + 1, -9.0); np.maximum.at(hi, c[f.ravel()], p.P[f.ravel(), 2]); return hi[c[f[:, 0]]]
def arms(p, m, a, bare=False):
    """The skin of the arms, told by the colour of the hands: below the elbow, and above it as well for whoever wears no real sleeves (bare)."""
    w = region(p, m, [f'{q} Hand' for q in 'LR'], (-1, 3), a.shape[1], grow=0) > .9; c = np.median(a[w], 0); v = np.maximum(a.sum(-1, keepdims=True), 1e-4); d = np.linalg.norm(a / v - c / c.sum(), axis=-1); return smooth(.17, .12, d) * smooth(.06, .16, lum(a) / lum(c)) * region(p, m, [f'{q} {b}' for q in 'LR' for b in ('Forearm', 'Hand', *(['UpperArm'] if bare else []))], (-1, 3), a.shape[1])
def paint(p, F, h, w, grow=3):
    """The pixels of these triangles, a little wider."""
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
    for t in p.UV[F] * [1, -1] * [w, h] + [0, h]: d.polygon([tuple(q) for q in t], fill=255)
    return nd.gaussian_filter(nd.maximum_filter(np.asarray(im, np.float32) / 255, grow * 2 + 1), 1.0)
def tresses(p, m, where=False):
    """Triangles of the head that are nothing but hair: pieces of the net behind the face (eyes and mouth are pieces of their own too, in front), and what is below the ears and wider than a neck."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f = p.F[p.M == m]; n = len(p.P); e = np.concatenate([f[:, :2], f[:, 1:]]); c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1][f[:, 0]]; y = p.P[f][:, :, 1].mean(1); ids, i, size = np.unique(c, return_inverse=True, return_counts=True); mean = np.bincount(i, y) / size; eye = p.J[p.at['LEye']][1]; at = p.P[f].mean(1); nk = p.J[p.at['Neck']]; k = (size[i] < size.max()) & (mean[i] > eye + .075) | (at[:, 1] > eye + .075) & (at[:, 2] < p.J[p.at['LEye']][2] - .03) & (at[:, 2] > nk[2] - .02) & (np.hypot(at[:, 0], at[:, 1] - nk[1]) > .088); mask = p.M == m; mask[mask] = k; return mask if where else f[k]
def region(p, m, names, z=(-1, 3), size=2048, grow=3, shoes=None, net=None):
    """Which pixels of the picture belong to triangles of these bones between two heights. shoes: only them (True) or all but them (False)."""
    lead = p.BI[np.arange(len(p.P)), p.BW.argmax(1)]; F = p.F[p.M == m]; k = np.isin(lead, [p.at[n] for n in names])[F].sum(1) >= 2; k &= True if shoes is None else isles(p, m) == shoes; k &= True if net is None else (reach(p, m) > 1.2) == (net > 0); f = F[k]; h = p.P[f][:, :, 2].mean(1); f = f[(h > z[0]) & (h < z[1])]; a = p.picture(m, 'color', size); im = Image.new('L', (a.shape[1], a.shape[0])); d = ImageDraw.Draw(im)
    for t in p.UV[f] * [1, -1] * [a.shape[1], a.shape[0]] + [0, a.shape[0]]: d.polygon([tuple(q) for q in t], fill=255)
    k = np.asarray(im, np.float32) / 255; return nd.gaussian_filter(nd.maximum_filter(k, grow * 2 + 1), 1.0)
def skin_like(p, a, tol=(.16, .30)):
    """How much each pixel looks like the skin of the person (asked of the cheeks)."""
    m = mats_of(p, 'head')[0]; h = lin_(p.library(m, 'color', 1024)[..., :3]); s = h.shape[0]; c = np.median(h[int(.31 * s):int(.40 * s), int(.41 * s):int(.59 * s)].reshape(-1, 3), 0); v = np.maximum(a.sum(-1, keepdims=True), 1e-4); d = np.linalg.norm(a / v - c / c.sum(), axis=-1); return smooth(tol[1] * .25, tol[0] * .25, d) * smooth(.12, .30, lum(a) / lum(c))
def recolor(a, k, color, keep=.0, contrast=1.0, mid=None, low=.12):
    """a: linear picture, k: where. The new colour carries the light and shade of the old one."""
    l = lum(a); w = k > .5; mid = mid or (float(np.median(l[w])) if w.any() else .1); c = lin_(hexa(color) * 255); r = np.clip(l / max(mid, 1e-4), low, 3.2) ** contrast; r = np.where(r > 1.6, 1.6 + (r - 1.6) * .4, r); n = c * r[..., None]; n = n * (1 - keep) + a * keep; return a + (n - a) * k[..., None]
def trousers(p, color, contrast=.9, keep=.0, shoes=False, z=1.0, net=None):
    """Trousers (not bare legs) in another colour."""
    for m in mats_of(p, 'body'):
        c = p.own(m); a = lin_(c[..., :3]); k = region(p, m, LEGS + ['Pelvis'] + FEET, (-1, z), c.shape[1], shoes=None if shoes else False, net=None if net is None else 0); k *= 1 - skin_like(p, a); c[..., :3] = out(recolor(a, k, color, keep, contrast))
    return p
def tights(p, color='#141416', sheer=.10, feet=False):
    """Thick tights on bare legs (feet: socks in open shoes as well)."""
    for m in mats_of(p, 'body'):
        c = p.own(m); a = lin_(c[..., :3]); k = nd.gaussian_filter(region(p, m, LEGS + FEET * feet, (-1 if feet else .0, 1.0), c.shape[1]) * (smooth(.3, .7, skin_like(p, a, (.22, .42))) if not feet else smooth(.15, .4, skin_like(p, a, (.34, .75)) + (lum(a) > .06) * (a[..., 0] > a[..., 2] * 1.35) * 1.0)), 1.5); r = np.random.default_rng(3).normal(0, .05, a.shape[:2])[..., None]; n = lin_(hexa(color) * 255) * (1 + r) * (.55 + .45 * np.clip(lum(a) / max(1e-4, float(np.median(lum(a)[k > .5])) if (k > .5).any() else .2), .4, 1.6))[..., None] + a * sheer * .25; c[..., :3] = out(a + (n - a) * np.clip(k * 1.05, 0, 1)[..., None])
    return p
def shoes(p, color, contrast=.8, sole=None, z=(-1, .5)):
    """Shoes in another colour; the lowest 2.5 cm may have one of their own."""
    for m in mats_of(p, 'body'):
        c = p.own(m); a = lin_(c[..., :3]); k = region(p, m, FEET + LEGS, z, c.shape[1], shoes=True) * (1 - skin_like(p, a)); a = recolor(a, k, color, 0, contrast)
        if sole: a = recolor(a, region(p, m, FEET, (-1, .024), c.shape[1], 1), sole, 0, .5)
        c[..., :3] = out(a)
    return p
def top(p, color, z=(.8, 1.7), contrast=.9, keep=0, names=None, net=None, bare=False):
    """What is worn on the trunk and arms. net: the whole piece that hangs from the shoulders, its hem as well; bare: no real sleeves. The skin of a borrowed body is told by the face it came from."""
    names = names or ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck'] + [f'{a} {b}' for a in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Thigh')]
    for m in mats_of(p, 'body'): c = p.own(m); a = lin_(c[..., :3]); q = p.other[m][0] if m in getattr(p, 'other', {}) else p; k = region(p, m, names, (.4, 1.7) if net else z, c.shape[1], net=net) * (1 - skin_like(q, a)) * (1 - arms(p, m, a, bare)); p.__dict__.setdefault('dyed', {})[m] = k; c[..., :3] = out(recolor(a, k, color, keep, contrast))
    return p
def hair(p, color, keep=.0, contrast=.75, brows=.6, light=1.0, solid=1.0):
    """Hair in another colour: the cards, and on the head all that is hair (found by its colour, away from the face; what is much darker than the skin over the brows is the shade between the roots)."""
    to = float(lum(lin_(hexa(color) * 255))); calm = lambda ref: contrast * float(np.clip(1 - .16 * np.log2(max(1e-3, to / max(ref, 1e-4))), .4, 1))      # the dark between the strands of brown hair is grey in white hair
    for m in mats_of(p, 'opacity'):
        c = p.own(m); a = lin_(c[..., :3]); k = (c[..., 3] > 40) if c.shape[2] > 3 else lum(a) > .002; ref = np.median(a[k], 0); c[..., :3] = out(recolor(a, np.ones(k.shape, np.float32), color, keep, calm(float(lum(ref))), float(lum(ref)) / light, .40))
        if solid != 1 and c.shape[2] > 3: c[..., 3] = np.clip(c[..., 3] * solid, 0, 255)      # white cards over a dark head show every hole
    for m in mats_of(p, 'head'):
        c = p.own(m); a = lin_(c[..., :3]); s = c.shape[0]; y, x = np.mgrid[0:s, 0:c.shape[1]] / s; b = nd.gaussian_filter(a, (s / 700, s / 700, 0)); u = np.abs(x - .5); above = np.interp(u, [0, .10, .145, .185, .235, .262, .285, .5], [.085, .095, .135, .20, .265, .29, .40, .42]); prior = smooth(.012, -.030, y - above); chroma = lambda v: v / np.maximum(v.sum(-1, keepdims=True), 1e-4); f = np.median(a[int(.31 * s):int(.40 * s), int(.41 * s):int(.59 * s)].reshape(-1, 3), 0); q = np.median(a[(prior > .9) & (lum(a) > .002)], 0); ds = np.linalg.norm((chroma(b) - chroma(f)) * 2.2, axis=-1) + .55 * np.abs(np.log(np.maximum(lum(b), 1e-3) / lum(f))) * .5; dh = np.linalg.norm((chroma(b) - chroma(q)) * 2.2, axis=-1) + .55 * np.abs(np.log(np.maximum(lum(b), 1e-3) / lum(q))) * .5
        k = smooth(-.10, .22, (ds - dh) / (ds + dh + 1e-4)); face = np.hypot(u / .165, (y - .36) / np.where(y < .36, .165, .15)); k *= smooth(.80, 1.05, face) * smooth(.60, .54, y) * (u < .5); k = np.maximum(k, prior); [np.maximum(k, smooth(lo, hi, nd.gaussian_filter(k, s / r)) * smooth(.95, 1.15, face), out=k) for r, lo, hi in ((70, .42, .62), (32, .53, .68))]; k = np.maximum(k, smooth(.60, .64, y) * smooth(-.10, .22, (ds - dh) / (ds + dh + 1e-4))); k = np.maximum(k, smooth(.205, .175, y) * smooth(.62, .40, lum(b) / lum(f))); k[(y > .585) & ((x < .205) | (x < .345) & (y > .855))] = 0; a = recolor(a, k, color, keep, calm(float(lum(q))), float(lum(q)) / light, .3)
        k2 = paint(p, tresses(p, m), *a.shape[:2]); a = recolor(a, k2 * (1 - np.clip(k, 0, 1)), color, keep, calm(float(lum(q))), float(lum(q)) / light, .3)
        if brows: e = np.maximum(np.exp(-(((x - .435) / .042) ** 2 + ((y - .243) / .016) ** 2) ** 2), np.exp(-(((x - .565) / .042) ** 2 + ((y - .243) / .016) ** 2) ** 2)); d = smooth(.98, .72, lum(b) / np.maximum(1e-4, nd.gaussian_filter(lum(a), s / 40))); a = recolor(a, e * d * brows, color, .2, .4)
        c[..., :3] = out(a)
    return p
def tail(p, near=.72, down=.05, y0=.13):
    """A pony tail that comes out under a hat: nearer to the head and lower than one tied for a bare head."""
    lead = p.BI[np.arange(len(p.P)), p.BW.argmax(1)]; y, z = p.P[:, 1], p.P[:, 2]; w = smooth(y0, y0 + .035, y) * (lead == p.at['Head']) * (z > 1.3); p.P = p.P.copy(); p.P[:, 1] = y - (y - y0) * (1 - near) * w; p.P[:, 2] = z - down * w; return p
def skin_(p, color, even=.15):
    """Another tone of skin: the light and dark of the old one, scaled (for people with dark hair). color: of the cheeks."""
    h = mats_of(p, 'head')[0]; a = lin_(p.own(h)[..., :3]); s = a.shape[0]; f = np.median(a[int(.31 * s):int(.40 * s), int(.41 * s):int(.59 * s)].reshape(-1, 3), 0); g = lin_(hexa(color) * 255) / f
    for m in mats_of(p, 'body') + [h]:
        c = p.own(m); a = lin_(c[..., :3]); y, x = np.mgrid[0:c.shape[0], 0:c.shape[1]] / c.shape[0]
        k = nd.gaussian_filter(smooth(.10, .5, skin_like(p, a, (.24, .50))), 2) if m != h else 1 - ((y > .585) & ((x < .205) | (x < .345) & (y > .855))).astype(np.float32)
        l = lum(a) / lum(f); n = a * g; n = n * np.clip(l, .2, 3)[..., None] ** (even * .5); c[..., :3] = out(a + (n - a) * k[..., None])
    return p
def match(p, even=.15, arms=.92):
    """The bare arms and legs of a borrowed body (Person.body) in the tone of this face; arms: how much darker than the cheeks."""
    h = lin_(p.picture(mats_of(p, 'head')[0], 'color', 1024)[..., :3]); s = h.shape[0]; to = np.median(h[int(.31 * s):int(.40 * s), int(.41 * s):int(.59 * s)].reshape(-1, 3), 0)
    for m, (o, _) in p.other.items(): c = p.own(m); a = lin_(c[..., :3]); k = skin_like(o, a, (.24, .50)) * (1 - getattr(p, 'dyed', {}).get(m, 0)); w = region(p, m, [f'{a_} {b}' for a_ in 'LR' for b in ('Forearm', 'UpperArm', 'Hand')], (-1, 3), c.shape[1]) * k > .6; f = np.median(a[w if w.sum() > 500 else k > .6], 0); k = nd.gaussian_filter(smooth(.10, .5, k), 2); n = a * (to * arms / np.maximum(f, 1e-4)); n = n * np.clip(lum(a) / lum(f), .2, 3)[..., None] ** (even * .5); c[..., :3] = out(a + (n - a) * k[..., None])
    return p
def wipe(p, name, box, level, paint, seed=0, flat=False):
    """Letters away: what is brighter than level inside the box (x0, y0, x1, y1) of the picture of this material gets the colour paint."""
    m = next(i for i, n in enumerate(p.mats) if n.endswith(name)); c = p.own(m); h, w = c.shape[:2]; s = (slice(int(box[1] * h), int(box[3] * h)), slice(int(box[0] * w), int(box[2] * w))); a = lin_(c[s][..., :3]); sat = a.max(-1) - a.min(-1); k = nd.gaussian_filter(nd.binary_dilation((lum(a) > level) | (sat > level * 1.2), iterations=5).astype(np.float32), 2.0)[..., None]; r = nd.gaussian_filter(np.random.default_rng(seed).normal(0, 1, a.shape[:2]), 2)[..., None]; q = lin_(hexa(paint) * 255) * (1 + r * .35); z = np.array(c[s]); z[..., :3] = out(a * (1 - k) + q * k); c[s] = z
    if flat: n = p.own(m, 'normal'); t = n.shape[0]; s = (slice(int(box[1] * t), int(box[3] * t)), slice(int(box[0] * t), int(box[2] * t))); z = np.array(n[s]); b = nd.gaussian_filter(z[..., :3].astype(np.float32), (t / 60, t / 60, 0)); z[..., :3] = b.clip(0, 255).astype(np.uint8); n[s] = z      # they are stamped into it as well
    return p
def swap(p, rules, z=(.7, 1.75)):
    """Several colours for one piece of clothing: rules = [(which(a, light, saturation) -> 0 .. 1, colour, contrast)], a: the linear picture; the trunk and arms only."""
    names = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{a} {b}' for a in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh')]
    for m in mats_of(p, 'body'):
        c = p.own(m); a = lin_(c[..., :3]); w = region(p, m, names, z, c.shape[1]) * (1 - skin_like(p, a)); l = lum(a); sat = (a.max(-1) - a.min(-1)) / np.maximum(a.max(-1), 1e-4); n = a
        for which, color, contrast in rules: n = recolor(n, w * nd.gaussian_filter(np.asarray(which(a, l, sat), np.float32), 1.2), color, 0, contrast)
        c[..., :3] = out(n)
    return p
