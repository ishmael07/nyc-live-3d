"""All people of the web page: bakes every look (bake.py), packs their far bodies into one file and writes down who there is.

    python all.py <raw folder> <library> <folder of dressed people> <work folder> [name ...] [--pack] [--again]

raw folder and library as in bake.py; dressed people: one folder each with look.json (scripts/people/wear). Without names everybody whose source is newer than the bake; --pack: no baking.
Written are public/data/walk/people/<look>.*, crowd.mdl + crowd_c.ktx2 (the far bodies of all) and src/walk/people/looks.js (what everybody wears)."""
import glob, json, os, shutil, subprocess, sys, tempfile, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'assets')]
import bake, model
OUT = os.path.join(HERE, '../../public/data/walk/people')

def crowd(names, work, out):
    """crowd.mdl: points and triangles of all far bodies, one part for each look; crowd_c.ktx2: their pictures (256 x 128 each) in the same order"""
    P, N, U, B, F, parts, n, t, pics = [], [], [], [], [], [], 0, 0, []
    for k in names:
        q = np.load(f'{work}/far/{k}.npz'); P.append(q['position']); N.append(q['normal']); U.append(np.clip(q['uv'], 0, 1)); B.append(np.column_stack([q['bones'], np.rint(q['share'] * 255), q['part']])); F.append(q['index'].astype(int) + n); parts.append((k, t, len(q['index']))); n += len(q['position']); t += len(q['index']); v = q['pic']; pics.append(v if v.shape[:2] == (128, 256) else np.asarray([np.asarray(Image.fromarray(v[..., c]).resize((256, 128), Image.BOX)) for c in range(4)]).transpose(1, 2, 0))
    size = model.write(f'{out}/crowd.mdl', [model.lod(np.concatenate(P), np.concatenate(F), normal=np.concatenate(N), uv=np.concatenate(U), parts=parts, b=(np.concatenate(B), 'u8'))], {})
    with tempfile.TemporaryDirectory() as d:
        L = []
        for i, v in enumerate(pics): v = np.concatenate([bake.srgb(np.clip(v[..., :3], 0, 1)), v[..., 3:]], 2); Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype('u1'), 'RGBA').save(f'{d}/{i:03}.png'); L.append(f'{d}/{i:03}.png')
        r = subprocess.run([os.environ.get('KTX', 'ktx'), 'create', '--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb', '--encode', 'basis-lz', '--clevel', '2', '--qlevel', '190', '--generate-mipmap', '--threads', '2', '--layers', str(len(L)), *L, f'{out}/crowd_c.ktx2'], capture_output=True, text=True)
        if r.returncode: raise SystemExit(r.stderr + r.stdout)
    print(len(names), 'far bodies,', t, 'triangles,', n, 'points;', size, 'bytes and', os.path.getsize(f'{out}/crowd_c.ktx2'), 'bytes of pictures')

if __name__ == '__main__':
    crowd(sys.argv[2:], sys.argv[1], sys.argv[1])
