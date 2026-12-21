#!/usr/bin/env python3
"""NYC map pipeline, step 4: SDF glyph ranges for MapLibre labels, from the Inter typeface (SIL OFL 1.1).
Usage: python3 4_glyphs.py [folder with Inter-*.otf]   (default /usr/share/fonts/opentype/inter)"""
import os, sys
import freetype as ft, numpy as np
from scipy.ndimage import distance_transform_edt as edt
SRC = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/opentype/inter'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'fonts')
FONTS = {'Inter Medium': 'Inter-Medium.otf', 'Inter Bold': 'Inter-Bold.otf', 'Inter Italic': 'Inter-MediumItalic.otf'}
RANGES = [0, 256, 512, 768, 7680, 8192, 8448]
SIZE, SS, BUF, RAD = 24, 8, 3, 8

def vi(n):
    b = b''
    while True:
        if n < 128: return b + bytes([n])
        b += bytes([n & 127 | 128]); n >>= 7
def fld(no, v):
    if isinstance(v, int): return vi(no << 3) + vi(v)
    if isinstance(v, str): v = v.encode()
    return vi(no << 3 | 2) + vi(len(v)) + v
zz = lambda n: (n << 1) ^ (n >> 31)

def glyph(face, cp):
    face.set_pixel_sizes(0, SIZE); face.load_char(chr(cp), ft.FT_LOAD_NO_HINTING); adv = round(face.glyph.linearHoriAdvance / 65536)
    face.set_pixel_sizes(0, SIZE * SS); face.load_char(chr(cp), ft.FT_LOAD_RENDER | ft.FT_LOAD_NO_HINTING); s = face.glyph; b = s.bitmap
    if not b.width: return fld(1, cp) + fld(3, 0) + fld(4, 0) + fld(5, 0) + fld(6, 0) + fld(7, adv)
    im = np.array(b.buffer, np.uint8).reshape(b.rows, b.pitch)[:, :b.width] > 127
    l, t = int(np.floor(s.bitmap_left / SS)), int(np.ceil(s.bitmap_top / SS))
    w = int(np.ceil((s.bitmap_left + b.width) / SS)) - l; h = t - int(np.floor((s.bitmap_top - b.rows) / SS))
    W, H = (w + 2 * BUF) * SS, (h + 2 * BUF) * SS
    C = np.zeros((H, W), bool); x0 = BUF * SS + s.bitmap_left - l * SS; y0 = BUF * SS + t * SS - s.bitmap_top
    C[y0:y0 + b.rows, x0:x0 + b.width] = im
    d = np.where(C, .5 - edt(C), edt(~C) - .5) / SS
    d = d.reshape(H // SS, SS, W // SS, SS)[:, SS // 2 - 1:SS // 2 + 1, :, SS // 2 - 1:SS // 2 + 1].mean((1, 3))
    px = np.clip(np.round(255 - 255 * (d / RAD + .25)), 0, 255).astype(np.uint8)
    return fld(1, cp) + fld(2, px.tobytes()) + fld(3, w) + fld(4, h) + fld(5, zz(l)) + fld(6, zz(t - 26)) + fld(7, adv)

for stack, f in FONTS.items():
    face = ft.Face(os.path.join(SRC, f)); os.makedirs(f'{OUT}/{stack}', exist_ok=True)
    for r in RANGES:
        g = b''.join(fld(3, glyph(face, c)) for c in range(r, r + 256) if c >= 32 and face.get_char_index(c))
        open(f'{OUT}/{stack}/{r}-{r+255}.pbf', 'wb').write(fld(1, fld(1, stack) + fld(2, f'{r}-{r+255}') + g))
open(f'{OUT}/README.txt', 'w').write('Glyphs generated from Inter (c) The Inter Project Authors, https://github.com/rsms/inter, SIL Open Font License 1.1.\n')
