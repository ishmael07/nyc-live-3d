"""The two skeletons (men, women) that all people of the Rocketbox library share, put into the frame of the walk mode (x forward, y left, z up, metres) for somebody 1.78 m tall,
and how they hang together with the rest pose of the movement engine (src/walk/people/rig.js: arms 22.5 degrees off the body, legs straight down, feet forward).
    python skeleton.py <man.npz> <woman.npz>      (made by raw.py)      writes src/walk/people/bones.js and scripts/people/bones.json"""
import json, os, re, sys, numpy as np

TALL, BROW = 1.78, 0.115                                                       # stature; from the eyes to the top of the head
AXES = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]])                          # from the file (looks along -y, left hand at +x) to ours
S, C = np.sin(np.pi / 8), np.cos(np.pi / 8)
FINGERS = [f'Finger{k}{j}' for k in range(5) for j in ('', 1, 2)]              # thumb, index, middle, ring, little; three joints each
BONES = [('pelvis', 'Pelvis', None), ('spine', 'Spine', 0), ('chest', 'Spine2', 19), ('neck', 'Neck', 2), ('head', 'Head', 3), ('armL', 'L UpperArm', 20), ('foreL', 'L Forearm', 5), ('handL', 'L Hand', 6), ('armR', 'R UpperArm', 21), ('foreR', 'R Forearm', 8), ('handR', 'R Hand', 9),
         ('thighL', 'L Thigh', 0), ('shinL', 'L Calf', 11), ('footL', 'L Foot', 12), ('toeL', 'L Toe0', 13), ('thighR', 'R Thigh', 0), ('shinR', 'R Calf', 15), ('footR', 'R Foot', 16), ('toeR', 'R Toe0', 17), ('back', 'Spine1', 1), ('clavL', 'L Clavicle', 2), ('clavR', 'R Clavicle', 2)]
for side, hand, at in (('L', 7, 22), ('R', 10, 37)):
    BONES += [(f"{['thumb', 'index', 'middle', 'ring', 'little'][k // 3]}{k % 3 + 1}{side}", f'{side} {n}', hand if k % 3 == 0 else at + k - 1) for k, n in enumerate(FINGERS)]
NAMES = [b[0] for b in BONES]; FILE = {b[1]: i for i, b in enumerate(BONES)}; UP = [-1 if b[2] is None else b[2] for b in BONES]
cols = lambda x, y: np.stack([x, y, np.cross(x, y)], 1)

def rest_frame(name):
    """Axes of a bone of the library (x along it, z the hinge) in the rest pose of the engine; None: stays as in the file."""
    m = -1 if name.endswith('R') else 1; a = np.array([0, S * m, -C])
    if name[:3] == 'arm' or name[:4] == 'fore': return cols(a, np.array([-1.0, 0, 0]))
    if name[:4] == 'hand': return cols(a, np.array([0, -C * m, -S]))
    if name[:5] in ('thigh', 'shinL', 'shinR') or name[:4] == 'foot': return cols(np.array([0, 0, -1.0]), np.array([1.0, 0, 0]))
    if name[:3] == 'toe': return cols(np.array([1.0, 0, 0]), np.array([0, 0, 1.0]))
    return None

def bare(names): return [re.sub(r'^Bip\d+ ?', '', str(n)) for n in names]

def build(path):
    """scale: from the file to 1.78 m; J: joints in the bind pose; C: turns from the rest pose into the bind pose; O: joints in the rest pose."""
    q = np.load(path); b = bare(q['bones']); at = {n: i for i, n in enumerate(b)}; k = TALL / ((q['J'][at['REye']][2] + q['J'][at['LEye']][2]) / 2 + BROW); J0 = q['J'] @ AXES.T * k; R0 = np.einsum('ij,bjk->bik', AXES, q['R'])
    J = np.array([J0[at[n]] for _, n, _ in BONES]); R = np.array([R0[at[n]] for _, n, _ in BONES]); d = (J[13] + J[17]) / 2 - (J[11] + J[15]) / 2; lean = np.arctan2(-d[0], -d[2])  # women stand with the hips pushed forward: the whole body is turned until the legs hang straight down
    turn = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); T, half = turn(lean), turn(lean / 2); K, O = np.zeros((len(BONES), 3, 3)), np.zeros((len(BONES), 3)); order = [0, 1, 19, 2, 3, 4, 20, 21] + [i for i in range(5, len(BONES)) if i not in (19, 20, 21)]
    for i in order:
        f = rest_frame(NAMES[i]); p = UP[i]; K[i] = R[i] @ f.T if f is not None else (K[7 if i < 37 else 10] if i >= 22 else np.eye(3) if i == 4 else half.T if i == 3 else T.T) # the eyes stay level
        if p < 0: O[i] = J[i]; continue
        O[i] = O[p] + K[p].T @ (J[i] - J[p])
    O[:, 2] += J[13, 2] - O[13, 2]                                             # soles on the ground
    return {'scale': k, 'J': J, 'C': K, 'O': O, 'lean': np.degrees(lean)}

if __name__ == '__main__':
    M, F = build(sys.argv[1]), build(sys.argv[2]); r = lambda a, n=5: [round(float(v), n) + 0.0 for v in np.asarray(a).ravel()]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
    data = {k: {'scale': round(float(b['scale']), 6), 'J': r(b['J'], 4), 'C': r(b['C']), 'O': r(b['O'], 4)} for k, b in (('m', M), ('f', F))}
    json.dump({'names': NAMES, 'file': [b[1] for b in BONES], 'parent': UP, **data}, open(os.path.join(root, 'scripts/people/bones.json'), 'w'))
    with open(os.path.join(root, 'src/walk/people/bones.js'), 'w') as f:
        f.write('// Made by scripts/people/skeleton.py, do not edit. The two skeletons (men, women) of the people in public/data/walk/people: x forward, y left, z up, metres, for somebody 1.78 m tall.\n')
        f.write('// The first 19 bones are those of rig.js; then the middle of the back, both collar bones and 15 finger bones a hand (thumb, index, middle, ring, little finger, three joints each).\n')
        f.write(f'export const NAMES = {json.dumps(NAMES)};\n/** The bone each one hangs on. In rig.js the arms hang on the chest; the collar bones stand in between. */\nexport const PARENT = {json.dumps(UP)};\nexport const COUNT = {len(NAMES)};\n')
        f.write('/** J: joints in the bind pose, the pose the meshes are stored in. O: joints in the rest pose of rig.js (arms 22.5 degrees off the body, legs straight down, feet forward, fingers as they are in the bind pose).\n')
        f.write(' * C: 3 x 3 by rows, the turn from the rest pose into the bind pose. A point p of the mesh that hangs on bone b goes to  A(b) * (O + transpose(C) * (p - J)),  where A(b) is what rig.js works out for a point of the rest pose. */\n')
        f.write(f"export const BUILD = {{\n  m: {json.dumps({k: data['m'][k] for k in 'JOC'})},\n  f: {json.dumps({k: data['f'][k] for k in 'JOC'})},\n}};\n")
    for n, b in (('men', M), ('women', F)):
        print(n, 'scale', round(b['scale'], 4), 'lean', round(b['lean'], 2)); [print(f'  {NAMES[i]:8s} bind {b["J"][i].round(3).tolist()} rest {b["O"][i].round(3).tolist()}') for i in list(range(23))]
