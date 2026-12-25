# Fetching the scans, and turning the baked layers into KTX2 files, two parts per quality level.
import os, json, hashlib, subprocess, numpy as np
from PIL import Image
from tex import save
PARTS = [[0, 1, 2, 3, 7, 8, 9], [4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17]]  # the same table as src/walk/mat/parts.js
HERE = os.path.dirname(os.path.abspath(__file__))
def fetch(d, ktx, names=None):  # all scans, or only these
    os.makedirs(d, exist_ok=True); L = json.load(open(os.path.join(HERE, 'scans.json')))['files']; L = L if names is None else {n: L[n] for n in names}; ok = lambda f, h: os.path.exists(f) and hashlib.sha256(open(f, 'rb').read()).hexdigest() == h
    miss = [(n, x) for n, x in L.items() if not ok(os.path.join(d, n), x['sha256'])]
    if miss: subprocess.run(['curl', '-s', '-f', '--retry', '3', '--parallel', '--parallel-max', '4', '-K', '-'], input='\n'.join(f'url="{x["url"]}"\noutput="{os.path.join(d, n)}"\n' for n, x in miss).encode())
    bad = [n for n, x in miss if not ok(os.path.join(d, n), x['sha256'])]
    if bad: raise SystemExit(f'could not fetch, or changed on the server: {bad}')
    for n in L:
        if n.endswith('.ktx2') and not os.path.exists(os.path.join(d, n[:-5] + '.png')): exe, env = tool(ktx); subprocess.run([exe, 'extract', '--transcode', 'rgba8', os.path.join(d, n), os.path.join(d, n[:-5] + '.png')], check=False, env=env, stderr=subprocess.DEVNULL)
def tool(ktx): return (os.path.join(ktx, 'bin/ktx'), dict(os.environ, LD_LIBRARY_PATH=os.path.join(ktx, 'lib'))) if ktx else ('ktx', None)
def half(a): s = a.shape[0] // 2; return a.reshape(s, 2, s, 2, -1).mean((1, 3))
def keep(w, i, a, n):
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); un = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)
    a2 = half(np.concatenate([lin(a[..., :3]), a[..., 3:]], -1)); save(f'{w}/a1024_{i:02d}.png', a); save(f'{w}/a512_{i:02d}.png', np.concatenate([un(a2[..., :3]), a2[..., 3:]], -1)); save(f'{w}/n512_{i:02d}.png', half(n)); save(f'{w}/n1024_{i:02d}.png', n)
def encode(w, p, ktx, out):
    os.makedirs(out, exist_ok=True); exe, env = tool(ktx); com = ['--generate-mipmap', '--threads', '2', '--layers', str(len(PARTS[p]))]
    S, U = ['--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb'], ['--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear']
    etc, uas = lambda q: ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', str(q)], ['--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', '2', '--zstd', '18']
    for name, src, args in ((f'a{p}.high', 'a1024', S + etc(200)), (f'n{p}.high', 'n512', U + uas), (f'a{p}.low', 'a512', S + etc(200)), (f'n{p}.low', 'n512', U + ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '255', '--max-endpoints', '16128', '--max-selectors', '16128'])):
        f = f'{out}/{name}.ktx2'; subprocess.run([exe, 'create', *args[:4], *com, *args[4:], *[f'{w}/{src}_{i:02d}.png' for i in PARTS[p]], f], check=True, env=env); print(name, os.path.getsize(f), 'bytes', flush=True)
