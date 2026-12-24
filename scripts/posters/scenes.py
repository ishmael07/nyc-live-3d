# The pictures on the screens of Times Square: things and places that do not exist, built and lit in Blender (pip install bpy). The lettering comes later (sheet.py).
#   node scripts/posters/figures.mjs FIG ; FIG=... FONTS=folder of ttf files python scripts/posters/scenes.py OUT [name ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
FONTS = os.environ.get('FONTS', '.cache/posters/fonts'); font = lambda n: f'{FONTS}/{n}.ttf'
R = random.uniform
def drawn(name, w, h, f):
    """A small picture made of numbers: f(x, y) with arrays from 0 to 1 gives r, g, b."""
    y, x = np.mgrid[0:h, 0:w]; a = np.ones((h, w, 4), 'f'); c = f((x + .5) / w, (y + .5) / h); 
    for i in range(3): a[..., i] = c[i]
    im = bpy.data.images.new(name, w, h); im.pixels.foreach_set(a.ravel()); p = f'/tmp/_{os.getpid()}_{name}.png'; im.filepath_raw = p; im.file_format = 'PNG'; im.save(); return p

def noctis():
    glass = mat('#ffe9cf', .01, glass=1, ior=1.47); amber = mat('#ff8a1e', .0, glass=1, ior=1.36); black = mat('#0a0806', .18, .0, coat=1); gold = mat('#e2a94f', .18, 1)
    sweep('#0a0504', '#4a2208', y=5, rough=.34); box(1.3, .62, 1.72, glass, (0, 0, .9), r=.13, seg=8); box(1.08, .42, 1.36, amber, (0, 0, .86), r=.08, seg=6); box(.42, .42, .1, gold, (0, 0, 1.82), r=.02); box(.52, .5, .5, black, (0, 0, 2.12), r=.04)
    panel((0, 2.6, 1.0), (0, 0, 1), 1.5, 2.2, '#ff7a14', 1.1); panel((-3, -.4, 1.6), (0, 0, 1), .5, 3.4, '#fff0dc', 26); panel((3, .3, 1.6), (0, 0, 1), .35, 3.4, '#ffb870', 30); lamp((0, -1, 5), (0, 0, 1), 90, 1.5); world('#050302')
    for i in range(26): ball(R(.02, .07), mat('#ffb04a', glow=R(4, 16)), (R(-3.2, 3.2), R(2.2, 4.5), R(.2, 3.6)), 12)
    return {'S': lambda: camera((0, -7.4, 1.5), (0, 0, 1.22), 62, 2), 'V': lambda: camera((.9, -7.6, 1.2), (0, 0, 1.52), 62, 2), 'H': lambda: camera((-.6, -7.0, 1.2), (1.35, 0, 1.22), 62, 2)}
def pomo():
    P = drawn('pomo', 1024, 512, lambda x, y: [np.where((np.hypot((x % .5 - .25) * 2, (y - .52)) < .27) & (np.hypot((x % .5 - .25) * 2, (y - .52)) > .215), 1, np.where(np.abs(y - .52 - .33 - .02 * np.sin(x * 25)) < .02, 1, k)) for k in (.86, .055, .035)])
    can = mat('#ffffff', .22, .0, coat=.6); picture(can, P); tin = mat('#d9dde0', .2, 1); water = mat('#ffffff', 0, glass=1, ior=1.33)
    for x, y, r, s in ((0, 0, .15, 1), (-1.35, 1.0, -.5, .95), (1.4, 1.25, .8, .95)):
        turned(soft([(.0, .03), (.4, .02), (.46, .0), (.5, .1), (.53, .2), (.53, 1.62), (.5, 1.78)], 3)[2:], can, (x, y, 0), (0, 0, r), 96, scale=s); turned([(.5, 1.78), (.45, 1.88), (.45, 1.92), (.42, 1.92), (.41, 1.86), (0, 1.86)], tin, (x, y, 0), scale=s); turned([(.0, .03), (.4, .02), (.46, 0), (.5, .1)], tin, (x, y, 0), scale=s)
        ring(.1, .018, tin, (x, y - .1, 1.9)); 
        if s == 1: drops(lambda z: .531, water, 520, .16, 1.66)
    tom = mat('#d4180c', .16, sss=.25, coat=.5); green = mat('#2f7d1f', .5)
    for x, y, r in ((-.95, -.75, .36), (.98, -.6, .42), (1.75, .1, .38), (-1.9, .15, .4)):
        ball(r, tom, (x, y, r * .86), 48, (1, 1, .86), lambda d: 1 + .035 * math.cos(5 * math.atan2(d.y, d.x)) * (1 - abs(d.z)) - (.12 * max(0, d.z) ** 14)); q = R(0, 6)
        for k in range(5): a = q + k * TAU / 5; grid(6, 2, lambda u, v, a=a, x=x, y=y, r=r: (x + math.cos(a) * u * r * .62 - math.sin(a) * (v - .5) * r * .22 * (1 - u), y + math.sin(a) * u * r * .62 + math.cos(a) * (v - .5) * r * .22 * (1 - u), r * 1.68 + .05 * math.sin(u * 3) * r - u * u * r * .22), green)
        rope([(x, y, r * 1.62), (x + .02, y, r * 1.78), (x + .06, y + .03, r * 1.95)], .022, green)
    ice = mat('#f4fbff', .04, glass=1, ior=1.31)
    for _ in range(16): s = R(.2, .32); box(s, s, s, ice, (R(-2.4, 2.4), R(-1.1, .5), s * .5), (R(-.2, .2), R(-.2, .2), R(0, 3)), r=.04)
    sweep('#ffb23a', '#ffe08a', y=4.2, rough=.45); lamp((-3, -3, 5), (0, 0, 1), 520, 2.4); lamp((4, -1, 3), (0, 0, 1), 260, 1.4, '#ffd9b8'); panel((-2.6, -1.6, 1.4), (0, 0, 1), .5, 3, '#ffffff', 10); world('#ffe0b0', power=.4)
    return {'S': lambda: camera((0, -6.6, 1.5), (0, 0, 1.12), 58, 4), 'H': lambda: camera((-.3, -6.6, 1.3), (1.05, 0, 1.0), 48, 4), 'V': lambda: camera((0, -6.4, 1.0), (0, 0, 1.55), 48, 4)}
def juniper():
    glass = mat('#1f9c4a', .02, glass=1, ior=1.5); paper = mat('#f6efdc', .55); P = drawn('jun', 512, 256, lambda x, y: [np.where((np.abs(y - .5) > .44) | (np.abs(np.abs(y - .5) - .39) < .012), .02, k) * 1. for k in (.95, .9, .74)]); picture(paper, P); water = mat('#ffffff', 0, glass=1, ior=1.33); cap = mat('#e3b93c', .25, 1); fizz = mat('#d8ffb0', 0, glass=1, ior=1.34)
    B = [(0, .06), (.38, .04), (.46, .0), (.5, .1), (.5, 1.35), (.46, 1.62), (.3, 1.98), (.19, 2.25), (.17, 2.7), (.2, 2.72), (.2, 2.82), (.17, 2.84)]; S = soft(B, 4); turned(S, glass, n=96); turned([(r * .92, z) for r, z in soft([(0, .1), (.44, .08), (.46, .2), (.46, 1.35), (.42, 1.6), (.27, 1.95), (0, 1.96)], 4)], fizz, n=96); turned([(.503, .42), (.504, 1.18)], paper, n=96); turned([(.21, 2.72), (.225, 2.76), (.2, 2.94), (0, 2.96)], cap, n=48)
    def rad(z):
        for (r0, z0), (r1, z1) in zip(S, S[1:]):
            if z0 <= z <= z1 and r0 > .1: return r0 + (r1 - r0) * (z - z0) / max(1e-4, z1 - z0) + .001
        return .5
    drops(rad, water, 620, .1, 2.6, (.006, .028)); ice = mat('#f2fff8', .05, glass=1, ior=1.31)
    for _ in range(40): s = R(.24, .4); a = R(-3.3, .3); q = R(.75, 2.6); box(s, s, s, ice, (math.cos(a) * q, math.sin(a) * q * .8, R(.1, .32)), (R(0, 3), R(0, 3), R(0, 3)), r=.05)
    leaf = mat('#1f7a34', .45, sss=.3)
    for i in range(46): a, q = R(-2.9, 0), R(.7, 1.9); x, y = math.cos(a) * q, math.sin(a) * q * .8; w = R(0, 6); grid(5, 2, lambda u, v: (x + math.cos(w) * u * .34 - math.sin(w) * (v - .5) * .035 * (1 - u), y + math.sin(w) * u * .34, .42 + u * .16 * math.sin(i)), leaf)
    berry = mat('#26345e', .4, sheen=.4)
    for _ in range(16): a, q = R(-2.9, 0), R(.7, 1.8); ball(R(.06, .09), berry, (math.cos(a) * q, math.sin(a) * q * .8, .44), 20)
    sweep('#0f6b38', '#b9f2a8', y=4, rough=.4); panel((0, 3.2, 1.8), (0, 0, 1.3), 2.4, 4, '#d8ffc0', 5); panel((-2.6, -1.2, 1.8), (0, 0, 1.4), .45, 4, '#ffffff', 16); panel((2.7, -.8, 1.8), (0, 0, 1.4), .3, 4, '#ffffff', 14); lamp((2, -3, 5), (0, 0, 1), 300, 2); world('#8ae08a', power=.3)
    return {'V': lambda: camera((0, -8.4, 1.5), (0, 0, 1.62), 56, 4), 'H': lambda: camera((-.6, -6.0, 1.4), (1.6, 0, 1.35), 46, 4)}
def terrane():
    steel = mat('#c9ccd0', .16, 1); gold = mat('#d9a95a', .16, 1); dial = mat('#14202c', .3, .6); t = node(dial, 'ShaderNodeTexCoord'); g = node(dial, 'ShaderNodeTexGradient', gradient_type='RADIAL'); dial.node_tree.links.new(t.outputs['Object'], g.inputs[0]); w = node(dial, 'ShaderNodeMath', operation='PINGPONG'); w.inputs[1].default_value = .083; dial.node_tree.links.new(g.outputs[1], w.inputs[0]); ramp(dial, w.outputs[0], [(0, '#0c1a28'), (.083, '#2f5578')])
    lume = mat('#eafff2', .4, glow=.7); hide = mat('#5a3018', .5, bump=(26, .5)); T = (-1.12, .16, 0); piv = link(bpy.data.objects.new('p', None)); parts = []
    parts.append(turned(soft([(0, -.18), (1.0, -.18), (1.16, -.08), (1.2, .06), (1.1, .16), (1.02, .22), (.99, .14)], 4), steel, n=128)); parts.append(turned([(1.13, .13), (1.15, .19), (1.1, .235), (1.01, .235), (.99, .2)], gold, n=128)); parts.append(turned([(0, .06), (1.0, .06)], dial, n=128))
    for i in range(60):
        a = i / 60 * TAU; big = i % 5 == 0; parts.append(box(.02 if not big else .05, .05 if not big else .17, .02 if not big else .05, lume if not big else gold, (math.sin(a) * (.95 if not big else .86), math.cos(a) * (.95 if not big else .86), .075), (0, 0, -a), r=.006, seg=2))
    for r, l, wd, m, z in ((1.05, .56, .06, gold, .11), (-1.05, .82, .042, gold, .13), (2.5, .9, .014, mat('#ff5a2a', .4), .15)): parts.append(box(wd, l, .02, m, (math.sin(r) * l * .42, math.cos(r) * l * .42, z), (0, 0, -r), r=.005, seg=2))
    parts.append(turned([(.07, .08), (.07, .17), (.05, .18), (0, .18)], gold, n=32)); 
    for x, y in ((0, -.45), (-.42, 0)): parts.append(ring(.2, .008, gold, (x, y, .07))); parts.append(turned([(0, .064), (.19, .064)], mat('#0a141e', .35, .5), (x, y, 0))); parts.append(box(.012, .17, .012, lume, (x + .04, y + .05, .08), (0, 0, -.7), r=.002))
    dome = turned([(.99, .2), (.9, .25), (.6, .285), (0, .3)], mat('#ffffff', 0, glass=1, ior=1.2), n=96); parts.append(dome); parts.append(turned([(0, -.0), (.1, 0), (.12, .02), (.12, .15), (.1, .17), (0, .17)], steel, (1.18, 0, 0), (0, PI / 2, 0)))
    for s in (1, -1): parts.append(grid(20, 8, lambda u, v, s=s: ((v - .5) * (1.0 - .12 * u), s * (1.02 + 1.7 * u - .3 * u * u), .02 - 1.5 * u * u + .05 * math.cos((v - .5) * 5)), hide)); mod(parts[-1], 'SOLIDIFY', thickness=.08)
    for p in parts: p.parent = piv
    piv.rotation_euler = (1.12, .0, .28); piv.location = (0, 0, 1.6); sweep('#17110c', '#3a2a1c', y=5); panel((-3, -2.5, 3.4), (0, 0, 1.5), 1.6, 3, '#fff4e4', 7); panel((3.2, -1, 2), (0, 0, 1.5), .4, 3.6, '#ffc48a', 16); panel((0, -1, 5), (0, 0, 1.5), 3, 1, '#ffffff', 5); lamp((0, -5, 3), (0, 0, 1.6), 60, 1); world('#1a1410', power=.6)
    return {'S': lambda: camera((0, -6, 1.7), (0, 0, 1.45), 62, 3), 'V': lambda: camera((.3, -6.4, 2.0), (0, 0, 1.35), 62, 3)}
def bloomwell():
    gold = mat('#f0c070', .14, 1); C = ['#c4153c', '#e8486a', '#8a1240', '#ff5a4a', '#5e0f2a', '#d9688a', '#b3202a']; sweep('#ffb3bd', '#ffe0dc', y=4.5, rough=.35)
    for i, c in enumerate(C):
        x = (i - 3) * .82; h = [.5, .9, .3, 1.15, .62, .2, .8][i]; turned(soft([(0, 0), (.62, 0), (.64, .02), (.64, h - .02), (.62, h), (0, h)], 3), mat('#ff9fae', .25, coat=.6), (x, .3 * math.sin(i * 2), 0)); y = .3 * math.sin(i * 2)
        turned(soft([(0, 0), (.26, 0), (.27, .02), (.27, .62), (.25, .64), (0, .64)], 3), gold, (x, y, h)); turned([(.2, .6), (.2, .86), (.19, .87), (0, .87)], gold, (x, y, h)); w = R(-.4, .4)
        grid(48, 24, lambda u, v: ((.165 * min(1, 9 * v) if v < .75 else .165 * math.sqrt(max(0, 1 - ((v - .75) / .25) ** 2))) * math.cos(u * TAU), (.165 * min(1, 9 * v) if v < .75 else .165 * math.sqrt(max(0, 1 - ((v - .75) / .25) ** 2))) * math.sin(u * TAU), .82 + .72 * v - max(0, v - .5) * .6 * (1 + math.sin(u * TAU + w * 8)) * .55), mat(c, .24, sss=.1, coat=.35), (x, y, h))
    lamp((-3, -4, 6), (0, 0, .8), 600, 3, '#fff0ea'); panel((3.6, -2, 2.4), (0, 0, 1), 1, 4, '#ffffff', 6); panel((-3.6, -1.6, 2), (0, 0, 1), .6, 4, '#ffffff', 7); world('#ffd4d4', power=.55)
    return {'H': lambda: camera((.4, -8, 2.0), (1.15, 0, 1.45), 46, 5), 'V': lambda: camera((-.5, -7.2, 1.7), (.05, 0, 1.35), 62, 4), 'S': lambda: camera((1.2, -7, 2.2), (.35, 0, 1.18), 66, 4)}
def overtone():
    shell = mat('#15161a', .22, .3, coat=1); foam = mat('#1d1d22', .7, sheen=.4); red = mat('#ff3a5e', .2, coat=1); steel = mat('#cfd3d8', .14, 1); sweep('#ff3f7e', '#ffa63a', y=4.5, rough=.5)
    ring(1.05, .075, shell, (0, 0, 1.75), (PI / 2, 0, 0), .12, PI - .12, 96, 20, lambda a, b: 1.0 + .5 * abs(math.sin(b)) ** 3); ring(1.0, .07, foam, (0, 0, 1.72), (PI / 2, 0, 0), .7, PI - .7)
    for s in (-1, 1):
        rope([(s * 1.05, 0, 1.9), (s * 1.09, 0, 1.6), (s * 1.12, 0, 1.3)], .03, steel); q = (s * 1.02, 0, 1.05); rt = (0, PI / 2 * s, 0)
        turned(soft([(0, .24), (.3, .235), (.5, .2), (.56, .1), (.56, -.02), (0, -.02)], 5), shell, q, rt, 96); ring(.47, .02, red, (q[0] + s * .19, 0, q[2]), rt); turned([(0, .245), (.17, .243), (.19, .23)], red, q, rt); ring(.4, .15, foam, (q[0] - s * .1, 0, q[2]), rt, bend=lambda a, b: 1 + .02 * math.sin(a * 40)); turned([(0, 0), (.3, 0)], mat('#050506', .9), (q[0] - s * .1, 0, q[2]), rt)
    o = [x for x in bpy.data.objects if x.type != 'LIGHT' and x.name != 'o']; piv = link(bpy.data.objects.new('p', None)); keep = bpy.data.objects[0]
    lamp((-4, -4, 5), (0, 0, 1.5), 500, 2); panel((2.8, -1.4, 2), (0, 0, 1.4), .5, 4, '#ffffff', 16); panel((-2.9, -.6, 2), (0, 0, 1.4), .4, 4, '#ffd27a', 18); panel((0, .4, 5), (0, 0, 1.5), 2.6, .8, '#ffffff', 9); world('#ff7a5a', power=.5); void = (o, piv, keep)
    for i in range(9): ring(1.7 + i * .42, .012, mat('#fff0d0', glow=1.6 - i * .16), (0, 3.6, 1.55), (PI / 2, 0, 0))
    return {'H': lambda: camera((-2.6, -5.6, 1.9), (1.25, 0, 1.55), 48, 4), 'S': lambda: camera((2.4, -6.0, 2.0), (0, 0, 1.35), 60, 4)}
def larkspur():
    A = [('#16c0b0', '#ffd24a', '#ff6a3a'), ('#4a3cff', '#c04bff', '#ff7ab8'), ('#ff3a2e', '#ff9a3a', '#ffe04a')]; sweep('#cfd5ff', '#f6f4ff', y=5, rough=.5)
    for i, (a, b, c) in enumerate(A):
        ca, cb, cc = (np.array(hexc(q)[:3]) ** (1 / 2.2) for q in (a, b, c)); P = drawn(f'lk{i}', 256, 512, lambda x, y: [np.clip(ca[k] * (1 - s) + cb[k] * s + (cc[k] - cb[k]) * np.clip(s * 2 - 1, 0, 1), 0, 1) for s in [np.clip(y + .28 * np.sin(x * 5 + i * 2 + 4 * y), 0, 1)] for k in range(3)]); x = (i - 1) * 1.25; z = 1.5 + (.35 if i == 1 else 0); rot = (.0, (i - 1) * .22, (i - 1) * -.35 - .25)
        frame = box(1.05, .11, 2.15, mat('#2a2c33', .18, 1), (x, i * .2, z), rot, r=.052, seg=6); sc = mat('#000000', .08, coat=1); picture(sc, P, 'Emission Color', 1.5); q = mesh([(-.485, -.0565, -1.035), (.485, -.0565, -1.035), (.485, -.0565, 1.035), (-.485, -.0565, 1.035)], [(0, 1, 2, 3)], sc, (x, i * .2, z), rot, False, [(0, 0), (1, 0), (1, 1), (0, 1)]); ball(.035, mat('#000', .1), (0, -.06, .93), 16).parent = q; void = frame
    lamp((-4, -4, 6), (0, 0, 1.4), 520, 3); panel((3.6, -2, 2), (0, 0, 1.4), .8, 4, '#ffffff', 6); world('#e4e6ff', power=.6)
    return {'H': lambda: camera((-.8, -7.4, 1.8), (1.55, 0, 1.5), 48, 5), 'S': lambda: camera((-1.2, -7.6, 1.9), (0, 0, 1.25), 56, 5)}
def scoop():
    waf = mat('#d28a3c', .55, sss=.15); H = lambda a, z: (abs((a * 7 + z * 6) % 1 - .5) < .1) or (abs((a * 7 - z * 6) % 1 - .5) < .1)
    grid(180, 120, lambda u, v: ((.02 + .6 * v + (.03 if H(u, v) else 0)) * math.cos(u * TAU), (.02 + .6 * v + (.03 if H(u, v) else 0)) * math.sin(u * TAU), 1.9 * v), waf); ring(.62, .05, waf, (0, 0, 1.88))
    def ice(at, r, c, seed): ball(r, mat(c, .5, sss=.5), at, 110, None, lambda d: 1 + .05 * noise.noise(d * 3 + Vector((seed, 0, 0))) + .045 * noise.noise(d * 11 + Vector((seed, 0, 0))) + .02 * noise.noise(d * 31) + (.11 * max(0, noise.noise(Vector((math.atan2(d.y, d.x) * 2.4, seed, 0))) + .4) if d.z < -.45 else 0))
    ice((-.36, .05, 2.2), .6, '#ff86ae', 1); ice((.37, -.05, 2.25), .6, '#fff0b8', 4); ice((0, .06, 2.95), .62, '#7fe0bd', 9); ball(.19, mat('#c20a24', .1, sss=.2, coat=1), (.06, -.05, 3.68), 40); rope([(.06, -.05, 3.84), (.1, -.05, 4.05), (.24, -.02, 4.22)], .014, mat('#4a5a1c', .5)); sauce = mat('#4a1c0a', .15, coat=1)
    ball(.632, sauce, (0, .06, 2.97), 120, None, lambda d: 1 + .02 * noise.noise(d * 5) if d.z > .32 + .3 * noise.noise(Vector((math.atan2(d.y, d.x) * 2.2, 3, 0))) else .9)
    for i in range(70): a, b = R(0, TAU), R(.15, 1.1); d = Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b))); box(.022, .022, .11, mat(random.choice(['#ff4a7a', '#ffd23a', '#3ab8ff', '#7be05a', '#ffffff']), .3), d * .655 + Vector((0, .06, 2.97)), (R(0, 6), R(0, 6), R(0, 6)), r=.01, seg=2)
    sweep('#ffc0dc', '#8fe4f4', y=5, z=-1); lamp((-4, -4, 6), (0, 0, 2.4), 700, 2.5, '#fff4ea'); lamp((4, -2, 3), (0, 0, 2.4), 260, 2, '#ffd8f0'); world('#ffe4f0', power=.5)
    return {'V': lambda: camera((0, -9, 2.3), (0, 0, 2.35), 56, 5), 'S': lambda: camera((.6, -7.6, 3.0), (0, 0, 2.62), 62, 5)}
def donut(at, r, dough, icing, seed, rot=(0, 0, 0), sp=70):
    p = link(bpy.data.objects.new('p', None)); p.location = at; p.rotation_euler = rot; a = ring(r, r * .46, dough, k=36, bend=lambda a, b: (1 + .03 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, b + seed)))) * (1 - .12 * abs(math.sin(b)) ** 2)); a.parent = p
    N = lambda a: .55 + .55 * noise.noise(Vector((math.cos(a) * 3.1, math.sin(a) * 3.1, seed))); q = grid(120, 24, lambda u, v: ((r + r * .5 * math.cos(w) * 1.0) * math.cos(u * TAU), (r + r * .5 * math.cos(w)) * math.sin(u * TAU), r * .455 * math.sin(w)) if (w := -N(u * TAU) * .5 + v * (PI + N(u * TAU) * .5 + N(u * TAU + 2) * .4)) is not None else 0, icing); q.parent = p; mod(q, 'SOLIDIFY', thickness=r * .05, offset=1); mod(q, 'SUBSURF', levels=0, render_levels=1)
    for i in range(sp): u, w = R(0, TAU), R(.35, PI - .35); e = box(.032 * r / .8, .032 * r / .8, .15 * r / .8, SPR[i % len(SPR)], ((r + r * .53 * math.cos(w)) * math.cos(u), (r + r * .53 * math.cos(w)) * math.sin(u), r * .485 * math.sin(w)), (PI / 2 + math.cos(w) * .9, 0, R(0, 6)), r=.014, seg=2); e.parent = p
    return p
SPR = []
def pip():
    SPR[:] = [mat(c, .3) for c in ('#ff3a6a', '#ffd23a', '#3ab0ff', '#6be05a', '#ffffff', '#a05aff')]; dough = mat('#c98a45', .6, sss=.25, bump=(14, .15)); ic = {c: mat(c, .14, sss=.15, coat=.8) for c in ('#ff6fa0', '#fff1dc', '#4a2010', '#7fd8f0', '#ffcf4a')}; sweep('#ffb8cc', '#ffe2ea', y=5)
    donut((0, 0, 1.25), .82, dough, ic['#ff6fa0'], 1, (1.18, .12, 0), 110); K = list(ic)
    for i, (x, y, z) in enumerate([(-2.3, .8, .45), (2.35, .5, .45), (-1.1, 1.7, .45), (1.3, 1.9, .45), (3.6, 1.4, .45), (-3.7, 1.5, .45), (2.3, .55, 1.12), (4.8, .7, .45), (3.7, 1.4, 1.12), (5.6, 1.9, .45)]): donut((x, y, z - .08), .74, dough, ic[K[(i + 1) % 5]], i + 3, (0, 0, i), 60 if i % 2 else 0)
    lamp((-4, -4, 6), (0, 0, .8), 750, 2.6, '#fff2ea'); lamp((4, -3, 3), (0, 0, .8), 200, 2, '#ffe0f0'); world('#ffe4ec', power=.55)
    return {'S': lambda: camera((0, -7.6, 2.4), (0, 0, .92), 56, 4), 'H': lambda: camera((1.0, -8.2, 2.6), (1.75, 0, 1.15), 46, 5)}
def cacao():
    ch = mat('#3a170a', .28, sss=.06, coat=.25, bump=(9, .06)); random.seed(3)
    for g, (X, Y, Z, rot) in enumerate([(-1.0, 0, .2, (0.02, 0, .22)), (-.7, .3, .62, (.05, .03, -.12)), (-1.3, .2, 1.05, (.09, -.05, .5))]):
        p = link(bpy.data.objects.new('p', None)); p.location = (X, Y, Z); p.rotation_euler = rot
        for i in range(4):
            for j in range(3):
                if g and (i + j * 2 + g) % 5 == 0 and (i in (0, 3)): continue
                a = box(.7, .7, .3, ch, ((i - 1.5) * .72, (j - 1) * .72, 0), r=.09, seg=5); a.parent = p; b = box(.46, .46, .06, ch, ((i - 1.5) * .72, (j - 1) * .72, .15), r=.04, seg=4); b.parent = p
    salt = mat('#ffffff', .1, glass=.7, ior=1.5); nut = mat('#a8622c', .5, sss=.2)
    for _ in range(170): s = R(.02, .055); box(s, s, s, salt, (R(-2.8, 2.6), R(-1.9, 1.2), R(.02, .06) + (1.24 if R(0, 1) < .3 else 0)), (R(0, 3), R(0, 3), R(0, 3)), r=.004, seg=1)
    for _ in range(9): ball(R(.16, .2), nut, (R(.6, 2.6), R(-1.4, 1.0), .16), 32, (1, .9, 1.1), lambda d: 1 + .06 * d.z, (R(0, 3), R(0, 3), 0))
    for _ in range(26): a = R(0, 6); x, y = R(-2.6, 2.6), R(-1.9, 1.5); grid(12, 3, lambda u, v: (x + math.cos(a) * u * .5 + .1 * math.cos(u * 9), y + math.sin(a) * u * .5 + (v - .5) * .14, .08 + .1 * math.sin(u * 9)), ch)
    sweep('#2a1208', '#5a2a12', y=5, rough=.35); panel((-3, 1.5, 3), (0, 0, .5), 1.4, 3, '#ffd4a0', 9); lamp((3, -3, 4), (0, 0, .4), 320, 1.4, '#ffe8cc'); panel((0, 3, 2.5), (0, 0, .5), 5, .8, '#ffb870', 7); world('#1a0a04')
    return {'H': lambda: camera((-.2, -6.2, 3.3), (.95, .1, .5), 44, 3), 'S': lambda: camera((-.6, -5.6, 3.6), (-.7, .1, .55), 52, 3)}
def meridian():
    j = json.load(open(f'{FIG}/car.json')); V = np.array(j['pos']).reshape(-1, 3); F = np.array(j['idx']).reshape(-1, 3); K = np.array(j['kit']).reshape(-1, 3); C = np.array(j['col']).reshape(-1, 3); body = C.min(1) > .95; paint = mat('#2a6ad0', .26, .7, coat=1); dark = mat('#08090b', .12, coat=1); rubber = mat('#0a0a0b', .8); metal = mat('#c8ccd2', .2, 1)
    d = bpy.data.meshes.new('car'); d.from_pydata(V.tolist(), [], F.tolist()); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); [d.materials.append(m) for m in (paint, dark, rubber, metal)]; cen = V[F].mean(1); bz = np.where(np.abs(cen[:, 1]) > .5, .98, 1.0); wheelish = (np.hypot(cen[:, 0] - 1.47, cen[:, 2] - .33) < .36) | (np.hypot(cen[:, 0] + 1.4, cen[:, 2] - .33) < .36)
    glassy = body[F[:, 0]] & (cen[:, 2] > bz) & (cen[:, 2] < 1.36) & (np.abs(cen[:, 0] + .25) < 1.9); mi = np.where(body[F[:, 0]], np.where(glassy, 1, 0), np.where((K[F[:, 0], 1] > .5), 3, 2)); void = wheelish; d.polygons.foreach_set('material_index', mi.astype('i')); d.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(V)) if False else None; o = link(bpy.data.objects.new('car', d)); mod(o, 'WELD', merge_threshold=.0004)
    floor = sweep('#0a1020', '#1c3a78', y=16, w=90, rough=.16, r=8); void = floor; hl = mat('#e8f2ff', glow=60); tl = mat('#ff1408', glow=30)
    for s in (1, -1): rope([(2.42, s * .42, .66), (2.33, s * .62, .67), (2.12, s * .83, .70)], .014, hl); rope([(-2.46, s * .3, .92), (-2.38, s * .7, .93), (-2.2, s * .86, .93)], .014, tl)
    panel((0, -1, 5.6), (0, 0, 0), 9, 2.6, '#dfeaff', 13); panel((0, -9, 4.2), (0, 0, .6), 16, 1.1, '#ffffff', 11); lamp((3, -9, 6), (0, 0, .4), 2200, 4, '#cfe0ff'); lamp((0, 9, 6), (0, 14, 1), 2600, 5, '#3a6aff'); panel((6.5, 2, 2.5), (0, 0, .6), .5, 4, '#7fb0ff', 14); panel((-7, 1, 2.5), (0, 0, .6), .5, 4, '#7fb0ff', 14)
    for i in range(18): box(.03, .03, R(2, 9), mat(random.choice(['#3a7bff', '#8fd0ff', '#ff5aa0']), glow=R(3, 9)), (R(-24, 24), R(10, 14.5), R(1, 5)), r=0)
    world('#0a1836', power=.8); return {'H': lambda: camera((6.6, -7.4, 1.15), (.55, 0, 1.0), 52), 'W': lambda: camera((3.2, -12.5, 1.25), (-1.6, 0, 1.25), 44)}
def starfall():
    p = mat('#224', .8); t = node(p, 'ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 2.2; t.inputs['Detail'].default_value = 12; t.inputs['Distortion'].default_value = 1.2; c = node(p, 'ShaderNodeTexCoord'); mp = node(p, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 2.6); L = p.node_tree.links; L.new(c.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], t.inputs[0]); ramp(p, t.outputs[0], [(.3, '#120a3a'), (.48, '#3a2aa0'), (.56, '#c0509a'), (.68, '#ffc890')]); ball(6, p, (3.2, 14, -4.4), 128)
    at = mat('#7a5aff', glow=1); lw = node(at, 'ShaderNodeLayerWeight'); lw.inputs[0].default_value = .22; r = ramp(at, lw.outputs[1], [(0, '#000000'), (.7, '#3a2ab0'), (1, '#c8a8ff')], 'Emission Color', 2.2); tr = node(at, 'ShaderNodeBsdfTransparent'); mx = node(at, 'ShaderNodeAddShader'); em = node(at, 'ShaderNodeEmission'); em.inputs[1].default_value = 1.6; AL = at.node_tree.links; AL.new(r.outputs[0], em.inputs[0]); AL.new(em.outputs[0], mx.inputs[0]); AL.new(tr.outputs[0], mx.inputs[1]); AL.new(mx.outputs[0], at.node_tree.nodes['Material Output'].inputs[0]); ball(6.18, at, (3.2, 14, -4.4), 96)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, W = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; co = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 130; vr = n.new('ShaderNodeValToRGB'); vr.color_ramp.elements[0].color = (9, 9, 9, 1); vr.color_ramp.elements[1].color = (0, 0, 0, 1); vr.color_ramp.elements[1].position = .13; nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 9; nz.inputs['Distortion'].default_value = 1.1; nr = n.new('ShaderNodeValToRGB'); e = nr.color_ramp.elements
    e[0].position = .38; e[0].color = hexc('#060214'); e[1].position = .72; e[1].color = hexc('#ff7ab0'); q = e.new(.52); q.color = hexc('#2a1478'); ad = n.new('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.blend_type = 'ADD'; ad.inputs[0].default_value = 1; W.new(co.outputs['Generated'], v.inputs['Vector']); W.new(co.outputs['Generated'], nz.inputs['Vector']); W.new(v.outputs['Distance'], vr.inputs[0]); W.new(nz.outputs[0], nr.inputs[0]); W.new(vr.outputs[0], ad.inputs[6]); W.new(nr.outputs[0], ad.inputs[7]); W.new(ad.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = 1
    def comet(a, d, l, s):
        a, d = Vector(a), Vector(d).normalized(); ball(.11 * s, mat('#fff2c8', glow=70), a, 24); u = d.orthogonal().normalized(); v2 = d.cross(u)
        for k, (wd, ln, c, g) in enumerate([(.10, 1, '#ffe6a0', 14), (.26, .8, '#ff9a4a', 3.2), (.5, .6, '#c04bff', .9)]):
            m = mat(c, glow=g); AL = m.node_tree.links; t = node(m, 'ShaderNodeTexCoord'); sp = node(m, 'ShaderNodeSeparateXYZ'); AL.new(t.outputs['UV'], sp.inputs[0]); rr = node(m, 'ShaderNodeValToRGB'); rr.color_ramp.elements[0].color = (1, 1, 1, 1); rr.color_ramp.elements[1].color = (0, 0, 0, 1); rr.color_ramp.interpolation = 'EASE'; AL.new(sp.outputs[0], rr.inputs[0]); lw = node(m, 'ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; mu = node(m, 'ShaderNodeMath', operation='MULTIPLY'); inv = node(m, 'ShaderNodeMath', operation='SUBTRACT'); inv.inputs[0].default_value = 1; AL.new(lw.outputs[1], inv.inputs[1]); AL.new(rr.outputs[0], mu.inputs[0]); AL.new(inv.outputs[0], mu.inputs[1]); AL.new(mu.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Alpha']); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
            grid(40, 24, lambda x, y: tuple(a + d * (x * l * ln) + (u * math.cos(y * TAU) + v2 * math.sin(y * TAU)) * wd * s * (1 - .55 * x)), m)
    comet((-.7, 6, 1.0), (-1, .5, .95), 9, 1.5); comet((2.2, 9, 3.4), (-1, .4, .9), 5, .7); comet((-4.6, 10, 2.9), (-1, .4, .9), 4, .6); comet((5.4, 10, 4.6), (-1, .4, .9), 4, .5); lamp((-14, 2, 12), (3, 14, -4), 9000, 3, '#ffd8a8'); return {'S': lambda: camera((0, -4, 1), (0, 6, 1.0), 40), 'V': lambda: camera((0, -4, 1), (.6, 6, 1.6), 34), 'W': lambda: camera((0, -4, 1.6), (0, 6, 1.7), 30)}
def windows(name, lit, warm, seed=1):
    r = np.random.default_rng(seed); G = r.random((64, 32)); H = r.random((64, 32)); fl = r.random(64)
    def f(x, y): i, j = (x * 32).astype(int) % 32, (y * 64).astype(int) % 64; u, v = x * 32 % 1, y * 64 % 1; on = (G[j, i] < lit * (.4 + 1.2 * fl[j])) & (u > .2) & (u < .8) & (v > .22) & (v < .8); b = .35 + .65 * H[j, i]; return [np.where(on, b * k, .0) for k in warm]
    return drawn(name, 512, 1024, f)
def tower(x, y, w, d, h, m, uvs=.02): V = [(sx * w / 2, sy * d / 2, z) for z in (0, h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = mesh([V[i] for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)) for i in f], [tuple(range(k * 4, k * 4 + 4)) for k in range(5)], m, (x, y, 0), smooth=False, uv=[c for k in range(5) for c in ([(0, 0), ((w if k % 2 == 0 else d) * uvs, 0), ((w if k % 2 == 0 else d) * uvs, h * uvs * .5), (0, h * uvs * .5)] if k < 4 else [(0, 0)] * 4)]); return o
def queens():
    P = [windows(f'w{i}', q, c, i) for i, (q, c) in enumerate([(.35, (1, .72, .34)), (.22, (1, .8, .5)), (.45, (.95, .62, .28))])]; M = []
    for p in P: m = mat('#1a0c16', .35); picture(m, p, 'Emission Color', 2.4); M.append(m)
    for row, (y, n, h0, h1) in enumerate([(30, 40, 8, 26), (60, 46, 16, 44), (100, 50, 24, 66)]):
        for i in range(n): x = (i - n / 2) * (3.4 + row * 1.6) + R(-1, 1); h = R(h0, h1) * (1.25 if random.random() < .12 else 1); tower(x, y + R(-3, 3), R(2.6, 4.2) * (1 + row * .4), 4, h, random.choice(M), .035)
    moon = mat('#ffb63a', glow=2.6); t = node(moon, 'ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; t.inputs['Detail'].default_value = 8; ramp(moon, t.outputs[0], [(.35, '#d9822a'), (.6, '#ffd87a')], 'Emission Color', 2.4); ball(21, moon, (0, 170, 62), 64)
    grid(2, 2, lambda u, v: ((u - .5) * 500, v * 200 - 20, 0), mat('#0a0610', .09, bump=(1.4, .25))); iron = mat('#0c080c', .5)
    for x in np.arange(-60, 60, 5): box(.35, .35, 5, iron, (x, 17, 2.5), r=0); box(.3, 3, .5, iron, (x, 17, 4.9), r=0)
    box(140, 2.6, .5, iron, (0, 17, 5.3), r=0); car = mat('#8a8f98', .3, .9); win = mat('#fff0c0', glow=5)
    for i in range(6): box(5.4, 1.5, 1.7, car, (-12 + i * 5.6, 17, 6.6), r=.12); [box(.8, 1.52, .62, win, (-12 + i * 5.6 - 1.9 + k * .95, 17, 6.85), r=0) for k in range(5)]
    world('#1c0c34', '#a8482a', .55); lamp((0, 160, 60), (0, 20, 0), 60000, 20, '#ffb060'); return {'S': lambda: camera((0, -26, 4), (0, 30, 15), 32), 'V': lambda: camera((0, -26, 4), (0, 30, 24), 30), 'H': lambda: camera((-2, -26, 4), (3, 30, 13), 34), 'W': lambda: camera((0, -26, 4), (0, 30, 18), 20)}
def sea(m, size=60, wave=.5, chop=1.1, at=(0, 0, 0), seed=1, res=11, wind=9):
    o = mesh([(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], m, at); q = o.modifiers.new('o', 'OCEAN'); q.geometry_mode = 'GENERATE'; q.repeat_x = q.repeat_y = 4; q.resolution = q.viewport_resolution = res; q.spatial_size = size; q.wave_scale = wave; q.choppiness = chop; q.random_seed = seed; q.wind_velocity = wind; q.size = 1; q.time = 2.3; o.data.materials.clear(); o.data.materials.append(m); mod(o, 'SMOOTH', iterations=0); o.location = (at[0] - size * 1.5, at[1] - size * .5, at[2]); return o
def sky(el, rot=PI, strength=.12, disc=True, alt=0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, L = w.node_tree.nodes, w.node_tree.links; s = n.new('ShaderNodeTexSky')
    for k in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
        try: s.sky_type = k; break
        except TypeError: pass
    s.sun_elevation = el; s.sun_rotation = rot; s.sun_disc = disc; s.sun_size = .03; s.altitude = alt; L.new(s.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = strength; return s
def halcyon():
    sky(math.radians(3.2), 0, .11); sea(mat('#0a4a5a', .06, spec=.8), 60, .42, 1.0, (0, 40, 0)); wood = mat('#8a5a32', .5, bump=(5, .2)); cloth = mat('#f4efe4', .9, sheen=.3); palm = mat('#0e1a12', .7)
    for i in range(30): box(60, .3, .12, wood, (0, -4 + i * .33, 1.35), r=.02, seg=2)
    for x in (3.4, 5.6): box(.75, 2.0, .1, cloth, (x, 2.6, 1.75), r=.05); box(.75, 1.0, .1, cloth, (x, 1.3, 2.05), (-.75, 0, 0), r=.05); [box(.06, .06, .35, wood, (x + a, 2.6 + b, 1.58), r=0) for a in (-.32, .32) for b in (-.9, .9)]
    rope([(4.5, 2.4, 1.4), (4.5, 2.4, 4.2)], .035, wood); grid(24, 6, lambda u, v: (4.5 + math.cos(u * TAU) * v * 1.9, 2.4 + math.sin(u * TAU) * v * 1.9, 4.3 - .55 * v * v - .05 * abs(math.sin(u * TAU * 4)) * v), cloth)
    for X, Y, Hh, S in ((-8.5, 7, 7.2, 1), (-10.4, 8, 5.6, .9), (13.5, 9, 8.0, 1)):
        rope([(X, Y, 0), (X + .3, Y, Hh * .5), (X + 1.1, Y, Hh)], .13, palm)
        for k in range(13): a = k / 13 * TAU; grid(16, 2, lambda u, v, a=a: (X + 1.1 + math.cos(a) * u * 2.7 * S - math.sin(a) * (v - .5) * .62 * math.sin(PI * min(1, u * 1.05 + .06)) * (1 if int(u * 40) % 2 else .75), Y + math.sin(a) * u * 2.7 * S + math.cos(a) * (v - .5) * .62, Hh + .75 * math.sin(u * 2.6) * S - 1.35 * u * u * S), palm)
    return {'W': lambda: camera((0, -7, 3.1), (0, 40, 5.4), 24), 'H': lambda: camera((.5, -7, 3.1), (4.5, 40, 5.4), 30), 'S': lambda: camera((2.0, -7, 3.0), (5.5, 40, 4.6), 34)}
def kite():
    pap = mat('#ffffff', .6, sss=.1); mesh([(1.9, 0, 0), (-1.6, 1.35, .12), (-1.6, .16, .05), (-1.6, 0, -.55), (-1.6, -.16, .05), (-1.6, -1.35, .12)], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)], pap, (.2, 0, 3.4), (.32, -.30, .42), False); cl = mat('#ffffff', .95, sss=.6)
    for i in range(40):
        x, y = R(-22, 22), R(-4, 42); s = R(1.4, 3.6)
        for _ in range(6): ball(s * R(.4, .75), cl, (x + R(-1.2, 1.2) * s, y + R(-.6, .6) * s, -1.9 + R(-.3, .35) * s), 30, (1.25, 1, .8), lambda d: 1 + .16 * noise.noise(d * 2.3 + Vector((x, y, 0))) + .07 * noise.noise(d * 6))
    rope([(-3.4 - k * .9, -.9 - k * .5, 2.4 - .25 * k + .3 * math.sin(k * 1.4)) for k in range(12)], .018, mat('#ffffff', glow=.8)); world('#0a7f98', '#b8f0ea', 1.0); lamp((-14, -8, 16), (0, 6, 0), 9000, 3, '#fff0d8'); lamp((16, 26, 8), (0, 6, 0), 3000, 5, '#ff9a8a'); return {'S': lambda: camera((3.4, -11, 4.6), (0, 0, 2.9), 48), 'H': lambda: camera((3.6, -11, 4.3), (2.2, 0, 3.3), 46), 'W': lambda: camera((3.6, -11, 4.2), (4.2, 0, 3.1), 24)}
def orbitel():
    for i in range(7): ring(1.5 + i * .55, .035 + .012 * i, mat(['#4aa8ff', '#2a62ff', '#9ad8ff'][i % 3], .1, 1 if i % 2 else 0, glow=0 if i % 2 else 5), (0, 0, 0), (.95 + i * .11, .28 * math.sin(i * 1.7), i * .5), n=160)
    ball(1.0, mat('#dff0ff', .0, glass=1, ior=1.45), n=96); ball(.55, mat('#2a7bff', glow=5), n=48)
    for i in range(7): a = i * 2.4; ball(.13, mat('#ffffff', .1, 1), (math.cos(a) * (1.5 + i * .55), math.sin(a) * .8 * (1 + i * .2), math.sin(a * 1.3) * (1 + i * .3)), 32)
    panel((-5, -3, 5), (0, 0, 0), 3, 3, '#8fc4ff', 8); panel((5, -2, -1), (0, 0, 0), 1, 5, '#ffffff', 7); world('#0a2fa8', '#04103a', .55); return {'S': lambda: camera((0, -11, 1.5), (0, 0, .2), 46), 'H': lambda: camera((0, -10, 1.2), (2.4, 0, .1), 42)}
def louder():
    A = mat('#ff1f6a', .16, coat=1); B2 = mat('#ff9a3a', .16, coat=1); C = mat('#5a1cff', .16, coat=1)
    for j, m in enumerate((A, B2, C)):
        for i in range(24): h = .35 + 2.7 * abs(math.sin(i * .9 + j * 1.3) * math.cos(i * .31 + j)); box(.34, .34, h, m, ((i - 11.5) * .5, j * .62, h / 2), r=.13, seg=6)
    sweep('#a80f4a', '#ff4a7a', y=5, rough=.5); panel((-4, -3, 5), (0, 0, 1), 2, 4, '#ffffff', 7); panel((5, -1, 3), (0, 0, 1), .6, 5, '#ffd0a0', 14); lamp((0, -5, 6), (0, 0, 1), 400, 2); world('#ff2d6b', power=.35); return {'S': lambda: camera((-3.2, -7.6, 2.6), (0, .3, 1.75), 50, 5), 'H': lambda: camera((-3.6, -7.8, 2.4), (.2, .3, 1.8), 40, 5)}
def ribbons(cs, seed, bg):
    for i, (c, mt) in enumerate(cs):
        f = i * .55 + seed; grid(150, 16, lambda u, v: ((u - .5) * 16, -i * .5 + 1.1 * math.sin(u * 5 + f) * (v - .5) + .4 * math.sin(u * 3 + f * 2), .95 * math.sin(u * 6.2 + f) + .55 * math.sin(u * 2.4 + f * 1.7) + (v - .5) * 1.5 * math.cos(u * 4.1 + f * 1.3)), mat(c, .16, mt, coat=.8))
    panel((-4, -5, 6), (0, 0, 0), 4, 4, '#ffffff', 5); panel((6, -3, -2), (0, 0, 0), 1, 6, '#bff4ea', 7); lamp((3, -7, 4), (0, 0, 0), 1600, 3); lamp((-6, -6, -1), (-2, 0, 0), 900, 3); world(*bg)
def hudson(): ribbons([('#0f5a5e', .2), ('#2fc4a8', .0), ('#0a2c3c', .4), ('#e8c070', 1), ('#5ae0c4', .0), ('#123f52', .3)], .4, ('#0a3a48', '#04141c', .7)); return {'S': lambda: camera((0, -13, .4), (0, 0, .1), 52), 'V': lambda: camera((1, -13, .4), (1, 0, .1), 46)}
def flow(): ribbons([('#ff3a7a', .1), ('#6a2cff', .2), ('#ff8a2a', .0), ('#22c8ff', .1), ('#ffd23a', .2), ('#c02cff', .2), ('#ff5a4a', .0), ('#2a5aff', .2)], 1.9, ('#2a0a5a', '#0a0420', .8)); return {'W': lambda: camera((0, -13, .4), (0, 0, -.1), 36), 'V': lambda: camera((-1.6, -14, .5), (-1.4, 0, .1), 40)}
def fern():
    def flower(at, c, r, tilt, seed):
        p = link(bpy.data.objects.new('p', None)); p.location = at; p.rotation_euler = tilt; m = mat(c, .55, sss=.45, sheen=.3); n = 46
        for k in range(n):
            f = k / n; a = k * 2.39996 + seed; op = .12 + 1.25 * f ** 1.1; L = r * (.38 + .62 * f)
            def pt(u, v): b = op * (.35 + .65 * u); w = math.sin(PI * min(1, .1 + u * .86)) * L * .62 * (1 + .05 * math.sin(u * 9 + k)); x = L * (math.sin(b) * u); z = L * math.cos(b) * u + .06 * L * math.sin(v * 9 + k) * u * u; y = (v - .5) * w; x -= (v - .5) ** 2 * w * 1.1 * (1 - f * .6); return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)
            grid(9, 7, pt, m).parent = p
    flower((0, 0, 1.2), '#ffb0a0', 1.15, (.75, 0, 0), 1); flower((-1.55, .5, .7), '#fff2e4', .85, (.7, -.35, 0), 2); flower((1.5, .45, .85), '#e8567a', .9, (.7, .4, 0), 3); flower((.75, .9, 2.35), '#ffd98a', .7, (.8, .2, 0), 5); flower((-.95, .9, 2.25), '#d86a9a', .62, (.8, -.2, 0), 6); gr = mat('#2f6a3a', .5, sss=.25); g2 = mat('#4f8a4a', .5, sss=.25)
    for i in range(26):
        a = i * 2.4; tz = .9 + R(-.2, .5); L = R(1.6, 2.6)
        for s in (-1, 1):
            for k in range(14): u = (k + 1) / 15; x, z = math.cos(a) * u * L, tz + math.sin(a) * u * L * .8 + .3; w = .42 * (1 - u) + .05; dx, dz = -math.sin(a) * s * w, math.cos(a) * s * w; mesh([(x, .7 + i * .012, z), (x + dx * .6 + math.cos(a) * .10, .66 + i * .012, z + dz * .6 + math.sin(a) * .1), (x + dx + math.cos(a) * .16, .8 + i * .012, z + dz + math.sin(a) * .16), (x + dx * .6 - math.cos(a) * .02, .66 + i * .012, z + dz * .6 - math.sin(a) * .02)], [(0, 1, 2, 3)], gr if i % 2 else g2)
    sweep('#e8c9a8', '#f4efe6', y=5, z=-1.2); lamp((-4, -4, 6), (0, 0, 1), 700, 2, '#fff0dc'); lamp((4, -3, 2), (0, 0, 1), 160, 3); world('#fff2e4', power=.5); return {'S': lambda: camera((0, -8, 1.8), (0, 0, 1.35), 52, 4), 'V': lambda: camera((0, -9, 1.7), (0, 0, 1.45), 50, 4)}
def pizza():
    ch = mat('#ffb43a', .3, sss=.2, coat=.2); t = node(ch, 'ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3.4; t.inputs['Detail'].default_value = 6; ramp(ch, t.outputs[0], [(.36, '#c8320e'), (.46, '#ff9a2a'), (.6, '#ffd878'), (.75, '#fff0c0')]); cr = mat('#c8843c', .7, sss=.2, bump=(9, .4)); pep = mat('#b0200e', .3, sss=.15, coat=.3, bump=(22, .25)); ba = mat('#1f6a24', .4, sss=.2)
    A = .62; T = lambda a, r: (r * math.sin(a), -r * math.cos(a))
    p = link(bpy.data.objects.new('p', None)); P = []
    P.append(grid(60, 60, lambda u, v: (*T((u - .5) * A * 1.0, .02 + 3.5 * v), .16 + .045 * noise.noise(Vector((u * 9, v * 11, 0))) + .02 * noise.noise(Vector((u * 30, v * 34, 5)))), ch)); P.append(grid(40, 4, lambda u, v: (*T((u - .5) * A * 1.03, .02 + 3.55 * v), 0), cr)); P.append(grid(60, 14, lambda u, v: (*T((u - .5) * A * 1.06, 3.62 + .26 * math.cos(v * TAU) * (1 + .1 * noise.noise(Vector((u * 9, 0, 0))))), .17 + .24 * math.sin(v * TAU) * (1 + .22 * noise.noise(Vector((u * 7, 2, 0))))), cr))
    for s in (-1, 1): P.append(grid(60, 3, lambda u, v, s=s: (*T(s * .5 * A * (1 + .02 * noise.noise(Vector((u * 20, 0, s)))), .02 + 3.55 * u), v * .17), ch)); 
    for a, r in ((0, 1.15), (-.16, 2.0), (.15, 2.05), (-.19, 2.95), (.02, 2.75), (.2, 3.0)): x, y = T(a, r); P.append(turned(soft([(0, .05), (.2, .045), (.3, .07), (.32, .03), (.3, 0)], 3), pep, (x, y, .18), (R(-.05, .05), R(-.05, .05), 0)))
    for a, r, w in ((.09, 1.62, .4), (-.06, 2.42, 2), (.13, 2.55, 4)): x, y = T(a, r); P.append(grid(12, 6, lambda u, v, w=w, x=x, y=y: (x + math.cos(w) * u * .42 - math.sin(w) * (v - .5) * .3 * math.sin(PI * (u * .92 + .06)), y + math.sin(w) * u * .42 + math.cos(w) * (v - .5) * .3 * math.sin(PI * (u * .92 + .06)), .26 + .08 * math.sin(u * 3) + .1 * (v - .5) ** 2), ba))
    for a, l in ((-.27, .5), (-.16, .95), (.05, .7), (.2, 1.15), (.28, .4)): x, y = T(a, 2.4 + a); z0 = .1; P.append(rope([(x * .4, -.5 - abs(a), .1), (x * .4, -.45 - abs(a), -.2), (x * .42, -.42 - abs(a), -l)], .035, ch))
    for o in P: o.parent = p
    p.rotation_euler = (1.0, 0, .1); p.location = (0, 0, 3.3); m = mat('#ffb000', .8); t = node(m, 'ShaderNodeTexCoord'); g = node(m, 'ShaderNodeTexGradient', gradient_type='RADIAL'); mm = node(m, 'ShaderNodeMath', operation='PINGPONG'); mm.inputs[1].default_value = .02; m.node_tree.links.new(t.outputs['Object'], g.inputs[0]); m.node_tree.links.new(g.outputs[1], mm.inputs[0]); rr = ramp(m, mm.outputs[0], [(.0098, '#ffcb1a'), (.0102, '#ff9200')]); rr.color_ramp.interpolation = 'CONSTANT'; grid(2, 2, lambda u, v: ((u - .5) * 60, (v - .5) * 60, 0), m, (0, 6, 2), (PI / 2, 0, 0), smooth=False)
    lamp((-4, -5, 7), (0, 0, 1.6), 900, 2, '#fff2dc'); lamp((4, -4, 1), (0, 0, 1.6), 260, 2); world('#ffe0a0', power=.55); return {'S': lambda: camera((0, -9, 1.6), (0, 0, 1.75), 58, 6), 'H': lambda: camera((0, -9, 1.6), (2.0, 0, 1.7), 50, 6)}
def noodle():
    blue = mat('#123a5c', .14, coat=1); inn = mat('#f4e8d0', .2, coat=1); br = mat('#b8601a', .05, sss=.2, coat=1); nd = mat('#ffd98a', .3, sss=.35, coat=.3); egg = mat('#fff6e8', .25, sss=.3); yo = mat('#ff9a1a', .12, sss=.5, coat=.8); grn = mat('#4f9a2a', .4, sss=.2); wd = mat('#1a0a06', .25, coat=1); red = mat('#c8201a', .2, coat=1)
    turned(soft([(0, 0), (.62, 0), (.6, .14), (1.1, .4), (1.55, .95), (1.72, 1.45), (1.76, 1.47), (1.72, 1.5)], 5), blue, n=128); turned([(1.73, 1.49), (1.66, 1.42), (1.5, .95), (1.2, .6)], inn, n=128); ring(1.745, .02, red, (0, 0, 1.49)); turned([(0, 1.2), (1.6, 1.2)], br, n=96)
    for i in range(110): a = R(0, TAU); r0 = R(.1, 1.0); c = (math.cos(a) * r0 * .7, math.sin(a) * r0 * .7); q = R(.25, .62); s = R(0, 6); rope([(c[0] + math.cos(s + k * .55) * q * (1 + .2 * math.sin(k)), c[1] + math.sin(s + k * .55) * q, 1.2 + .1 * math.sin(k * 1.3 + i) + .06) for k in range(11)], .036, nd, 3)
    for k in range(16): x = -.2 + (k % 4) * .075; y = -.1 + (k // 4) * .07; rope([(x, y, 1.2), (x + .02 * math.sin(k), y, 1.9), (x + .05, y + .02, 2.6), (x + .02, y, 3.02), (x + .16, y - .05, 2.9), (x + .2, y - .06, 2.3)], .034, nd, 3)
    for s in (0, .17): rope([(-.35 + s, -.05, 2.92), (2.6 + s, -.3, 3.75)], .04, wd)
    for x, y, r in ((.78, -.75, .5), (.2, -1.02, -.2)): e = ball(.34, egg, (x, y, 1.42), 48, (1, 1.25, .62), rot=(.35, 0, r)); mod(e, 'BOOLEAN') if False else None; ball(.21, yo, (x, y - .06, 1.56), 40, (1, 1.05, .55), rot=(.35, 0, r))
    for i in range(26): a = R(2.2, 4.4); ring(.07, .02, grn, (math.cos(a) * R(.6, 1.2), math.sin(a) * R(.5, 1.0), 1.4), (R(-.4, .4), R(-.4, .4), 0), k=8, n=20)
    for i in range(3): turned(soft([(0, .05), (.28, .05), (.3, 0)], 3), mat('#ffe8ea', .35, sss=.3), (-.85 + i * .22, -.75 - i * .12, 1.42 + i * .03), (.4, .2, i)); ring(.12, .02, mat('#ff6a8a', .35), (-.85 + i * .22, -.76 - i * .12, 1.48 + i * .03), (.4, .2, i), k=8)
    box(1.0, .02, 1.3, mat('#14281a', .4, bump=(12, .4)), (-1.15, .55, 1.75), (.1, -.25, .2), r=.005); moon = mat('#ffe2a0', glow=2.2); ball(3.2, moon, (.0, 9, 4.0), 48, (1, .05, 1)); sweep('#8a1c10', '#c83a18', y=11, rough=.3); lamp((-4, -4, 6), (0, 0, 1.4), 620, 2, '#fff0d8'); panel((4, -1, 3), (0, 0, 1.4), .8, 4, '#ffb070', 8); world('#7a1c10', power=.6); return {'S': lambda: camera((0, -7.2, 4.3), (0, 0, 1.7), 48, 5), 'V': lambda: camera((0, -8.6, 3.6), (0, 0, 2.2), 46, 5)}
def salt():
    m = mat('#18b4c8', .4); t = node(m, 'ShaderNodeTexBrick'); t.offset = 0; L = m.node_tree.links; c = node(m, 'ShaderNodeTexCoord'); L.new(c.outputs['Object'], t.inputs[0]); t.inputs['Color1'].default_value = hexc('#1fc0d4'); t.inputs['Color2'].default_value = hexc('#5ae0e8'); t.inputs['Mortar'].default_value = hexc('#c8fbff'); t.inputs['Scale'].default_value = 2.4; t.inputs['Mortar Size'].default_value = .012; t.inputs['Brick Width'].default_value = .5; t.inputs['Row Height'].default_value = .5; L.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    v = node(m, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = .95; n = node(m, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.3; n.inputs['Distortion'].default_value = .4; mx = node(m, 'ShaderNodeMix', data_type='VECTOR') if False else None; ad = node(m, 'ShaderNodeVectorMath', operation='MULTIPLY_ADD'); ad.inputs[1].default_value = (.9, .9, .9); L.new(n.outputs[1], ad.inputs[0]); L.new(c.outputs['Object'], ad.inputs[2]); L.new(ad.outputs[0], v.inputs['Vector']); rr = ramp(m, v.outputs['Distance'], [(.0, '#e8ffff'), (.05, '#3aa8b8'), (.22, '#000000')], 'Emission Color', .6); void = (mx, rr)
    grid(2, 2, lambda u, v: ((u - .5) * 40, (v - .5) * 40, 0), m, smooth=False); w = mat('#ffffff', .0, glass=1, ior=1.08, bump=(1.1, .3, 2)); grid(2, 2, lambda u, v: ((u - .5) * 40, (v - .5) * 40, 1.0), w).visible_shadow = False
    a, b = mat('#ff3a2a', .3, coat=.6), mat('#ffffff', .3, coat=.6)
    for X, Y, s in ((-1.2, -.9, 1), ): [ring(1.15 * s, .36 * s, (a, b)[k % 2], (X, Y, 1.12), a0=k * TAU / 10, a1=(k + 1) * TAU / 10, n=20, k=28) for k in range(10)]
    ye = mat('#ffd23a', .35, coat=.5); ball(.42, ye, (1.9, .9, 1.25), 48); deck = mat('#f2e6d0', .7, bump=(3, .1)); box(40, 6, 1.4, deck, (0, 6.6, .7), r=.05); ball(.012, a, (0, 0, -3), 6); um = [mat(c, .8) for c in ('#ff5a4a', '#ffffff')]
    for k in range(12): grid(6, 6, lambda u, v, k=k: (3.3 + math.cos((k + u) * TAU / 12) * v * 1.9, 5.0 + math.sin((k + u) * TAU / 12) * v * 1.9, 3.4 - .5 * v * v), um[k % 2])
    lamp((-8, -6, 14), (0, 0, 0), 9000, .6, '#fff4dc'); world('#cfeeff', power=1.2); return {'S': lambda: camera((.2, -.8, 13), (.2, .7, 0), 50), 'H': lambda: camera((1.8, -.6, 13), (1.8, .9, 0), 44)}
def wren():
    fr = mat('#f2f4ee', .18, coat=1); blk = mat('#101312', .5); st = mat('#c8ccce', .16, 1); lea = mat('#6a3a1c', .5); tyre = mat('#0d0f0e', .75); Z = .92
    def wheel(x): ring(.86, .055, tyre, (x, 0, Z), (PI / 2, 0, 0), n=120); ring(.8, .03, fr, (x, 0, Z), (PI / 2, 0, 0), n=120); turned([(0, -.12), (.08, -.12), (.1, 0), (.08, .12), (0, .12)], st, (x, 0, Z), (PI / 2, 0, 0)); [rope([(x + .08 * math.cos(a), (-.07 if i % 2 else .07), Z + .08 * math.sin(a)), (x + .79 * math.cos(a + .12), 0, Z + .79 * math.sin(a + .12))], .005, st, 1) for i in range(28) for a in [i / 28 * TAU]]
    wheel(-1.35); wheel(1.4); s, h, bb = (-.55, 0, 2.05), (.98, 0, 2.15), (-.22, 0, .82)
    for P, r in (([(-.42, 0, 1.55), (.3, 0, 1.82), (1.02, 0, 2.02)], .085), ([bb, (.42, 0, 1.3), (1.02, 0, 1.9)], .1), ([bb, (-.4, 0, 1.45), s, (-.62, 0, 2.3)], .05), ([(1.0, 0, 2.2), (1.12, 0, 1.75), (1.4, 0, Z)], .055)): rope(P, r, fr)
    for y in (-.1, .1): rope([(-.24, y * .6, .84), (-.8, y, .86), (-1.35, y, Z)], .035, fr); rope([(-.42, y * .6, 1.55), (-.9, y, 1.25), (-1.35, y, Z)], .028, fr)
    rope([h, (.98, 0, 2.42)], .035, st); rope([(.72, -.55, 2.42), (.95, -.4, 2.46), (1.0, 0, 2.44), (.95, .4, 2.46), (.72, .55, 2.42)], .03, blk); ball(.3, lea, (-.68, 0, 2.38), 40, (1.05, .42, .28)); ring(.2, .02, st, (-.22, -.16, .82), (PI / 2, 0, 0)); rope([(-.22, -.2, .82), (.0, -.22, .55)], .025, st); box(.22, .12, .04, blk, (.02, -.3, .53)); ball(.07, mat('#ffffff', glow=16), (1.12, 0, 2.2), 24); box(.62, .1, .11, blk, (.42, -.0, 1.2), (0, -.82, 0), r=.04)
    sweep('#3f9a34', '#cdf06a', y=4.5, rough=.55); lamp((-4, -5, 6), (0, 0, 1.2), 800, 2.4); panel((4, -2, 3), (0, 0, 1.2), .8, 4, '#ffffff', 8); world('#d8ff9a', power=.5); return {'H': lambda: camera((-1.2, -8.5, 1.9), (1.0, 0, 1.55), 44, 6), 'S': lambda: camera((-1.6, -8.8, 1.9), (0, 0, 1.35), 52, 6)}
def nightshift():
    wall = mat('#17131c', .55, bump=(5, .4)); wet = mat('#0a0810', .06, bump=(1.3, .35)); grid(2, 2, lambda u, v: ((u - .5) * 60, v * 50 - 10, 0), wet); brick = [mat(c, .7, bump=(8, .5)) for c in ('#2a161c', '#1a1a2a', '#241c14')]
    for s in (-1, 1):
        for i in range(7): box(4, 5, R(9, 16), brick[i % 3], (s * 5.8, i * 5 - 2, 6), r=.05); [box(.05, 1.0, 1.4, mat(random.choice(['#ffb050', '#ffcf80', '#4aa0ff']), glow=R(.6, 4)), (s * 3.78, i * 5 - 3.4 + k * 1.5, 3.6 + q * 2.2), r=0) for k in range(3) for q in range(3) if random.random() < .5]
    for i in range(16): c = random.choice(['#ff2a7a', '#20d8ff', '#ff8a1a', '#b04bff', '#3aff9a']); s = random.choice((-1, 1)); y = R(-1, 26); z = R(2.6, 6.8); w = R(.7, 1.6); rope([(s * 3.6, y, z), (s * 3.6 - s * w, y, z), (s * 3.6 - s * w, y, z + w * 1.4), (s * 3.6, y, z + w * 1.4)], .05, mat(c, glow=22), 3); box(w * .8, .1, w * 1.1, mat(c, glow=2.4), (s * 3.6 - s * w * .5, y + .1, z + w * .7), r=.02)
    figure('suit', (.35, 2.4, 0), PI / 2, 1.15, tint='#0a0a0e'); fog = mat('#7a3aff', glow=.9); void = (wall, fog); lamp((0, 26, 7), (0, 0, 1), 5000, 4, '#ff5a9a'); lamp((-3, 10, 7), (0, 3, 0), 900, 1, '#30c8ff'); world('#0a0414', '#c03a8a', .4); return {'H': lambda: camera((-.3, -6.6, 1.15), (-1.3, 6, 2.6), 28), 'V': lambda: camera((-.2, -6.6, 1.0), (.1, 6, 4.1), 24)}
def paper():
    P = lambda c: mat(c, .95, bump=(40, .25)); 
    def planet(at, r, cs, tilt):
        for i, c in enumerate(cs): h0, h1 = -1 + 2 * i / len(cs), -1 + 2 * (i + 1) / len(cs); turned([(r * (1 + .012 * (i % 2)) * math.sqrt(max(0, 1 - h * h)), r * h) for h in np.linspace(h0, h1, 9)], P(c), at, tilt)
    planet((0, 0, 0), 1.9, ['#e8603a', '#ff8a5a', '#ffb07a', '#ff9a6a', '#ffc89a', '#f07848', '#ff9a6a'], (.3, .35, 0))
    for r, c in ((2.6, '#ffffff'), (2.95, '#ffe0a8'), (3.3, '#7fd0e8')): turned([(r - .14, 0), (r + .14, 0)], P(c), (0, 0, 0), (.32, .38, 0), 128)
    planet((4.4, 2, 1.9), .8, ['#ff5a80', '#ff8aa4', '#ffb4c4'], (.2, -.3, 0)); planet((-3.6, 1, -1.6), .55, ['#3a78d8', '#6aa4f0', '#a4ccff'], (0, .4, 0)); planet((6.6, 4, -1.4), 1.2, ['#2aa890', '#5accb4', '#a4ead8', '#5accb4'], (.3, .3, 0)); planet((-5.6, 3, 1.8), .7, ['#ffd24a', '#ffe48a'], (0, 0, 0))
    for x, y, z, s in ((-3.2, -1, 1.4, 1), (3.0, -1.4, -1.7, 1.1), (6.4, 1, .6, .9), (-6.2, 1, -.6, 1.1), (1.2, 2, 2.9, .9)): [ball(.42 * s, P('#ffffff'), (x + k * .42 * s, y, z + (.16 if k == 1 else 0) * s), 32, (1, .25, 1)) for k in range(3)]
    for i in range(46): x, z = R(-10, 10), R(-4, 4); mesh([(math.cos(a) * (.16 if k % 2 else .06), 0, math.sin(a) * (.16 if k % 2 else .06)) for k in range(10) for a in [k / 10 * TAU]], [tuple(range(10))], P('#fff2b0'), (x, 4.6, z), smooth=False)
    rk = P('#ffffff'); turned(soft([(.0, 0), (.16, .02), (.2, .3), (.14, .62), (0, .85)], 4), rk, (-1.6, -2.4, 1.1), (.0, .9, 0)); grid(2, 2, lambda u, v: ((u - .5) * 60, 5, (v - .5) * 40), P('#8fd8ee')); lamp((-7, -9, 9), (0, 0, 0), 2600, 1.2, '#fff4e0'); world('#dff4ff', power=.65); return {'H': lambda: camera((0, -13, 0), (1.9, 0, 0), 46), 'S': lambda: camera((0, -13, 0), (0, 0, .1), 52), 'W': lambda: camera((0, -13, 0), (0, 0, .25), 25)}
def wildtrack():
    def hill(y, base, amp, c, seed, fogc, k): 
        m = mat(c, .95); L = m.node_tree.links; e = node(m, 'ShaderNodeEmission'); e.inputs[0].default_value = hexc(fogc); e.inputs[1].default_value = 1.0; mx = node(m, 'ShaderNodeMixShader'); mx.inputs[0].default_value = k; L.new(m.node_tree.nodes['Principled BSDF'].outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], m.node_tree.nodes['Material Output'].inputs[0]); f = lambda x, d: base + amp * (1 - abs(noise.fractal(Vector((x / 26 + seed, d * .06 + seed, 0)), 1, 2, 7)) * 1.7) + amp * .3 * noise.noise(Vector((x / 9, seed, d * .1)))
        grid(220, 40, lambda u, v: ((u - .5) * 190, y + v * 24, f((u - .5) * 190, v * 24) * (.25 + .75 * v) if v > 0 else -40), m, smooth=False); return f, m
    hill(130, 4, 40, '#c8685a', 1, '#ffb48a', .78); hill(90, 1, 27, '#a04a5a', 5, '#f08a80', .6); hill(56, -2, 17, '#6a305a', 9, '#c0607a', .38); f, m = hill(26, -3, 9, '#34183e', 14, '#7a3a60', .14); pine = mat('#160a1c', .9)
    for i in range(120): x = R(-40, 40); y = 27 + R(0, 9); z = f(x, y - 26) * (.25 + .75 * (y - 26) / 24); h = R(1.2, 3.0); [turned([(h * .24 * (1 - q * .26), h * (.12 + q * .24)), (0, h * (.12 + q * .24) + h * .4)], pine, (x, y, z), n=7, smooth=False) for q in range(3)]
    rk = mat('#1a0c20', .9); grid(60, 30, lambda u, v: ((u - .5) * 24 - 2, 3 + v * 9, -1.2 + 1.7 * math.exp(-((u - .42) * 5) ** 2) + .4 * noise.noise(Vector((u * 9, v * 5, 0)))), rk, smooth=False); figure('denimA', (-2.6, 7.0, .42), 1.9, .95, tint='#1a0a1a'); ball(9, mat('#fff0c0', glow=5), (24, 168, 56), 48); world('#ff9a5a', '#ffd890', .95); lamp((40, 120, 70), (0, 30, 0), 60000, 8, '#ffb070'); return {'V': lambda: camera((-1.6, -4, 2.2), (.6, 30, 9), 28), 'H': lambda: camera((-1.0, -5, 2.2), (3.0, 30, 7.5), 28), 'S': lambda: camera((-1.6, -4.6, 2.2), (0, 30, 7), 30)}
def dances():
    silk = mat('#c8101c', .32, sss=.12, sheen=.7); g = lambda u, v, s: (2.6 * math.sin(u * 5.2 + s) * (.4 + u) - 1.4 * u, .5 * math.cos(u * 4 + s) + .5 * v * math.sin(u * 9), 1.0 + 3.4 * u + .55 * math.sin(u * 7 + s * 2) + (v - .5) * (.5 + 1.3 * math.sin(PI * u)) + .12 * math.sin(v * 14 + u * 9)); 
    for s, m in ((.2, silk), (2.6, silk)): grid(220, 60, lambda u, v: g(u, v, s), m, (0, .7, -.6))
    figure('leap', (0, 0, 1.05), PI * .06, 1.35); sweep('#1a0206', '#5a0a14', y=6, rough=.35); lamp((-4, -5, 7), (0, 0, 2.2), 1200, 1.2, '#fff0e4'); lamp((4, 3, 5), (0, 0, 2.2), 1100, 1.4, '#ff6a5a'); lamp((-4, 3, 3), (0, 0, 2.2), 500, 1, '#ffb0a0'); world('#2a0408', power=.7); return {'V': lambda: camera((0, -10.5, 1.8), (0, 0, 2.45), 48, 6), 'S': lambda: camera((.2, -9.5, 1.8), (0, 0, 2.15), 48, 6)}
def ferry():
    hull = mat('#d8641e', .4, coat=.3); win = mat('#ffe2a0', glow=7); wh = mat('#e8e4da', .5); sea(mat('#0a1c34', .07, spec=.8), 70, .5, 1.0, (0, 0, 0), 4); O = Vector((1, 20, .2))
    def b(x, y, z, m, at, r=.1): return box(x, y, z, m, O + Vector(at), (0, 0, -.35), r=r)
    c, s = math.cos(-.35), math.sin(-.35); P = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
    b(17, 4.4, 1.8, hull, P(0, 0, .9), .5); b(15.6, 4.2, 1.4, hull, P(0, 0, 2.5)); b(14, 4.0, 1.3, wh, P(0, 0, 3.85)); b(12, 3.6, 1.1, hull, P(0, 0, 5.0)); b(2, 2.4, 1.3, wh, P(5.2, 0, 6.2)); b(2, 2.4, 1.3, wh, P(-5.2, 0, 6.2)); turned([(.7, 0), (.7, 2.4), (.5, 2.4)], mat('#1a1a1c', .5), O + Vector(P(0, 0, 5.4)))
    for k in range(20):
        for z in (2.6, 3.95, 5.1): b(.44, 4.45 if z < 3 else 4.1 if z < 4.5 else 3.7, .62, win, P(-7 + k * .74, 0, z), 0) if abs(-7 + k * .74) < (7.4 if z < 4.5 else 5.6) else None
    moon = mat('#fff4d0', glow=5); ball(9, moon, (14, 210, 74), 48); t = mat('#0a0e1c', .8); picture(t, windows('far', .3, (1, .8, .5), 9), 'Emission Color', 1.4)
    for i in range(60): x = (i - 30) * 5.5 + R(-2, 2); tower(x, 190, R(4, 8), 5, R(6, 20) + 26 * math.exp(-((x + 40) / 22) ** 2) + 16 * math.exp(-((x - 70) / 30) ** 2), t, .02)
    world('#06102c', '#2a4a7a', .7); lamp((30, 60, 50), (0, 20, 0), 26000, 6, '#cfe0ff'); lamp((-14, 4, 8), (0, 20, 3), 900, 2, '#ffd8b0'); return {'V': lambda: camera((-3, -9, 3.0), (3.4, 40, 14), 34), 'S': lambda: camera((-3, -9, 3.0), (2.4, 40, 9), 40), 'H': lambda: camera((-3, -9, 3.0), (6, 40, 8.6), 36)}
def harbor():
    gl = mat('#e8f8ff', .03, glass=1, ior=1.3); rd = mat('#ff2a22', .08, glass=.75, ior=1.3); rock = mat('#0c141e', .6, bump=(2, .8)); sea(mat('#0a2440', .06, spec=.8), 50, .75, 1.1, (0, 0, 0), 7); X, Y = 0, 14; rr = lambda z: 1.05 - .058 * z
    for i in range(6): turned([(rr(z), z) for z in np.linspace(.9 + i * 1.25, .9 + (i + 1) * 1.25, 6)], rd if i % 2 else gl, (X, Y, 0), n=64)
    turned([(.95, 8.4), (.95, 8.55), (.6, 8.55)], mat('#e8ecf0', .2, 1), (X, Y, 0)); turned([(.5, 8.55), (.5, 9.5)], gl, (X, Y, 0)); ball(.28, mat('#fff0c0', glow=110), (X, Y, 9.0), 24); turned([(.62, 9.5), (.1, 10.1), (.06, 10.5), (0, 10.5)], rd, (X, Y, 0)); lamp((X, Y, 4), (X, Y, 0), 700, .4, '#ffd8a0', kind='POINT'); ball(3.2, rock, (X, Y, -.7), 60, (1.5, 1.1, .6), lambda d: 1 + .35 * noise.noise(d * 2.4) + .12 * noise.noise(d * 7))
    for s, l in ((1, 30), (-1, 30)):
        m = mat('#ffe8a8', glow=1); L = m.node_tree.links; t = node(m, 'ShaderNodeTexCoord'); sp = node(m, 'ShaderNodeSeparateXYZ'); L.new(t.outputs['UV'], sp.inputs[0]); r1 = node(m, 'ShaderNodeValToRGB'); r1.color_ramp.elements[0].color = (.5, .5, .5, 1); r1.color_ramp.elements[1].color = (0, 0, 0, 1); L.new(sp.outputs[0], r1.inputs[0]); lw = node(m, 'ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; iv = node(m, 'ShaderNodeMath', operation='SUBTRACT'); iv.inputs[0].default_value = 1; L.new(lw.outputs[1], iv.inputs[1]); mu = node(m, 'ShaderNodeMath', operation='MULTIPLY'); L.new(r1.outputs[0], mu.inputs[0]); L.new(iv.outputs[0], mu.inputs[1]); L.new(mu.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Alpha']); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 2.2
        grid(30, 32, lambda u, v: (X + s * (.3 + u * l), Y - u * 6 + (.25 + u * 4.2) * math.cos(v * TAU), 9.0 + u * 2.4 + (.25 + u * 4.2) * math.sin(v * TAU)), m)
    world('#04122c', '#2a6aa0', .75); lamp((-20, -10, 24), (0, 14, 3), 7000, 5, '#9ac4ff'); return {'S': lambda: camera((0, -9, 2.4), (0, 14, 6.6), 34), 'V': lambda: camera((0, -9, 2.2), (0, 14, 8.2), 32)}
def oka():
    fr = mat('#e0182e', .1, sss=.05, coat=1); ln = mat('#0b1530', .03, .5, coat=1); pl = mat('#ffc21a', .4); sweep('#ffb400', '#ffdf4a', y=5, rough=.5); turned(soft([(0, 0), (1.55, 0), (1.6, .05), (1.6, .75), (1.55, .8), (0, .8)], 3), pl, n=128); turned(soft([(0, 0), (.95, 0), (1.0, .05), (1.0, .55), (.95, .6), (0, .6)], 3), mat('#1c2a5a', .25, coat=.6), (0, .1, .8), n=128); O = (0, -.1, 2.05); p = link(bpy.data.objects.new('p', None)); Q = []
    for s in (-1, 1):
        Q.append(ring(.56, .085, fr, (s * .72, 0, 0), (PI / 2, 0, s * .12), n=96, bend=lambda a, b: 1 + .35 * max(0, math.sin(a)) ** 2)); Q.append(ball(.54, ln, (s * .72, .03, 0), 64, (1, .14, 1), rot=(0, 0, s * .12))); Q.append(rope([(s * 1.27, .05, .22), (s * 1.42, .3, .24), (s * 1.4, 1.3, .2), (s * 1.36, 1.9, -.05), (s * 1.33, 2.1, -.3)], .055, fr))
    Q.append(rope([(-.24, -.03, .12), (0, -.09, .22), (.24, -.03, .12)], .06, fr))
    for q in Q: q.parent = p
    p.location = O; p.rotation_euler = (-.06, 0, .32); panel((-3, -4, 4), (0, 0, 2), 2.4, 2.4, '#ffffff', 6); panel((3.2, -2.6, 2.6), (0, 0, 2), .5, 4, '#ffffff', 10); lamp((2, -4, 6), (0, 0, 1.6), 500, 1.4); world('#ffe27a', power=.55); return {'V': lambda: camera((0, -9.6, 2.7), (0, 0, 1.75), 56, 5), 'S': lambda: camera((-.6, -8, 3.0), (0, .1, 1.55), 56, 5), 'H': lambda: camera((-.8, -7.6, 2.8), (1.5, .1, 1.7), 48, 5)}
def orle():
    figure('coat', (0, 0, 0), -PI / 2 + .25, 1); sweep('#b89c7c', '#e6d8c4', y=3.4, r=1.6); st = mat('#cdb394', .8, bump=(3, .15)); box(1.1, 1.1, .5, st, (1.15, .7, .25), r=.02); box(.8, .8, 1.3, st, (-1.1, 1.0, .65), r=.02); lamp((-3, -3.4, 3.6), (0, 0, 1.2), 260, 1.0, '#fff0dc'); lamp((3, 1.2, 2.4), (0, 0, 1.2), 120, .8, '#ffd8b0'); world('#f0e4d4', power=.35); return {'V': lambda: camera((.3, -3.9, 1.3), (0.02, 0, 1.12), 62, 3.2)}
def copper():
    figure('denimA', (-.35, 0, 0), -PI / 2 + .3, 1); figure('denimB', (.42, .22, 0), -PI / 2 - .35, .95); sweep('#a34a1c', '#d8783a', y=3.2, r=1.6); lamp((-3, -3.4, 3.4), (0, 0, 1.2), 300, 1, '#fff0dc'); lamp((3, 1.6, 2.6), (0, 0, 1.2), 240, .8, '#ffb070'); world('#c86a3a', power=.35); return {'H': lambda: camera((0, -3.6, 1.45), (-.62, 0, 1.28), 50, 2.6), 'V': lambda: camera((0, -4.9, 1.2), (0.02, 0, 1.0), 54, 3)}
def golong():
    tr = mat('#d83a1c', .75, bump=(60, .3)); grid(2, 2, lambda u, v: ((u - .5) * 60, v * 60 - 12, 0), tr); wh = mat('#ffffff', .6)
    for i in range(9): box(60, .06, .004, wh, (0, -1.4 + i * 1.22, .002), r=0)
    figure('runA', (.35, 0, 0), 0, 1); figure('runB', (-1.35, 1.2, 0), 0, 1.04); st = mat('#1a2a4a', .8)
    for i in range(14): box(60, 1, .5, st, (0, 16 + i, .3 + i * .5), r=.02)
    for i in range(420): ball(R(.14, .2), mat(random.choice(['#ffd23a', '#ff5a4a', '#ffffff', '#3a8aff', '#ff9ac0']), .8), (R(-22, 22), 16 + int(R(0, 14)), 0), 8).location.z = 1.1 + R(0, 7)
    world('#e8f23c', '#fff6a0', .8); lamp((-6, -6, 8), (0, 0, 1), 1400, .8, '#fff6e0'); lamp((5, 5, 4), (0, 0, 1), 900, 1, '#ffe08a'); return {'H': lambda: camera((3.6, -4.4, .8), (.1, .4, 1.05), 44, 2.2), 'W': lambda: camera((3.9, -5.2, .9), (.9, .4, 1.12), 23, 2.2), 'S': lambda: camera((3.2, -3.4, .7), (.3, 0, 1.0), 46, 2.2)}
def zest():
    f = lambda k: (lambda x, y: (lambda r, a: (lambda seg, vein: [np.where(r > .97, c[0], np.where(r > .9, c[1], np.where((seg < .055 + .02 / (r + .05)) | (r < .05), c[2], c[3] * (.82 + .25 * vein)))) for c in k])(np.abs((a / TAU * 10) % 1 - .5) * -1 + .5, np.sin(a * 60 + r * 9) * np.sin(r * 34) * .5 + .5))(np.hypot(x - .5, y - .5) * 2, np.arctan2(y - .5, x - .5)))
    P = drawn('or', 768, 768, f(((1, 1, .98, 1), (.45, .9, .86, .48), (.02, .62, .55, .03)))); m = mat('#ff9a1a', .12, sss=.3, coat=.8); picture(m, P); rind = mat('#ff7a0a', .4, sss=.15, bump=(26, .5))
    def slice_(at, r, rot, th=.16): p = grid(96, 10, lambda u, v: (r * v * math.cos(u * TAU), r * v * math.sin(u * TAU), 0), m, at, rot); l = p.data.uv_layers[0].data; [setattr(l[i], 'uv', (.5 + p.data.vertices[v.vertex_index].co.x / r / 2, .5 + p.data.vertices[v.vertex_index].co.y / r / 2)) for i, v in enumerate(p.data.loops)]; q = turned([(r, 0), (r * 1.02, -th * .5), (r, -th), (0, -th)], rind, at, rot, 96); return p, q
    slice_((0, 0, 1.7), 1.25, (1.3, .1, 0), .3); slice_((-1.9, 1.2, 2.7), .9, (1.1, -.5, 0)); slice_((1.95, .9, 1.1), .95, (1.2, .55, 0)); slice_((1.5, 1.6, 3.2), .8, (1.5, .3, 0)); slice_((-1.7, .9, .55), .8, (1.0, -.3, 0)); juice = mat('#ff9a10', .02, glass=.85, ior=1.35); mb = bpy.data.metaballs.new('mb'); mb.resolution = mb.render_resolution = .05; mb.threshold = .35; o = link(bpy.data.objects.new('mb', mb)); mb.materials.append(juice)
    for i in range(190): a = R(0, TAU); q = R(0, 1); e = mb.elements.new(); r = 1.25 + 2.1 * q ** 1.4; e.co = (math.cos(a) * r, .1 + R(-.3, .3), 1.7 + math.sin(a) * r * .9); e.radius = R(.1, .42) * (1 - .6 * q)
    leaf = mat('#2f8a2a', .35, sss=.2)
    for x, z, w in ((-1.0, 3.05, 2.4), (1.1, .35, 5.4), (-2.6, 1.5, 3.2)): grid(16, 8, lambda u, v: (x + math.cos(w) * u * .9 - math.sin(w) * (v - .5) * .5 * math.sin(PI * (u * .94 + .03)), .5 - .3 * math.sin(u * 3), z + math.sin(w) * u * .9 + math.cos(w) * (v - .5) * .5 * math.sin(PI * (u * .94 + .03))), leaf)
    grid(2, 2, lambda u, v: ((u - .5) * 40, 5, (v - .5) * 40), mat('#ff7a1a', .8, glow=.25)); lamp((-4, -5, 6), (0, 0, 1.7), 800, 2); panel((3.6, -2, 3), (0, 0, 1.7), 1, 4, '#ffffff', 7); lamp((0, 4, 2), (0, 0, 1.7), 500, 2, '#ffd080'); world('#ffb04a', power=.6); return {'S': lambda: camera((0, -9, 1.8), (0, 0, 1.55), 50, 6), 'V': lambda: camera((0, -10, 1.8), (0, 0, 1.8), 46, 6)}
SIZE = {'S': (512, 512), 'H': (1024, 512), 'V': (512, 1024), 'W': (2048, 512)}
SCENES = [noctis, pomo, juniper, terrane, bloomwell, overtone, larkspur, scoop, pip, cacao, meridian, starfall, queens, halcyon, kite, orbitel, louder, hudson, flow, fern, pizza, noodle, salt, wren, nightshift, paper, wildtrack, dances, ferry, harbor, oka, orle, copper, golong, zest]
if __name__ == '__main__':
    import time, traceback; out = sys.argv[1]; want = sys.argv[2:]; q = float(os.environ.get('SCALE', '1')); spp = int(os.environ.get('SPP', '32')); os.makedirs(out, exist_ok=True)
    for f in SCENES:
        sel = [w for w in want if w.split('.')[0] == f.__name__]
        if want and not sel: continue
        try:
            t = time.time(); new(); C = f()
            for k, cam in C.items():
                if sel and f.__name__ not in sel and f'{f.__name__}.{k}' not in sel: continue
                p = f'{out}/{f.__name__}.{k}.png'
                if os.path.exists(p) and not want: continue
                cam(); w, h = SIZE[k]; render(p, int(w * q), int(h * q), spp); print('DONE', f.__name__, k, round(time.time() - t), 's', flush=True); t = time.time()
        except Exception: traceback.print_exc(); print('FAILED', f.__name__, flush=True)
