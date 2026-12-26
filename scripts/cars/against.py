"""Our finished car beside the photographs it was measured on, from the same places.

    pyv/bin/python scripts/cars/photo.py sheet <name> out.jpg [level, -1: not baked yet] [paint r/g/b] [photo photo …]

One row for each photo: the photo, ours through the same lens, and the photo with the outline of ours in yellow. If marks.py says OUTLINE = {photo: [(u, v), …]} (the edge of the real car against what is behind it, a few dozen points put there
by eye), that line is drawn in blue, and how far ours is from it is measured in centimetres. Photos are chosen by SHOTS = [photo, …] in marks.py, or all of them."""
from photo import *; import sheet as S; import model
DEST = os.path.join(HERE, '../../public/data/walk/cars')
def shape(name, c, level=0, k=1.):
    """Where ours lies on the photo: a mask; how many pixels a metre is there."""
    if level < 0: import look; P = look.raw(name)['P']; I = np.arange(len(P) * 3).reshape(-1, 3); P = P.reshape(-1, 3)
    else: J, L = model.read(f'{DEST}/{name}.mdl'); L = L[level]; P = np.asarray(L['position'], float); I = np.asarray(L['index']).reshape(-1, 3); part = np.asarray(L['kit'])[I[:, 0], 0].astype(int) % 32; I = I[~np.isin(part, [16, 8, 9])]
    q = c(P) * k; w, h = int(c.size[0] * k), int(c.size[1] * k); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); [d.polygon([tuple(p) for p in t], fill=255) for t in q[I].round(2)]; return np.asarray(im) > 0
def sheet(name, out, level='0', paint='.09/.11/.14', *photos):
    M = {}; exec(open(f'{REF}/{name}/marks.py').read(), M); J = json.load(open(f'{REF}/{name}/cameras.json')); shots = photos or M.get('SHOTS') or list(J); from scipy.ndimage import distance_transform_edt, binary_dilation, binary_erosion; rows = []; W = int(os.environ.get('WIDE', 620))
    for p in shots:
        c = camera(name, p); im = Image.open(find(name, p)).convert('RGB'); w, h = c.size; mask = shape(name, c, int(level)); ys, xs = np.where(mask); a, b = max(0, xs.min() - 40), min(w, xs.max() + 40); e = int((b - a) * .62); m = (ys.min() + ys.max()) // 2; y0 = max(0, min(h - e, m - e // 2)); y1 = min(h, y0 + e); fov = 2 * np.degrees(np.arctan(w / 2 / c.f)); eye = c.e; look = c.e + c.R[2] * 5
        tint = tuple(map(float, paint.split('/'))); size = (w // 2 * 2, h // 2 * 2); ours = Image.fromarray(S.draw(name, int(level), [(eye, look)], tint, W=size[0], H=size[1], fov=fov, spp=int(os.environ.get('SPP', 2)))[0] if int(level) >= 0 else __import__('look').render(__import__('look').raw(name), [(eye, look, fov, size)], tint)[0]); roll = np.degrees(np.arcsin(-c.R[0][2])) ; ours = ours.rotate(-roll, Image.BILINEAR); over = im.copy(); edge = mask & ~binary_erosion(mask, iterations=2); o = np.asarray(over).copy(); o[edge] = (255, 225, 0); over = Image.fromarray(o); g = ImageDraw.Draw(over); text = ''
        line = next((v for k, v in M.get('OUTLINE', {}).items() if k.startswith(p) or p.startswith(k)), None)
        if line:
            g.line([tuple(q) for q in line], fill=(0, 190, 255), width=2); L = np.array(line, float); t = np.concatenate([np.linspace(a_, b_, max(2, int(np.hypot(*(b_ - a_)) / 6)), endpoint=False) for a_, b_ in zip(L[:-1], L[1:])]); D = distance_transform_edt(~edge); i = np.clip(t.round().astype(int), 0, [w - 1, h - 1]); far = float(np.linalg.norm(c.e - [0, 0, .7])); cm = D[i[:, 1], i[:, 0]] / c.f * far * 100; text = f'outline: {np.median(cm):.1f} cm in the middle, {np.quantile(cm, .9):.1f} for nine of ten, {cm.max():.1f} at most (at {t[np.argmax(cm)].round().tolist()})'; print(f'{p}: {text}'); worst = t[np.argmax(cm)]; g.ellipse([*(worst - 9), *(worst + 9)], outline=(255, 0, 0), width=3)
        row = [q.crop((a, y0, b, y1)).resize((W, int(W * (y1 - y0) / (b - a))), Image.LANCZOS) for q in (im, ours, over)]; r = Image.new('RGB', (W * 3, row[0].height)); [r.paste(q, (i * W, 0)) for i, q in enumerate(row)]; ImageDraw.Draw(r).text((W * 2 + 6, 6), text, fill=(0, 0, 0)); rows.append(r)
    A = Image.new('RGB', (W * 3, sum(r.height for r in rows))); y = 0
    for r in rows: A.paste(r, (0, y)); y += r.height
    A.save(out, quality=88)
