"""Model files (.mdl): all detail levels of one thing, small enough for a web page. src/walk/assets/model.js reads them.

    from model import lod, write, read
    write('car.mdl', [lod(position, index, normal=n, uv=uv, parts=[('paint', 0, 900), ('glass', 900, 120)], bone=(b, 'u8'))], {'name': 'sedan'})

position (n, 3) metres, index (m, 3), parts: name, first triangle, how many. Further attributes: (array, kind) with kind
'f32' as it is, 'q16' sixteen bits between its smallest and largest value (positions, uv), 'i8n' and 'u8n' -1..1 and 0..1 in eight bits, 'u8' and 'u16' whole numbers."""
import gzip, json, struct, sys, numpy as np
KIND = {'q16': (np.uint16, 16), 'i8n': (np.int8, 8), 'u8n': (np.uint8, 8), 'u8': (np.uint8, 8), 'u16': (np.uint16, 16), 'u32': (np.uint32, 32)}

def _squeeze(a, bits):
    """Differences between neighbours, column by column, low bytes before high ones: gzip then finds twice as much."""
    out = []
    for c in range(a.shape[1]):
        v = a[:, c].astype(np.int64); m = 1 << bits; d = (np.diff(v, prepend=0) + m // 2) % m - m // 2; z = (d << 1) ^ (d >> 63)
        out += [((z >> b) & 255).astype(np.uint8).tobytes() for b in range(0, bits, 8)]
    return b''.join(out)

def _spread(b, n, k, bits):
    a = np.frombuffer(b, np.uint8, n * k * bits // 8).reshape(k, bits // 8, n).astype(np.int64); z = sum(a[:, i] << (8 * i) for i in range(bits // 8)); d = (z >> 1) ^ -(z & 1); return np.cumsum(d, 1).T % (1 << bits)

def lod(position, index, normal=None, uv=None, parts=None, **more):
    """One level. Vertices are put in the order in which the triangles use them, unused ones are left out."""
    position = np.asarray(position, float); index = np.asarray(index).reshape(-1, 3); at = {'position': (position, 'q16')}
    if normal is not None: n = np.asarray(normal, float); at['normal'] = (n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)), 'i8n')
    if uv is not None: at['uv'] = (np.asarray(uv, float), 'q16')
    at.update(more); flat = index.ravel(); u, first = np.unique(flat, return_index=True); order = u[np.argsort(first)]; new = np.zeros(len(position), int); new[order] = np.arange(len(order))
    return {'index': new[index], 'parts': [list(p) for p in parts or [('all', 0, len(index))]], 'at': {k: (np.asarray(a)[order].reshape(len(order), -1), t) for k, (a, t) in at.items()}}

def write(path, lods, info=None):
    head, body = {'info': info or {}, 'lods': []}, bytearray()
    def put(b): i = len(body); body.extend(b); return i
    for L in lods:
        n = len(L['at']['position'][0]); wide = n > 65535; l = {'n': n, 'm': len(L['index']), 'parts': [[p, int(a), int(c)] for p, a, c in L['parts']], 'at': []}
        for name, (a, t) in L['at'].items():
            if t in ('i8n', 'u8n') and a.shape[1] == 3: a = np.concatenate([a, np.zeros((n, 1))], 1)  # four bytes a vertex are what graphics cards like
            q = {'a': name, 't': t, 'k': a.shape[1]}
            if t == 'f32': q['i'] = put(b'\0' * (-len(body) % 4)) * 0 + put(a.astype('<f4').tobytes())
            else:
                if t == 'q16': lo, hi = a.min(0), a.max(0); s = np.maximum(hi - lo, 1e-9) / 65535; q['o'], q['s'] = [float(f'{x:.7g}') for x in lo], [float(f'{x:.7g}') for x in s]; a = (a - np.array(q['o'])) / np.array(q['s'])
                elif t == 'i8n': a = np.clip(a, -1, 1) * 127
                elif t == 'u8n': a = np.clip(a, 0, 1) * 255
                T, bits = KIND[t]; r = np.iinfo(T); q['i'] = put(_squeeze(np.clip(np.rint(a), r.min, r.max).astype(np.int64), bits))
            l['at'].append(q)
        l['index'] = {'t': 'u32' if wide else 'u16', 'i': put(_squeeze(L['index'].reshape(-1, 1), 32 if wide else 16))}; head['lods'].append(l)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    raw = b'MDL1' + struct.pack('<I', len(h)) + h + bytes(body); z = gzip.compress(raw, 9, mtime=0); open(path, 'wb').write(z); return len(z)

def read(path):
    raw = gzip.decompress(open(path, 'rb').read()); assert raw[:4] == b'MDL1'; n = struct.unpack('<I', raw[4:8])[0]; head = json.loads(raw[8:8 + n]); B = raw[8 + n:]; out = []
    for l in head['lods']:
        o = {'parts': l['parts'], 'n': l['n']}; bits = 32 if l['index']['t'] == 'u32' else 16; o['index'] = _spread(B[l['index']['i']:], l['m'] * 3, 1, bits).reshape(-1, 3)
        for q in l['at']:
            if q['t'] == 'f32': o[q['a']] = np.frombuffer(B, '<f4', l['n'] * q['k'], q['i']).reshape(-1, q['k']); continue
            T, bits = KIND[q['t']]; a = _spread(B[q['i']:], l['n'], q['k'], bits).astype(T); o[q['a']] = a * np.array(q['s']) + q['o'] if q['t'] == 'q16' else a / (127 if T == np.int8 else 255) if q['t'][-1] == 'n' else a
        out.append(o)
    return head['info'], out

if __name__ == '__main__':  # python model.py file.mdl : what is in it
    i, L = read(sys.argv[1]); print(json.dumps(i)[:600]); [print(f"level {k}: {l['n']} vertices, {len(l['index'])} triangles, {', '.join(f'{p} {c}' for p, _, c in l['parts'])}; {', '.join(a for a in l if a not in ('parts', 'n', 'index'))}; box {l['position'].min(0).round(3)} {l['position'].max(0).round(3)}") for k, l in enumerate(L)]
