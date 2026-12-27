"""One car out of a CARLA body and a sheet: what the files in makes/ are written with. See makes/crv.py for a whole one, and makes/__init__.py for how it comes to bake.py.

    c = Car('etron', hubs=…, r=…, plan=[…])       the body it is bent from, axles, radius of the tyres, outline from above
    c.bend(middle=[…], belt=[…], head=[…], hoodline=[…])   where the lines of bases.py run on this car
    c.s.nose(y, [(x, z), …]) · c.s.side(x, [(y, z), …]) · c.s.tail(y, [(x, z), …]) · c.s.level(z, [(x, y), …])   sections of all that lies below the windows
    c.seam([(name, x, y, z), …])                 where the bent body ends and the sheet begins, from the nose to the tail
    … features, the first one drawn wins where two overlap: gap, lamp, grille, opening, clad, strip, reflector, handle …
    q, lit = c.finish()"""
from wheels import *; from bend import *; from bases import base; import shapely.affinity
FN = dict(low=0, tail=1, brake=2, left=3, right=4, reverse=5, fog=6)
class Car:
    def __init__(c, name, hubs, r, plan, z=(.2, 1.62), stiff=.004, step=.016):
        """hubs: ((x, y, z) of the left front hub, of the left rear hub)"""
        c.b = base(name); f, b = (np.array(h, float) for h in hubs); m = np.array([1, -1, 1]); c.hubs = dict(Wheel_Front_Left=f, Wheel_Front_Right=f * m, Wheel_Rear_Left=b, Wheel_Rear_Right=b * m); c.f, c.r_, c.R = f, b, r; c.s = Sheet(plan, z, step, stiff); c.B = Bend(); c.top = None; c.extra = []; c.taken = None; c.hang = {}; c.paints = []; c.patches = []
    def bend(c, drop=(), **lines):
        """Bends the old body so that its lines run where they do on this car."""
        for k, line in lines.items(): S, D = pairs(c.b.lines[k], line); c.B.pull(S, D, 'xz' if k == 'middle' else 'xyz'); c.miss = getattr(c, 'miss', []) + [(k, len(S))]
        import hashlib, pickle; q = Soup(**{k: v.copy() for k, v in c.b.q.k.items()}); q = q.cut(~np.isin(q.M, list(drop))); c.lines = lines; key = hashlib.sha1(pickle.dumps([[a.tolist() for a in L] for L in (c.B.S, c.B.D)]) + q.P.tobytes()).hexdigest()[:12]; f = f'{TMP}/bend.{key}.npz'  # bending takes half a minute: kept for the next run
        if os.path.exists(f): a = np.load(f); q.k['P'], q.k['N'] = a['P'], a['N']; c.top = q
        else: c.top = c.B.soup(q); np.savez(f, P=c.top.P, N=c.top.N)
        return c
    def repaint(c, box, M):
        """The paint of the bent body inside a box (x0, y0, z0, x1, y1, z1[, the way it has to look: x, y, z]) becomes something else: a field of CELLS. y without its sign."""
        c.paints.append((box, M)); return c
    def window_line(c, belt=None, head=None, M='chrome', rest='gloss', w=.011, up=.004, side=.006):
        """The base's 'trim' becomes rest; with belt and head (as they went into bend) a bright strip, w wide, runs round the side windows on top of it, side further in than the line."""
        q = c.top; q.k['M'] = np.where(q.M == 'trim', rest, q.M).astype(object)
        if belt is None: return c
        pts = lambda L: curve([(p[0] if isinstance(p[0], str) else '', *p[-3:]) for p in L], .02)[0]; a = pts(belt); b = pts(head)[::-1]; O = np.r_[a[:-1], b[:-1]]; m = len(O); mid = O.mean(0); T = norm(np.roll(O, -1, 0) - np.roll(O, 1, 0)); T = norm(T + np.roll(T, 1, 0) * .5 + np.roll(T, -1, 0) * .5)
        P = q.P[(np.abs(q.C[:, 1]) > .45) & (q.C[:, 1] > 0)]; N = norm(np.c_[0 * O[:, 0], 0 * O[:, 0] + 1, np.clip((O[:, 2] - mid[2] + .12) * 1.6, .1, .9)]); I = norm(np.cross(T, N)); I *= np.sign((I * (mid - O)).sum(1).mean())
        def down(Q):
            """Q laid onto the body from outside."""
            o = np.full(len(Q), np.nan); e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
            for k, (p, d) in enumerate(zip(Q + N * .06, -N)):
                h = np.cross(d, e2); det = (e1 * h).sum(1); det = np.where(np.abs(det) < 1e-12, np.nan, det); s = p - P[:, 0]; u = (s * h).sum(1) / det; g = np.cross(s, e1); v = g @ d / det; t = (e2 * g).sum(1) / det; ok = (u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6) & (t > 0) & (t < .12); o[k] = t[ok].min() if ok.any() else np.nan
            g = ~np.isnan(o); o = np.interp(np.arange(m), np.flatnonzero(g), o[g], period=m); o = np.min([np.roll(o, k) for k in (-1, 0, 1)], axis=0); o = sum(np.roll(o, k) for k in (-1, 0, 1)) / 3; return Q + N * (.06 - o + up)[:, None]
        A, B = down(O + I * (side - w / 2)), down(O + I * (side + w / 2)); k = np.arange(m); n = (k + 1) % m
        for p, x, r, y in ((A - N * .012, -I, A, -I), (A, N, B, N), (B, I, B - N * .012, I)): c.s.put(loose(np.r_[p, r], np.r_[x, y], np.r_[np.c_[k, n, n + m], np.c_[k, n + m, k + m]], M))
        return c
    def patch(c, points, M, y=(.3, 2.), view='side'):
        """The same with an exact edge: a convex area [(x, z), …] seen from the side (or 'back': [(y, z), …], then y stands for x from, to); triangles are cut along it."""
        c.patches.append((np.array(points, float), M, y, view)); return c
    # ------------------------------------------------ where old and new meet
    def seam(c, line, hold=None, near=.03, zip_=(), flush=None):
        """line: [(name, x, y, z), …] a little below the gap of the bonnet, the belt, round the rear quarter, to the foot of the rear window; hold: (x from, x to) where the sheet has to continue the bent body without a step; flush: (x from, x to) where the bent body ends at the sheet, whatever stood out further (the lip of a boot lid)."""
        c.flush = flush
        s = c.s; P, at = curve([(p[0] if isinstance(p[0], str) else '', *p[-3:]) for p in line], .02); uz = s.flat(P)[0]; uz[0, 0] = 0; uz[-1, 0] = s.S; L = LineString(uz); hold = hold or (-9, 9); h = [(a, b) for a, b in ([hold] if not isinstance(hold[0], tuple) else hold)]; skin = c.top.cut(np.isin(c.top.M, ['paint']))
        s.through(P[~np.any([(P[:, 0] >= a) & (P[:, 0] <= b) for a, b in h], axis=0)], .5); c.hold = h
        for a, b in h:
            m = (P[:, 0] >= a) & (P[:, 0] <= b); part = LineString(uz[m]); k = s.tie(skin, part, near); print(f'  seam {a} … {b}: {k:.0%} of the sheet found the body')
        s.solve(); c.zip = zip_ or h; c.lids = getattr(c, 'lids', []); c.low = shapely.make_valid(Polygon(np.r_[uz, [[s.S, s.z[0]], [0, s.z[0]]]])); c.uz = uz; return c
    def trim_top(c, zip_=.07, reach=.03):
        """Cuts the bent body along the seam; its last centimetres are laid into the sheet, so that there is neither a step nor a break in the light."""
        q, s = c.top, c.s; low = unary_union([c.low, shapely.box(-.4, -1, .002, c.uz[0, 1]), shapely.box(s.S - .002, -1, s.S + .4, c.uz[-1, 1]), shapely.box(-.4, -1, s.S + .4, s.z[0] + .002)]); shapely.prepare(low); edge = LineString(c.uz)
        def f(P): uz, h = s.flat(np.c_[P[:, 0], np.abs(P[:, 1]), P[:, 2]]); p = shapely.points(uz); d = shapely.distance(edge, p) * np.where(shapely.contains(low, p), -1, 1); return d, uz, h
        near = lambda P: f(P)[0]
        q = q.cut(~((q.M == 'glass') & (q.C[:, 0] > c.f[0])))  # what is left of the old headlamps
        plan = Polygon(np.r_[(E := s.at(c.uz)[0])[:, :2], [[E[-1, 0], 0], [E[0, 0], 0]]]).buffer(0)  # a lid (lids.py) may lie lower than the seam beside it: it is cut as one sees it from above
        def lids(q, d):
            if 'lid' not in q.k or not (m := q.k['lid'] > 0).any(): return d
            x = q.P[m]; p = shapely.points(x[..., 0].ravel(), np.abs(x[..., 1]).ravel()); d = d.copy(); r = shapely.distance(edge_, p); d[m] = (r * np.where(shapely.contains(plan, p) | (np.abs(x[..., 1]).ravel() < 1e-6) & (x[..., 0].ravel() < E[0, 0]) & (x[..., 0].ravel() > E[-1, 0]), 1, -1)).reshape(-1, 3); return d
        edge_ = LineString(E[:, :2])
        cab = np.isin(q.M, ['dark']); out = []
        for _ in range(2):  # small triangles near the edge
            d = lids(q, np.stack([near(q.P[:, k]) for k in range(3)], 1)); L = np.linalg.norm(q.P - np.roll(q.P, -1, 1), axis=2).max(1); m = (d.min(1) < zip_) & (d.max(1) > -.05) & (L > .03) & (q.M == 'paint')
            if not m.any(): break
            q = q.cut(~m) + _quarter(q.cut(m))
        if c.flush:
            m = (q.P[..., 0].max(1) > c.flush[0]) & (q.P[..., 0].min(1) < c.flush[1]) & (q.M == 'paint'); a, x = q.cut(~m), q.cut(m); uz, h = s.flat(np.c_[x.P.reshape(-1, 3)[:, 0], np.abs(x.P.reshape(-1, 3)[:, 1]), x.P.reshape(-1, 3)[:, 2]]); top = np.interp(uz[:, 0], c.uz[:, 0], c.uz[:, 1]); x.k['d'] = (s._h.ev(uz[:, 0], np.minimum(uz[:, 1], top)) - h).reshape(-1, 3); y = x.cut((x.d >= 0).all(1)); x = x.cut((x.d < 0).any(1) & (x.d > 0).any(1)); x = _clip(x, 'd'); L = [y, x] if len(x) else [y]; [e.k.pop('d', None) for e in L]; q = join([a, *L])
        d, uz, h = f(q.P.reshape(-1, 3)); d = lids(q, d.reshape(-1, 3)); h = h.reshape(-1, 3); inner = np.isin(q.M, ['rail', 'fin']) | (q.M == 'glass') & (d.max(1) > 0); q.k['d'] = np.where(inner[:, None], 1., d); a = q.cut((q.d >= 0).all(1)); x = q.cut((q.d < 0).any(1) & (q.d > 0).any(1)); x = _clip(x, 'd'); q = join([a, x]) if len(x) else a
        P = q.P.reshape(-1, 3); m = np.flatnonzero((q.d.reshape(-1) < zip_) & np.repeat(q.M == 'paint', 3)); sd = np.where(P[m][:, 1:2] < 0, -1, 1) * [0, 1, 0] + [1, 0, 1]; uz, h = s.flat(P[m] * sd); T, N = s.at(uz); T, N = T * sd, N * sd; g = np.linalg.norm(T - P[m], axis=1); w = 1 - np.clip(q.d.reshape(-1)[m] / zip_, 0, 1); w = w * w * (3 - 2 * w) * np.any([(P[m][:, 0] > a) & (P[m][:, 0] < b) for a, b in c.zip], axis=0); n0 = q.N.reshape(-1, 3)[m]; ok = (g < reach) & ((n0 * N).sum(1) > .55); isl = np.repeat(q.k['lid'] > 0, 3)[m] if 'lid' in q.k else np.zeros(len(m), bool); ok &= ~isl; w = w * ok; P[m] += (T - P[m]) * w[:, None]; q.k['P'] = P.reshape(q.P.shape); n = q.N.reshape(-1, 3).copy(); n[m] = norm(n0 + (N - n0) * w[:, None]); q.k['N'] = n.reshape(q.N.shape); c._lid_edge(q, m[isl], E, edge_, zip_); q.k.pop('d'); print(f'  seam: {ok.mean():.0%} of the edge laid into the sheet, {np.median(g[ok]) * 1000 if ok.any() else 0:.1f} mm in the middle, {np.quantile(g[ok], .95) * 1000 if ok.any() else 0:.1f} at most'); return q
    # ------------------------------------------------ what is drawn into the sheet
    def _lid_edge(c, q, m, E, line, wide):
        """A lid is laid down to the seam: near it it runs smoothly into the height that the sheet has there, a hand further in it keeps its own; at the edge it has the light of the sheet."""
        if not len(m): return
        from scipy.interpolate import RBFInterpolator, RectBivariateSpline
        P, N = q.P.reshape(-1, 3).copy(), q.N.reshape(-1, 3).copy(); on = np.repeat(q.k['lid'] > 0, 3); top = on & np.repeat(q.M == 'paint', 3); C = q.C * [1, 0, 1] + np.abs(q.C) * [0, 1, 0]; plan = Polygon(np.r_[E[:, :2], [[E[-1, 0], 0], [E[0, 0], 0]]]).buffer(0)
        for l, R in c.lids:
            i = np.repeat(shapely.contains_xy(R.buffer(.002), C[:, 0], C[:, 1]), 3) & on; H = shapely.intersection(R, plan); a, b0, b, d = H.bounds; X, Y = np.meshgrid(np.arange(a, b, .025), np.arange(0, d, .025)); G = np.c_[X.ravel(), Y.ravel()]; p = shapely.points(G); G = G[shapely.contains(H, p) & (shapely.distance(line, p) > .10)]
            rim = shapely.get_coordinates(shapely.segmentize(R.exterior, .02)); rim = rim[(rim[:, 1] >= 0) & shapely.contains_xy(plan, rim[:, 0], rim[:, 1])]; rim = rim[shapely.distance(line, shapely.points(rim)) > .015]; G = np.r_[G, rim]; e = E[::2]; e = e[shapely.contains_xy(R.buffer(-.004), e[:, 0], e[:, 1])]
            if len(e) < 5: continue
            V = np.r_[np.c_[G, l.at(G)[0][:, 2]], e]; off = V[:, 1] > 1e-3; V = np.r_[V, V[off] * [1, -1, 1]]; _, u = np.unique(np.round(V[:, :2] / .004).astype(int), axis=0, return_index=True); V = V[u]; f = RBFInterpolator(V[:, :2], V[:, 2], kernel='thin_plate_spline', degree=1, smoothing=2e-6, neighbors=90)
            x = np.arange(a - .03, b + .03, .015); y = np.arange(-d - .03, d + .03, .015); XX, YY = np.meshgrid(x, y, indexing='ij'); g = RectBivariateSpline(x, y, f(np.c_[XX.ravel(), YY.ravel()]).reshape(XX.shape), kx=3, ky=3)
            z1 = l.at(P[i, :2])[0][:, 2]; z2 = g.ev(P[i, 0], P[i, 1]); print(f'  lid: runs into the seam, moved by {np.quantile(np.abs(z2 - z1), .5) * 1000:.1f} mm in the middle, {np.abs(z2 - z1).max() * 1000:.1f} at most'); P[i, 2] += z2 - z1; k = i & top; n = norm(np.c_[-g.ev(P[k, 0], P[k, 1], dx=1), -g.ev(P[k, 0], P[k, 1], dy=1), np.ones(k.sum())]); N[k] = n; l.g = g
        sd = np.where(P[m][:, 1:2] < 0, -1, 1) * [0, 1, 0] + [1, 0, 1]; x = P[m] * sd; t = shapely.line_locate_point(line, shapely.points(x[:, :2])); foot = shapely.get_coordinates(shapely.line_interpolate_point(line, t)); at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(E[:, :2], axis=0), axis=1))]
        uz = np.stack([np.interp(t, at, c.uz[:, k]) for k in (0, 1)], 1); T, S = c.s.at(uz); w = 1 - np.clip(np.linalg.norm(x[:, :2] - foot, axis=1) / .03, 0, 1); w = w * w * (3 - 2 * w); own = c.lids_at(foot); dz = T[:, 2] - own; ok = np.isfinite(own) & (np.abs(dz) < .06)
        P[m, 2] += np.nan_to_num(dz) * w * ok; n = N[m]; N[m] = norm(n + (S * sd - n) * (w * ok * ((n * S * sd).sum(1) > .3))[:, None]); q.k['P'] = P.reshape(q.P.shape); q.k['N'] = N.reshape(q.N.shape)
    def lids_at(c, xy):
        """Height of the lid that lies over a place."""
        z = np.full(len(xy), np.nan)
        for l, R in c.lids: m = shapely.contains_xy(R, xy[:, 0], xy[:, 1]); z[m] = l.g.ev(*xy[m].T) if hasattr(l, 'g') else l.at(xy[m])[0][:, 2]
        return z
    def take(c, g):
        """A region belongs to the first one that asks for it. -> what is left of it"""
        g = shapely.make_valid(shapely.simplify(c.s.sym(g), .0004)); r = g if c.taken is None else shapely.difference(g, c.taken); c.taken = g if c.taken is None else unary_union([c.taken, g]); c.s.cut(g); return r.buffer(0)
    def back(c, x0=-9, x1=-1.7, wide=.035, d=.022, M='dark', up=.009):
        """A dark strip behind the seam between the bent body and the sheet: no light comes through where they do not quite touch. With M='paint', a small d and a larger up it closes cracks of the bent body above the seam."""
        P = c.s.at(c.uz)[0]; m = (P[:, 0] > x0) & (P[:, 0] < x1); [c.s.plate(shapely.intersection(LineString(c.uz[i]).buffer(wide), c.low.buffer(up)), d, M, .03) for i in np.split(np.flatnonzero(m), np.flatnonzero(np.diff(np.flatnonzero(m)) > 1) + 1) if len(i) > 1]
    def gap(c, view, line, w=.0045, deep=.016, closed=False):
        """The gap between two panels: a line seen from 'front', 'side' or 'back'."""
        p = c.s.path(view, line) if not closed else c.s.area(view, line).exterior; g = c.take(p.buffer(w / 2, cap_style='flat')); c.s.wall(g, 0, deep, 'dark', lip=.0012); c.s.plate(g, deep, 'dark', .03); return p
    def shut(c, x0, x1, down=.007, w=.0045, deep=.016):
        """The gap of the bonnet just below the seam, from x0 to x1: for a seam that is laid down there (zip_)."""
        P = c.s.at(c.uz)[0]; i = np.flatnonzero((P[:, 0] > x0) & (P[:, 0] < x1)); g = c.take(LineString(c.uz[i] - [0, down]).buffer(w / 2, cap_style='flat')); c.s.wall(g, 0, deep, 'dark', lip=.0012); c.s.plate(g, deep, 'dark', .03)
    def opening(c, g, deep=.05, M='dark', lip=.006, edge='paint', back='dark'):
        """A hole with a rounded edge and a dark ground."""
        g = c.take(g); c.s.wall(g, 0, min(.012, deep), edge, lip=lip); g = g.buffer(-lip * .98, join_style='mitre'); c.s.wall(g, min(.012, deep), deep, M); c.s.plate(g, deep, back, .03); return g
    def raised(c, g, M, out=.003, foot=.003, lip=.002, step=None, bulge=0., ask=True):
        """A piece of trim that stands out of the skin."""
        g = c.take(g) if ask else c.s.sym(g); i = g.buffer(-lip, join_style='mitre') if lip else g; c.s.wall(i, -out, foot, M, lip=lip, out=True); c.s.plate(i, -out, M, step, bulge=bulge); return g
    clad = lambda c, g, out=.006, lip=.004, M='clad': c.raised(g, M, out, .004, lip)
    def strip(c, view, line, w=.012, M='chrome', out=.004): return c.raised(c.s.path(view, line).buffer(w / 2, cap_style='flat'), M, out, .002, min(.002, w / 5))
    def reflector(c, g, fn='tail', M='red'): g = c.raised(g, M, .002, .003, .001); return g
    def grille(c, g, pattern, deep=.06, bar='gloss', frame=None, back='dark', at=.012, thick=.02, lip=.005, edge='paint', wf=.012):
        """An opening filled with a pattern (a region from honeycomb, bars, mesh …; or a list [(region, colour, how deep its face lies), …]). frame: colour of a trim round it, wf wide."""
        g = c.s.sym(g)
        if frame: f = g; g = g.buffer(-wf, join_style='mitre'); c.raised(shapely.difference(f, g), frame, .004, .02, .002)
        h = c.opening(g, deep, 'dark', lip, edge if not frame else frame, back); L = pattern if isinstance(pattern, list) else [(pattern, bar, at)]
        for p, M, a in L: p = shapely.simplify(shapely.intersection(p, h.buffer(.001)).buffer(0), .0006); _edge(c.s, p, p.buffer(-.0015), a, a + thick, M, .0015, .15); c.s.plate(p.buffer(-.0015), a, M, .12)
        return h
    def lamp(c, g, lights=(), deep=.045, ground='dark', lens=True, lip=.0, rim='gloss', parts=()):
        """A lamp: a box in the body with a clear cover flush with the skin. lights: [(region, 'low' | 'tail' | 'brake' | 'left' | 'reverse' | 'fog', field of CELLS, how deep), …]; the right side does the same with 'right' for 'left'.
        parts: [(region, field, how deep), …] pieces inside that do not burn."""
        g = c.take(g); s = c.s; s.wall(g, .0, deep, rim); s.plate(g, deep, ground, .02)
        for r, M, d in parts: r = shapely.intersection(r, g.buffer(-.002)); _edge(s, r, r.buffer(-.002), d, deep, M); s.plate(r.buffer(-.002), d, M, .02)
        for r, fn, M, d in lights: r = shapely.intersection(r, g.buffer(-.002)); _edge(s, r, r.buffer(-.0015), d, deep, M, .0015); s.plate(r.buffer(-.0015), d, M, .02); s.plate(r.buffer(-.002), d - .002, 'lamp', .02, lamp=FN[fn])
        if lens: s.plate(g, .0008, 'lens', .02)
        return g
    def projector(c, view, a, z, r=.026, deep=.03, fn='low'):
        """A round eye in a lamp: a ring and a lens; -> (parts, lights) for lamp()."""
        u = c.s.spot(view, a, z)[0]; o = Point(u); return [(shapely.difference(o.buffer(r * 1.25), o.buffer(r)), 'silver', deep - .008)], [(o.buffer(r * .96), fn, 'bulb', deep)]
    def handle(c, x, z, l=.24, h=.032, M='paint', rise=.02, tilt=0.):
        """A door handle: a hollow in the door and a bar over it."""
        s = c.s; m = s.spot('side', x, z)[0]; cup = shapely.affinity.rotate(shapely.affinity.scale(Point(m).buffer(1, 16), l * .33, h * .95), tilt); g = c.take(cup); s.wall(g, 0, .003, 'paint', lip=.003); s.plate(g.buffer(-.0029), .003, 'paint', .012, bulge=-.016); bar = shapely.affinity.rotate(LineString([m - [l / 2 - h / 2, 0], m + [l / 2 - h / 2, 0]]).buffer(h / 2, 8), tilt, tuple(m)); i = bar.buffer(-.006); _edge(s, bar, i, -rise, -rise + .012, M, .006); s.plate(i, -rise, M, .02); feet = shapely.intersection(bar.buffer(-.003), shapely.difference(bar, shapely.affinity.scale(cup, .9, 3))); s.wall(feet, -rise + .012, .004, M, out=True)
    def arch(c, front=True, r=.415, clad=.065, out=.012, M='clad', bottom=None, shape=None, deep=.34):
        """The hole for a wheel, a band of cladding round it (clad wide, 0: none), and the liner inside."""
        h = c.f if front else c.r_; s = c.s; u = s.spot('side', h[0], h[2] + r * .8)[0][0]; o = Point(u, h[2]); hole = o.buffer(r, 48); hole = unary_union([hole, shapely.box(u - r, s.z[0] - .1, u + r, h[2] - r * .25)]) if shape is None else shape; hole = shapely.intersection(hole, shapely.box(-1, s.z[0] - .1, 99, 9)); c.take(hole)
        if clad: g = c.take(shapely.intersection(o.buffer(r + clad, 48), shapely.box(-1, bottom or s.z[0], 99, 9))); i = g.buffer(-.006, join_style='mitre'); _edge(s, g, i, -out, .004, M, .006); s.plate(i, -out, M, .02)
        # the liner: from the edge of the skin inwards
        E = shapely.get_coordinates(shapely.segmentize(shapely.intersection(hole.exterior, s.under()), .03) if hole.exterior.crosses(s.under()) else hole.exterior); a = np.linspace(-.42, np.pi + .42, 40); P = np.stack([u - r * np.cos(a), h[2] + r * np.sin(a)], 1); P[:, 1] = np.maximum(P[:, 1], s.z[0] + .01); A, _ = s.at(P, -out if clad else 0); B = A.copy(); B[:, 1] = h[1] - deep; B[:, 0] = h[0] + (A[:, 0] - h[0]) * 1.0; n = np.stack([h[0] - A[:, 0], 0 * a, h[2] - A[:, 2]], 1); k = np.arange(len(a) - 1); m = len(a); s.put(loose(np.r_[A, B], np.r_[n, n], np.r_[np.c_[k, k + 1, k + m + 1], np.c_[k, k + m + 1, k + m]], 'dark')); C = np.r_[B, [[h[0], h[1] - deep, h[2]]]]; s.put(loose(C, np.tile([0, 1., 0], (len(C), 1)), np.c_[k, k + 1, np.full(len(k), m)], 'dark')); return hole
    def pipe(c, y, z, w=.17, h=.06, M='chrome', view='back', slant=.02, lip=.007):
        """The end of an exhaust: a bright frame round a dark hole; w = h: a round one."""
        m = c.s.spot(view, y, z)[0]; o = Point(m).buffer(w / 2, 24) if abs(w - h) < .004 else Polygon([m + [-w / 2, -h / 2 + slant], m + [w / 2 - slant, -h / 2], m + [w / 2, h / 2 - slant * .5], m + [-w / 2 + slant, h / 2]]).buffer(-.008).buffer(.008); g = c.take(o); i = o.buffer(-lip); _edge(c.s, shapely.difference(o, i), shapely.difference(o.buffer(-.0015), i.buffer(.0015)), -.012, .02, M); c.s.plate(shapely.difference(o.buffer(-.0015), i.buffer(.0015)), -.012, M, .02); c.s.wall(i, -.012, .06, 'steel'); c.s.plate(i, .06, 'dark', .03); return g
    def floor(c, z=None, inset=.02):
        """Closes the car from below."""
        s = c.s; z0 = s.z[0] if z is None else z; u = np.linspace(0, s.S, 220); P, _ = s.at(np.c_[u, np.full(220, z0)], inset); P = P[:, :2]; g = Polygon(np.r_[P, P[::-1] * [1, -1]]).buffer(0)
        for h in (c.f, c.r_): g = shapely.difference(g, unary_union([shapely.box(h[0] - c.R * 1.18, k * (h[1] - .30) if k > 0 else -2, h[0] + c.R * 1.18, 2 if k > 0 else -(h[1] - .30)) for k in (1, -1)]))
        for p in polys(g): T = cells(p, .25).reshape(-1, 2); c.extra.append(loose(np.c_[T, np.full(len(T), z0 + .004)], np.tile([0, 0, -1.], (len(T), 1)), np.arange(len(T)).reshape(-1, 3), 'dark'))
    def doors(c, **d):
        """d: {number of the left door (1 front, 3 back): dict(at=hinge, below=[(x, z), …] from the belt down and back up to the belt)}: the gap in the sheet, joined to the frame of the window above from bases.py."""
        for n, h in d.items():
            k = int(n.strip('_')); up = c.B(np.array([[x, .75, z] for x, z in c.b.doors[k]['above']]))[:, [0, 2]]; c.hang[k] = dict(at=h['at'], poly=[tuple(p) for p in up] + [tuple(p[-2:]) for p in h['below']], y=h.get('y', .5))
    def finish(c, wheel, wheel_rear=None, bottom=None, **maps):
        """All together: -> triangles, those that burn. maps: 'trim', 'rail', 'fin' … -> what they are here."""
        s = c.s; s.skin(c.low); top = c.trim_top()
        for b, M in c.paints: C = top.C; b = np.array(b, float); m = (top.M == 'paint') & (np.abs(C) * [0, 1, 0] + C * [1, 0, 1] > b[:3]).all(1) & (np.abs(C) * [0, 1, 0] + C * [1, 0, 1] < b[3:6]).all(1) & ((top.G @ b[6:9] > .3) if len(b) > 6 else True); top.k['M'] = np.where(m, M, top.M)
        for g, M, (lo, hi), view in c.patches:
            a, b = (0, 1) if view == 'side' else (1, 0); C = np.abs(top.C[:, b]) if b else top.C[:, 0]; m = (top.M == 'paint') & (C > lo) & (C < hi); rest = [top.cut(~m)]; q = top.cut(m); g = g if shapely.is_ccw(Polygon(g).exterior) else g[::-1]
            for u, v in zip(g, np.roll(g, -1, 0)):
                if not len(q): break
                U = q.P[..., 0] if a == 0 else np.abs(q.P[..., 1]); e = norm(v - u); d = e[0] * (q.P[..., 2] - u[1]) - e[1] * (U - u[0])
                for s_ in (-1, 1): p = Soup(**{k: x.copy() for k, x in q.k.items()}); p.k['d'] = d * s_; whole = (p.d >= 0).all(1); some = (p.d < 0).any(1) & (p.d > 0).any(1); p = join([p.cut(whole), _clip(p.cut(some), 'd')]) if some.any() else p.cut(whole); p.k.pop('d', None); (rest.append(p) if s_ < 0 else None); q = p if s_ > 0 else q
            if len(q): q.k['M'] = np.full(len(q), M, object); rest.append(q)
            top = join(rest)
        rules = dict(paint='paint', glass='glass', dark='dark', trim='chrome', rail='silver', fin='paint'); rules.update(maps); rules.update({n: n for n in CELLS if n not in rules}); L = [named(top, rules)] + s.q + c.extra; q = snap(join(L)); w = put_wheels(wheel, {k: v for k, v in c.hubs.items() if 'Front' in k}) + put_wheels(wheel_rear or wheel, {k: v for k, v in c.hubs.items() if 'Rear' in k}); w.k.pop('still', None); return join([q, w]), join(s.lit) if s.lit else None, c
def _edge(s, g, i, d0, d1, M, lip=.002, step=.03):
    """The rounded outer edge of a raised piece: from its face i, lip smaller than g, down to d1."""
    s.wall(i, d0, d1, M, lip=lip, out=True, step=step)
def _quarter(q):
    """Each triangle into four."""
    r = {}
    for k, v in q.k.items():
        if v.ndim > 1 and v.shape[1] == 3: a, b, c = v[:, 0], v[:, 1], v[:, 2]; ab, bc, ca = (a + b) / 2, (b + c) / 2, (c + a) / 2; r[k] = np.concatenate([np.stack(t, 1) for t in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))])
        else: r[k] = np.concatenate([v] * 4)
    r['N'] = norm(r['N'].reshape(-1, 3)).reshape(r['P'].shape); return Soup(**r)
def _clip(q, key):
    """What is left of triangles where the number in their corners is positive."""
    if not len(q): return q
    d = q.k[key]; out = []; up = d > 0
    for n in (1, 2):
        m = up.sum(1) == n; o = np.argmax(up[m] if n == 1 else ~up[m], 1); i = (o[:, None] + np.arange(3)) % 3; g = lambda v: np.take_along_axis(v[m], i.reshape(i.shape + (1,) * (v.ndim - 2)), 1); D = g(d); t1, t2 = D[:, 0] / (D[:, 0] - D[:, 1]), D[:, 0] / (D[:, 0] - D[:, 2]); r = [{}, {}]
        for k, v in q.k.items():
            if v.ndim > 1 and v.shape[1] == 3:
                V = g(v); s = (-1,) + (1,) * (V.ndim - 2); a = V[:, 0] + (V[:, 1] - V[:, 0]) * t1.reshape(s); b = V[:, 0] + (V[:, 2] - V[:, 0]) * t2.reshape(s)
                if n == 1: r[0][k] = np.stack([V[:, 0], a, b], 1)
                else: r[0][k] = np.stack([a, V[:, 1], V[:, 2]], 1); r[1][k] = np.stack([a, V[:, 2], b], 1)
            else: r[0][k] = v[m]; r[1][k] = v[m] if n == 2 else None
        out += [Soup(**e) for e in (r[:1] if n == 1 else r)]
    a = out[0]
    for b in out[1:]: a = a + b
    a.k['N'] = norm(a.N.reshape(-1, 3)).reshape(a.P.shape); a.k[key] = np.maximum(a.k[key], 0); return a.cut(a.area > 1e-10)
from bases import named
# ------------------------------------------------ patterns for grilles: regions of (s, z)
def bars(g, pitch, w, lean=0., vertical=False, at=0.):
    """Bars across a region, pitch apart, w thick."""
    a, b, c, d = g.bounds; L = []
    if vertical: L = [LineString([(x, b - .1), (x + lean, d + .1)]) for x in np.arange(-pitch * np.ceil(-a / pitch) if a < 0 else np.floor(a / pitch) * pitch, c + pitch, pitch) + at]
    else: L = [LineString([(a - .1, z), (c + .1, z + lean)]) for z in np.arange(d - pitch / 2, b, -pitch) + at]
    return unary_union([l.buffer(w / 2) for l in L])
def mesh(g, a, b, w):
    """Diamonds a wide and b high between crossing bars."""
    x0, y0, x1, y1 = g.bounds; h = y1 - y0 + .2; L = []; n = int((x1 - x0 + 2 * h * a / b) / a) + 4; o = np.floor((x0 - h * a / b) / a) * a
    for i in range(2 * n): x = o + i * a; L += [LineString([(x, y0 - .1), (x + h * a / b, y0 - .1 + h)]), LineString([(x, y0 - .1), (x - h * a / b, y0 - .1 + h)])]
    return unary_union([l.buffer(w / 2) for l in L])
def honeycomb(g, a, b, w, flat=.5, off=0.):
    """Rows of six-sided holes a wide and b high; flat: how long their upper edge is; what stays between them is w thick."""
    x0, y0, x1, y1 = g.bounds; H = []; px, py = a * (1 + flat) / 2 + w, b + w; f = flat * a / 2
    for i in range(int(np.floor(x0 / px)) - 1, int(np.ceil(x1 / px)) + 2):
        for j in range(-2, int((y1 - y0) / py) + 3): x, z = i * px, y1 + off - j * py - (py / 2 if i % 2 else 0); H.append(Polygon([(x - a / 2, z), (x - f, z + b / 2), (x + f, z + b / 2), (x + a / 2, z), (x + f, z - b / 2), (x - f, z - b / 2)]))
    return shapely.difference(shapely.box(x0 - .1, y0 - .1, x1 + .1, y1 + .1), unary_union(H))
def shape(points, soft=.0):
    """A region straight from (s, z) points with rounded corners."""
    g = Polygon(points).buffer(0); return g.buffer(-soft).buffer(soft) if soft else g
