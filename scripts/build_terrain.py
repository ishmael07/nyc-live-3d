#!/usr/bin/env python3
"""Ground height above sea level for New York, as one small PNG (public/data/map/terrain.png, terrain.json).
Only used in "Real city" mode, whose photographed city has real hills. Source: Terrain Tiles on AWS (USGS 3DEP and others)."""
import io, json, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
Z = 12; W, S, E, N = -74.27, 40.48, -73.68, 40.93
n = 2 ** Z
tx = lambda g: (g + 180) / 360 * n
ty = lambda a: (1 - math.asinh(math.tan(math.radians(a))) / math.pi) / 2 * n
x0, x1, y0, y1 = int(tx(W)), int(tx(E)), int(ty(N)), int(ty(S))
def get(q):
    x, y = q
    b = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=40).read()
    a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(float)
    return x, y, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
H = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
with ThreadPoolExecutor(6) as p:
    for x, y, h in p.map(get, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
        H[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = h
H = np.clip(H, 0, 127.5)  # half-metre steps
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'map')
Image.fromarray(np.round(H * 2).astype('uint8'), 'L').save(out + '/terrain.png', optimize=True)
json.dump(dict(z=Z, x=x0, y=y0, w=H.shape[1], h=H.shape[0], step=0.5), open(out + '/terrain.json', 'w'))
at = lambda g, a: H[int((ty(a) - y0) * 256), int((tx(g) - x0) * 256)]
print(H.shape, os.path.getsize(out + '/terrain.png') // 1024, 'KB', 'Times Sq', at(-73.9857, 40.758), 'Washington Hts 181 St', at(-73.9379, 40.8517), 'Battery', at(-74.0141, 40.7033), 'Todt Hill', at(-74.111, 40.601))
