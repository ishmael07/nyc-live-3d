"""All people of the web page: bakes every look (bake.py), packs their far bodies into one file and writes down who there is.

    python all.py <raw folder> <library> <folder of dressed people> <work folder> [name ...] [--pack] [--again] [--list]

raw folder and library as in bake.py; dressed people: one folder each with look.json (scripts/people/wear). Without names everybody whose source is newer than the bake; --again: these names in any case; --list: only says who would be baked; --pack: no baking.
Written are public/data/walk/people/<look>.*, crowd.mdl + crowd_c.ktx2 (the far bodies of all), looks.json and src/walk/people/looks.js (what everybody wears)."""
import glob, gzip, json, os, shutil, struct, subprocess, sys, tempfile, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'assets')]
import bake, model
ROOT = os.path.join(HERE, '..', '..'); OUT = os.path.join(ROOT, 'public/data/walk/people'); LIST = os.path.join(ROOT, 'src/walk/people/looks.js')

# ---------------------------------------------------------------- the people of the library as they are
# top, legs, shoes, hair | what else he has: name or name=value | who goes about like that (cast.js draws by place and hour) | months: w winter, m spring and autumn, s summer | how many of him there should be
WHO = {
    'Female_Adult_01': ('shirt jeans sneaker tail', '', 'young home', 's', 1), 'Female_Adult_02': ('sweater skirt dress tail', '', 'office home', 'm', 0.8), 'Female_Adult_04': ('jacket slacks boot short', '', 'home', 'wm', 0.6), 'Female_Adult_05': ('blazer jeans dress bob', '', 'office rich', 'm', 1), 'Female_Adult_06': ('shirt slacks dress', 'hat=hijab long', 'faith', 'wms', 0.5),
    'Female_Adult_07': ('blazer jeans boot bun', '', 'office home', 'wm', 0.5), 'Female_Adult_08': ('tee jeans sneaker long', '', 'young tour', 's', 1), 'Female_Adult_09': ('sweater slacks dress bun', 'long loose', 'home old', 'wm', 0.4), 'Female_Adult_10': ('coat skirt dress', 'hat=hijab long', 'faith', 'ms', 0.25),
    'Female_Adult_11': ('sweater skirt boot bun', '', 'young rich', 'm', 1), 'Female_Adult_12': ('hoodie shorts sneaker long', '', 'young', 'ms', 0.8), 'Female_Adult_13': ('shirt jeans dress short', '', 'home office', 'ms', 0.7), 'Female_Adult_14': ('sweater jeans sneaker short', 'loose', 'home', 'm', 1),
    'Female_Adult_15': ('shirt skirt boot long', '', 'office rich', 'ms', 1), 'Female_Adult_17': ('tee jeans sneaker bun', '', 'young home', 's', 1), 'Female_Party_02': ('tee skirt dress curly', '', 'young rich', 's', 0.8), 'Sports_Female_02': ('tee sweat sneaker tail', '', 'sport', 's', 0.5),
    'Male_Adult_01': ('shirt shorts sneaker short', '', 'tour home', 's', 1), 'Male_Adult_02': ('sweater slacks dress short', '', 'home office', 'm', 1), 'Male_Adult_03': ('blazer slacks dress short', 'old', 'old office', 'wm', 0.4), 'Male_Adult_04': ('jacket slacks sneaker afro', 'open hood', 'young', 'wm', 1),
    'Male_Adult_05': ('sweater slacks boot short', 'beard old', 'home old', 'm', 0.8), 'Male_Adult_06': ('shirt jeans boot curly', '', 'home', 'm', 1), 'Male_Adult_07': ('blazer jeans dress short', '', 'office rich', 'wm', 0.5), 'Male_Adult_08': ('shirt slacks dress short', '', 'office', 'ms', 1),
    'Male_Adult_09': ('tee jeans sneaker tail', '', 'young', 's', 1), 'Male_Adult_10': ('jacket sweat sneaker short', '', 'sport young', 'wm', 0.5), 'Male_Adult_11': ('shirt jeans sneaker short', '', 'home', 's', 1), 'Male_Adult_12': ('jacket jeans sneaker crop', 'open', 'young', 'wm', 0.7),
    'Male_Adult_13': ('sweater jeans sneaker crop', 'old', 'old home', 'm', 0.6), 'Male_Adult_14': ('shirt slacks dress bald', 'old', 'old home', 'ms', 0.7), 'Male_Adult_15': ('shirt slacks dress short', 'long beard hat=kufi', 'faith', 'ms', 0.4), 'Male_Adult_16': ('tee jeans sneaker short', '', 'tour young', 's', 1),
    'Male_Adult_17': ('jacket jeans sneaker short', 'beard', 'home tour', 'wm', 0.8), 'Male_Adult_18': ('hoodie slacks sneaker crop', 'hood=2', 'young', 'wm', 1), 'Male_Adult_20': ('hoodie jeans sneaker short', '', 'young home', 'wm', 1),
    'Business_Female_01': ('blazer slacks dress bun', '', 'office', 'ms', 1), 'Business_Female_02': ('blazer slacks dress bob', 'old glasses', 'office rich', 'wm', 0.3), 'Business_Female_04': ('blazer slacks dress bun', '', 'office', 'ms', 1), 'Business_Male_01': ('blazer slacks dress short', '', 'office', 'wms', 0.5), 'Business_Male_02': ('blazer slacks dress short', '', 'office rich', 'm', 1), 'Business_Male_04': ('shirt slacks dress bald', '', 'office', 'ms', 0.8),
    'Business_Male_06': ('shirt slacks dress short', '', 'office', 'ms', 1), 'Delivery_Male_01': ('shirt jeans boot short', 'hat=beanie beard', 'home young', 'wm', 0.8), 'Wood_Male_01': ('shirt jeans boot short', 'hat=cap', 'work home', 'ms', 0.7), 'Sports_Male_04': ('tee shorts sneaker crop', '', 'sport', 's', 0.5),
    'Construction_Male_07': ('jacket jeans boot short', 'hat=hard gloves', 'work', 'wms', 0.3), 'Construction_Female_01': ('jacket jeans boot tail', 'hat=hard gloves', 'work', 'wms', 0.2),
    # on duty: only when a part of the game asks for them (play/law/uniform.js)
    'Police_Male_03': ('jacket slacks dress crop', 'hat=cap', '', 'wms', 0), 'Security_Female_01': ('jacket slacks boot bun', 'hat=cap', '', 'wms', 0), 'Fire_Male_06': ('coat slacks boot crop', 'hat=helmet gloves', '', 'wms', 0), 'Medical_Male_04': ('shirt slacks sneaker short', '', '', 'wms', 0), 'Medical_Female_01': ('shirt skirt dress bun', '', '', 'wms', 0),
}
# what the makers of the dressed people call a cloth, and what it is on our side for some of them: a parka is woven, an abaya is smooth
CLOTH = {'parka': {'coat': 'shell'}, 'hijab': {}}

def kind(t):
    """Who goes about in such winter clothes."""
    top, k = t.get('top'), []
    if t.get('old'): k.append('old')
    if t.get('hat') == 'hijab': return 'faith'
    if top == 'coat': k += ['office', 'rich'] if t.get('shoes') == 'dress' or t.get('leather') else ['office', 'home']
    if top in ('puffer', 'parka'): k += ['young', 'home', 'tour'] if t.get('bag') == 'backpack' or t.get('phones') else ['home', 'tour']
    if top in ('jacket', 'hoodie'): k += ['young', 'home']
    if t.get('hat') == 'hard' or t.get('vest'): k = ['work']
    return ' '.join(dict.fromkeys(k)) or 'home'

def entry(name, dressed):
    """One line of looks.js from the tags and from what the bake has measured."""
    b = open(f'{OUT}/{name}.mdl', 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; info = json.loads(b[8:8 + struct.unpack('<I', b[4:8])[0]])['info']; hexed = lambda c: '#' + ''.join(f'{int(round(float(v) * 255)):02x}' for v in np.clip(bake.srgb(np.array(c, 'f4')), 0, 1)); e = {'id': name, 'file': name, 'build': info['build'], 'base': info['base']}
    if name in WHO:
        a, more, k, season, share = WHO[name]; a = a.split() + ['']; t = dict(zip(('top', 'bottom', 'shoes', 'hair'), a)); t['female'] = 1 if info['build'] == 'f' else 0
        for m in more.split(): x, _, v = m.partition('='); t[x] = (int(v) if v.isdigit() else v) if v else 1
    else:
        L = json.load(open(f'{dressed}/{name}/look.json')); t = dict(L['tags']); t['hair'] = t.get('hair') or 'short'; k = L.get('kind') or kind(t); k = ' '.join(k) if isinstance(k, list) else k; season = ''.join(sorted({{'winter': 'w', 'mild': 'm', 'spring': 'm', 'autumn': 'm', 'summer': 's'}.get(s, 'w') for s in L.get('season', ['winter'])})); share = L.get('share', 0 if t.get('duty') or t.get('who') else 1)
        if 'w' in season and t.get('top') in ('coat', 'jacket', 'hoodie', 'bomber') and not t.get('scarf') and not t.get('gloves'): season += 'm'
        if L.get('tint'): e['tint'] = L['tint']
        if L.get('name'): e['name'] = L['name']
    if t.get('top') == 'parka': e['cloth'] = {'coat': 'fleece' if t.get('duty') == 'santa' else 'shell'}
    if t.get('hat') == 'hijab': e['cloth'] = {'coat': 'suit', 'top': 'suit', 'bottom': 'suit'}
    e.update({x: (1 if v is True else v) for x, v in t.items() if v}); e.update(kind=k, season=season, share=share, mean={p: hexed(c) for p, c in info['tone'].items()}, plain={p: round(v, 2) for p, v in info.get('plain', {}).items() if v < 0.8}, kb=round(sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/{name}.mdl') + glob.glob(f'{OUT}/{name}_*.ktx2')) / 1024)); return e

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
    A = [a for a in sys.argv[1:] if not a.startswith('--')]; raw, lib, dressed, work = A[:4]; names = A[4:]; O = {a for a in sys.argv[1:] if a.startswith('--')}; os.makedirs(OUT, exist_ok=True); os.makedirs(f'{work}/far', exist_ok=True)
    source = lambda n: [f'{dressed}/{n}/person.npz', f'{dressed}/{n}/look.json'] if os.path.isdir(f'{dressed}/{n}') else [f'{raw}/{n}.npz']; made = lambda n: os.path.getmtime(f'{work}/{n}.mdl') if os.path.exists(f'{work}/{n}.mdl') and os.path.exists(f'{work}/far/{n}.npz') else 0; old = lambda n: made(n) < max(os.path.getmtime(f) for f in source(n))
    everybody = list(WHO) + sorted(os.path.basename(os.path.dirname(f)) for f in glob.glob(f'{dressed}/*/look.json')); todo = names if '--again' in O else [n for n in names or everybody if old(n)]
    if '--list' in O: print(' '.join(todo)); raise SystemExit
    if '--pack' not in O:
        for n in todo: subprocess.run([sys.executable, f'{HERE}/bake.py', raw, dressed + '/' + n if os.path.isdir(f'{dressed}/{n}') else lib, n, work], check=True)
    there = [n for n in everybody if made(n)]; keep = {f'{n}{x}' for n in there for x in ('.mdl', '_c.ktx2', '_n.ktx2', '_c.s.ktx2', '_n.s.ktx2')} | {'crowd.mdl', 'crowd_c.ktx2', 'weave.ktx2', 'looks.json'}
    for n in there:
        for x in ('.mdl', '_c.ktx2', '_n.ktx2', '_c.s.ktx2', '_n.s.ktx2'):
            a, b = f'{work}/{n}{x}', f'{OUT}/{n}{x}'
            if not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(a): shutil.copyfile(a, b)
    for f in os.listdir(OUT):
        if f not in keep and not f.startswith('moves') and f.split('.')[0].removesuffix('_c').removesuffix('_n') not in there and f.endswith(('.mdl', '.ktx2')): os.remove(f'{OUT}/{f}')
    if os.path.exists(f'{work}/weave.ktx2'): shutil.copyfile(f'{work}/weave.ktx2', f'{OUT}/weave.ktx2')
    crowd(there, work, OUT); L = [entry(n, dressed) for n in there]; line = lambda e: json.dumps(e, separators=(',', ':'))
    open(f'{OUT}/looks.json', 'w').write('[\n' + ',\n'.join(map(line, L)) + '\n]\n')
    open(LIST, 'w').write("// Who there is: written by scripts/people/all.py, not by hand. One line for each baked body: what it wears (tags the game asks for), who goes about like that, in which months, how often, the main colour of each part, how much of a part has it (left out: nearly all), and other colours it comes in.\nexport const LOOKS = [\n" + ',\n'.join('  ' + line(e) for e in L) + ',\n];\n')
    print(len(L), 'looks,', round(sum(e['kb'] for e in L) / 1024, 1), 'MB; the biggest', sorted((e['kb'], e['id']) for e in L)[-3:])
