"""The cars that have a file of their own here: makes/<name>.py. bake.py finds them by the name of the file, writes rows/<name>.json, and puts src/walk/cars/table.js together from those.

A file says:   LONG, WIDE, HIGH   measures of the real car in metres (without mirrors)
               build(c)           -> triangles, those that burn (Car.finish); c is the entry in bake.py: it may put into it what it likes
               ENTRY = dict(…)    what bake.py wants to know: plate_at, room, mirror, info, cards … (see entry below for what is there without a word)"""
import os, importlib, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [p for p in (os.path.dirname(HERE),) if p not in sys.path]
LINCOLN = ('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-1.45, -.83, .24, 1.29, .83, 1.40))  # the seats, the dashboard, the steering wheel of a big sedan
LEVELS = [(31000, dict(paint=.45, second=.45, out=2.5, inside=4, tyre=1.6, rim=.9, glass=1, lens=.8, lamp=1.5, mirror=1, under=1.2)), (10500, dict(paint=.6, second=.6, out=2.4, inside=8, tyre=2.2, rim=2, glass=1.2, lens=1.2, lamp=2.2, mirror=1.2, under=1.4))]  # a small number: finer; the paint carries the light, dark plastic does not
NAMES = sorted(f[:-3] for f in os.listdir(HERE) if f.endswith('.py') and not f.startswith('_'))
def entry(name):
    """The entry of a car as models.py has them, made only when it is asked for."""
    from panel import CELLS, join, tinted; import models; m = importlib.import_module('makes.' + name); made = {}
    def make(c):
        r = m.build(c); q, lit, car = r; made['lit'] = lit; c['hang'], c['hubs'] = car.hang, car.hubs; L = [q]
        if c.get('room'): by, size = c['room']; r = models.rooms_of(*c.get('rooms', LINCOLN), (0, 0, 0), tuple(1 / v for v in size)); r.k['P'] = r.P + by; L.append(r)
        if c.get('mirror'): p = c['mirror']; L += [models.wing_mirror((p['at'][0], s * p['at'][1], p['at'][2]), s, **{k: v for k, v in p.items() if k != 'at'}) for s in (1, -1)]
        return join(L)
    e = dict(make=make, lights=lambda c: made['lit'], lift=0, wide=m.WIDE, atlas=[dict(cells=CELLS), 'T_Interior_Lincoln'], logos=[(.030, .855, .068, .935, 1), (.266, .485, .312, .524, 1)], belt=1.1, levels=LEVELS, info=dict(privacy=.5, day=1, amber=0),
        slots={'paint': 'paint', 'second': 'second', 'glass': 'glass', 'lens': 'lens', 'cells': 0, 'under': 'under', 'own_paint': 'paint', 'own_dark': 0, 'own_black': 0, 'own_mirror': 'mirror', 'M_Interior_Lincoln': 1, 'mirror': 'mirror'}); e.update(m.ENTRY); return e
class Entries(dict):
    """The cars of models.py and those of makes/ in one."""
    def __missing__(s, n):
        if n not in NAMES: raise KeyError(n)
        s[n] = entry(n); return s[n]
CAR_OF = lambda name: {**entry(name), 'name': name}
