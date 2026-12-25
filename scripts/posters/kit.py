# Small helpers over Blender's python module for the studio pictures in scenes.py.
import bpy, math, json, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
PI, TAU = math.pi, math.tau
FIG = os.environ.get('FIG', '.cache/posters/figures')
def hexc(h, a=1.0):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)
def new():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .04; s.cycles.max_bounces = 10; s.cycles.transparent_max_bounces = 12; s.cycles.sample_clamp_indirect = 6; s.cycles.caustics_refractive = False
    s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('THREADS', '1')); s.render.image_settings.file_format = 'PNG'; s.view_settings.view_transform = 'Khronos PBR Neutral' # keeps the colours of a product as they are
    random.seed(7); return s
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mat(c='#888', rough=.4, metal=0, glass=0, coat=0, glow=0, sss=0, ior=1.45, sheen=0, bump=None, alpha=1, spec=.5):
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']; c = hexc(c) if isinstance(c, str) else c; I = b.inputs; I['Base Color'].default_value = c; I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Transmission Weight'].default_value = glass; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .03; I['IOR'].default_value = ior; I['Specular IOR Level'].default_value = spec
    if glow: I['Emission Color'].default_value = c; I['Emission Strength'].default_value = glow
    if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (.12, .05, .03); I['Subsurface Scale'].default_value = .6
    if sheen: I['Sheen Weight'].default_value = sheen
    if alpha < 1: I['Alpha'].default_value = alpha
    if bump: # (size, strength, detail)
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bump[0]; t.inputs['Detail'].default_value = bump[2] if len(bump) > 2 else 4; co = n.new('ShaderNodeTexCoord'); u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump[1]; L = m.node_tree.links; L.new(co.outputs['Object'], t.inputs['Vector']); L.new(t.outputs[0], u.inputs['Height']); L.new(u.outputs[0], I['Normal'])
    return m
def node(m, kind, **kw):
    n = m.node_tree.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def ramp(m, fac, stops, to='Base Color', strength=None):
    """Colours along a value. stops: (place, colour)."""
    r = node(m, 'ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = hexc(c)
    L = m.node_tree.links; L.new(fac, r.inputs[0]); b = m.node_tree.nodes['Principled BSDF']; L.new(r.outputs[0], b.inputs[to])
    if strength is not None: b.inputs['Emission Strength'].default_value = strength
    return r
def picture(m, path, to='Base Color', strength=None, mode='UV'):
    t = node(m, 'ShaderNodeTexImage'); t.image = bpy.data.images.load(path); L = m.node_tree.links; b = m.node_tree.nodes['Principled BSDF']; L.new(t.outputs[0], b.inputs[to])
    if strength is not None: b.inputs['Emission Strength'].default_value = strength
    if mode != 'UV': c = node(m, 'ShaderNodeTexCoord'); L.new(c.outputs[mode], t.inputs[0])
    return t
def mesh(V, F, m=None, at=(0, 0, 0), rot=(0, 0, 0), smooth=True, uv=None, scale=None):
    d = bpy.data.meshes.new('d'); d.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); d.update()
    if smooth: d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
    if uv is not None:
        l = d.uv_layers.new(name='uv'); vi = np.empty(len(d.loops), int); d.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', np.asarray(uv, 'f')[vi].ravel())
    o = link(bpy.data.objects.new('o', d)); o.location = at; o.rotation_euler = rot
    if scale: o.scale = scale if hasattr(scale, '__len__') else (scale,) * 3
    if m: d.materials.append(m)
    return o
def mod(o, kind, **kw):
    q = o.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(q, k, v)
    return q
def box(x, y, z, m, at=(0, 0, 0), rot=(0, 0, 0), r=.02, seg=5):
    V = [(sx * x / 2, sy * y / 2, sz * z / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]; o = mesh(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, at, rot, True)
    if r: b = mod(o, 'BEVEL', width=r, segments=seg); b.limit_method = 'NONE'; b.harden_normals = False
    mod(o, 'WEIGHTED_NORMAL'); return o
def grid(nu, nv, f, m=None, at=(0, 0, 0), rot=(0, 0, 0), wrap=(False, False), smooth=True, scale=None):
    """A surface from f(u, v), u and v from 0 to 1."""
    U, W = nu + (0 if wrap[0] else 1), nv + (0 if wrap[1] else 1); V = [f(i / nu, j / nv) for i in range(U) for j in range(W)]; F = [(i * W + j, ((i + 1) % U) * W + j, ((i + 1) % U) * W + (j + 1) % W, i * W + (j + 1) % W) for i in range(nu) for j in range(nv)]; uv = [(i / nu, j / nv) for i in range(U) for j in range(W)]
    return mesh(V, F, m, at, rot, smooth, uv, scale)
def turned(P, m, at=(0, 0, 0), rot=(0, 0, 0), n=72, smooth=True, scale=None):
    """Turned on a lathe: (radius, height) from bottom to top."""
    V = [(r * math.cos(a / n * TAU), r * math.sin(a / n * TAU), z) for r, z in P for a in range(n + 1)]; k = n + 1; F = [(i * k + a, i * k + a + 1, (i + 1) * k + a + 1, (i + 1) * k + a) for i in range(len(P) - 1) for a in range(n)]; L = [0]
    for p, q in zip(P, P[1:]): L.append(L[-1] + math.dist(p, q))
    return mesh(V, F, m, at, rot, smooth, [(a / n, L[i] / L[-1]) for i in range(len(P)) for a in range(n + 1)], scale)
def soft(P, k=4):
    """Rounds the corners of an outline."""
    out = []; n = len(P)
    for i, p in enumerate(P):
        if i in (0, n - 1): out.append(p); continue
        a, b = P[i - 1], P[i + 1]
        for j in range(k + 1):
            t = j / k; r = .3; u = [p[c] + (a[c] - p[c]) * r for c in (0, 1)]; w = [p[c] + (b[c] - p[c]) * r for c in (0, 1)]; out.append(tuple((1 - t) ** 2 * u[c] + 2 * t * (1 - t) * p[c] + t * t * w[c] for c in (0, 1)))
    return out
def ball(r, m, at=(0, 0, 0), n=48, scale=None, bend=None, rot=(0, 0, 0)):
    def f(u, v): a, b = u * TAU, v * PI; d = Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), -math.cos(b))); return tuple(d * (r * (bend(d) if bend else 1)))
    return grid(n, n // 2, f, m, at, rot, scale=scale)
def ring(R, r, m, at=(0, 0, 0), rot=(0, 0, 0), a0=0, a1=TAU, n=96, k=20, bend=None):
    def f(u, v): a, b = a0 + (a1 - a0) * u, v * TAU; q = r * (bend(a, b) if bend else 1); return ((R + q * math.cos(b)) * math.cos(a), (R + q * math.cos(b)) * math.sin(a), q * math.sin(b))
    return grid(n, k, f, m, at, rot)
def rope(P, r, m, res=6, cyclic=False):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; s = c.splines.new('NURBS'); s.points.add(len(P) - 1)
    for q, p in zip(s.points, P): q.co = (*p, 1)
    s.use_endpoint_u = True; s.order_u = 4; s.use_cyclic_u = cyclic; c.resolution_u = 12; c.materials.append(m); return link(bpy.data.objects.new('rope', c))
def text(t, font, size, m, at=(0, 0, 0), rot=(PI / 2, 0, 0), deep=.1, bevel=.012, align='CENTER'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(font); c.size = size; c.extrude = deep; c.bevel_depth = bevel; c.bevel_resolution = 3; c.align_x = align; c.align_y = 'CENTER'; c.materials.append(m); o = link(bpy.data.objects.new('t', c)); o.location = at; o.rotation_euler = rot; return o
def lamp(at, to, power, size=1.0, c='#ffffff', size_y=None, kind='AREA', seen=False):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = hexc(c)[:3]
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = size_y or size
    elif kind == 'SPOT': l.spot_size = size; l.spot_blend = .6
    else: l.shadow_soft_size = size
    o = link(bpy.data.objects.new('l', l)); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = seen; return o
def panel(at, to, w, h, c, power):
    """A softbox that shows up in reflections, not to the camera."""
    m = mat(c, glow=power); o = mesh([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], m, at); o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
def camera(at, to, lens=50, f=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.sensor_width = 36; c.clip_end = 5000; c.shift_x, c.shift_y = shift; o = link(bpy.data.objects.new('c', c)); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if f: c.dof.use_dof = True; c.dof.focus_distance = (Vector(to) - Vector(at)).length; c.dof.aperture_fstop = f
    return o
def world(top, low=None, power=1.0):
    """Light from everywhere: one colour, or a gradient from the horizon up."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, L = w.node_tree.nodes, w.node_tree.links; b = n['Background']; b.inputs[1].default_value = power
    if not low: b.inputs[0].default_value = hexc(top); return w
    c = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = hexc(low); r.color_ramp.elements[1].color = hexc(top); r.color_ramp.elements[1].position = .6; L.new(c.outputs['Generated'], s.inputs[0]); L.new(s.outputs[2], r.inputs[0]); L.new(r.outputs[0], b.inputs[0]); return w
def sweep(c, c2=None, y=4, z=0, w=40, rough=.6, r=3, glow=0):
    """The seamless paper of a studio: floor that turns up into a wall behind the thing. c2: colour at the top."""
    def f(u, v):
        s = v * (14 + r * PI / 2 + 14); x = (u - .5) * w
        if s < 14: return (x, y - r - 14 + s, z)
        if s < 14 + r * PI / 2: a = (s - 14) / r; return (x, y - r + r * math.sin(a), z + r - r * math.cos(a))
        return (x, y, z + r + s - 14 - r * PI / 2)
    m = mat(c, rough)
    if c2: t = node(m, 'ShaderNodeTexCoord'); s = node(m, 'ShaderNodeSeparateXYZ'); m.node_tree.links.new(t.outputs['Generated'], s.inputs[0]); ramp(m, s.outputs[2], [(0, c), (.45, c2)])
    return grid(8, 80, f, m)
def drops(o_r, m, n, z0, z1, size=(.006, .022), a0=-PI, a1=0):
    """Beads of water on something round: o_r(z) is its radius."""
    V, F = [], []
    for _ in range(n):
        a, z = random.uniform(a0, a1), random.uniform(z0, z1); r = random.uniform(0, 1) ** 2.5 * (size[1] - size[0]) + size[0]; R = o_r(z); N = Vector((math.cos(a), math.sin(a), 0)); T = Vector((-N.y, N.x, 0)); C = N * R + Vector((0, 0, z)); b = len(V); K = 10; st = random.uniform(1, 1.35)
        for i in range(4):
            p = i / 3.01 * PI / 2; 
            for k in range(K): q = k / K * TAU; V.append(C + (T * math.cos(q) + Vector((0, 0, st)) * math.sin(q)) * r * math.cos(p) + N * r * .55 * math.sin(p))
        for i in range(3):
            for k in range(K): F.append((b + i * K + k, b + i * K + (k + 1) % K, b + (i + 1) * K + (k + 1) % K, b + (i + 1) * K + k))
    return mesh(V, F, m)
def figure(name, at=(0, 0, 0), turn=0, scale=1, rough=.6, tint=None):
    """Somebody from the walk mode (figures.mjs), with real cloth and skin."""
    j = json.load(open(f'{FIG}/{name}.json')); V = np.array(j['pos']).reshape(-1, 3); F = np.array(j['idx']).reshape(-1, 3); M = np.array(j['mat']); C = j['cols'] or []
    d = bpy.data.meshes.new(name); d.vertices.add(len(V)); d.vertices.foreach_set('co', V.ravel()); d.loops.add(len(F) * 3); d.loops.foreach_set('vertex_index', F.ravel()); d.polygons.add(len(F)); d.polygons.foreach_set('loop_start', np.arange(len(F)) * 3); d.update(calc_edges=True); d.validate(); d.polygons.foreach_set('use_smooth', np.ones(len(d.polygons), bool))
    kinds = [dict(rough=.45, sss=.25), dict(rough=.35, spec=.6), dict(rough=.85, sheen=.4, bump=(60, .25)), dict(rough=.9, sheen=.2, bump=(90, .2)), dict(rough=.5), dict(rough=.6), dict(rough=.7), dict(rough=.8), dict(rough=.2), dict(rough=.05)]
    for i, k in enumerate(kinds): c = (tint or (C[i][0] if i < len(C) else '#15110f' if i == 9 else '#333')); d.materials.append(mat(c, **k))
    fm = M[F[:, 0]]; mi = np.empty(len(d.polygons), 'i'); mi[:] = fm[:len(mi)]; d.polygons.foreach_set('material_index', mi); o = link(bpy.data.objects.new(name, d)); o.location = at; o.rotation_euler = (0, 0, turn); o.scale = (scale,) * 3; return o
def render(path, w, h, samples=32, exposure=0):
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = samples; s.view_settings.exposure = exposure; s.render.filepath = path; bpy.ops.render.render(write_still=True)
