"""Makes the spoken announcements with an open text-to-speech model (Kokoro 82M, Apache 2.0; generic voices, no real announcer).
Like the real system, sentences are put together from short clips. Usage: build_voice.py MODEL_DIR [part/of] ; needs sherpa-onnx, numpy, ffmpeg."""
import sys, os, re, json, subprocess, collections, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from say_names import say
OUT = 'public/audio/voice'; d = sys.argv[1].rstrip('/') + '/'
k, of = map(int, (sys.argv[2] if len(sys.argv) > 2 else '0/1').split('/'))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower().replace('’', '').replace("'", '')).strip('-')
sub = json.load(open('public/data/subway.json')); bus = json.load(open('public/data/bus.json'))
TRAIN, DOOR, PLAT, COND, BUS = 3, 16, 9, 14, 2
J = {}
names = sorted({s['n'] for s in sub['stops'].values()}); dirs = sorted({x for s in sub['stops'].values() for x in s['dl'].values()})
letters = {'A': 'A', 'FX': 'F', '6X': 'six', '7X': 'seven', 'SI': 'Staten Island Railway', 'GS': 'S', 'FS': 'S', 'H': 'S'}
num = {'1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven'}
def rt(r): return letters.get(r) or num.get(r) or r
def bound(x):
    x = x.replace('Franklin Av', 'Franklin Avenue').replace('Uptown & Queens', 'uptown and Queens')
    return x if re.search(r'(town|bound)$', x) else ('Queens' if x == 'Jamaica' else x) + ' bound'
for v, g in ((TRAIN, 't'), (COND, 'c')):
    for n in names: J[f'{g}/{slug(n)}'] = (v, say(n) + '.')
for g, v in (('t', TRAIN), ('p', PLAT)):
    for x in dirs: J[f'{g}/to-{slug(x)}'] = (v, ('an ' if x[0] in 'AEIOU' and x != 'Uptown & Queens' and g else 'a ') + bound(x))
    for r in sub['routes']:
        q = rt(r)
        J[f'{g}/r-{r}'] = (v, q + (' shuttle train' if r in ('GS', 'FS', 'H') else ' train'))
        for w in ('local', 'express'): J[f'{g}/r-{r}-{w}'] = (v, f'{q} {w} train')
        J[f'{g}/x-{r}'] = (v, q + ',')
J['t/next'] = (TRAIN, 'The next stop is,'); J['t/this'] = (TRAIN, 'This is,'); J['t/transfer'] = (TRAIN, 'Transfer is available to the,'); J['t/and'] = (TRAIN, 'and,'); J['t/trains'] = (TRAIN, 'trains.'); J['t/train'] = (TRAIN, 'train.')
J['t/last'] = (TRAIN, 'This is the last stop on this train. Everyone, please leave the train. Thank you for riding with M T A New York City Transit.')
J['t/moment'] = (TRAIN, 'We are being held momentarily by the train dispatcher. Please be patient.')
J['d/clear'] = (DOOR, 'Stand clear of the closing doors, please.')
J['c/this'] = (COND, 'This is,'); J['c/next'] = (COND, 'is next.'); J['c/clear'] = (COND, 'Stand clear of the closing doors.')
J['p/there'] = (PLAT, 'There is'); J['p/coming'] = (PLAT, 'approaching the station. Please stand away from the platform edge.'); J['p/nextis'] = (PLAT, 'The next'); J['p/arriving'] = (PLAT, 'is now arriving. Please stand away from the platform edge.')
J['p/say'] = (PLAT, 'If you see something, say something.'); 
for i, s in enumerate(['one stop away.', 'two stops away.', 'three stops away.']): J[f'p/away-{i + 1}'] = (PLAT, 'is now ' + s)
J['b/next'] = (BUS, 'Next stop,'); J['b/at'] = (BUS, 'and'); J['b/request'] = (BUS, 'Stop requested.')
c = collections.Counter(p.strip() for s in bus['stops'] for p in re.split(r'/', s[1])); parts = sorted(p for p, m in c.items() if m >= 4 and p)
for p in parts: J[f'b/{slug(p)}'] = (BUS, say(p) + ('.' if len(p) > 3 else ''))
if k == 0:
    os.makedirs(OUT, exist_ok=True); json.dump(sorted({slug(p) for p in parts}), open(OUT + '/bus.json', 'w'), separators=(',', ':')); print(len(J), 'clips,', len(parts), 'streets')
# words the model's dictionary lacks: local pronunciations written out here, everything else sounded out by espeak-ng
LOCAL = {k: ' '.join(v.replace(' ', '')) for k, v in dict(houston='hˈWstən', schermerhorn='skˈɜɹməɹhˌɔɹn', kosciuszko='kˌɑskiˈʌskO', dyckman='dˈIkmən', dyre='dˈIəɹ', wyck='wˈɪk', gowanus='ɡəwˈɑnəs', cortelyou='kˈɔɹtəljˌu', nostrand='nˈOstɹənd', dekalb='dəkˈælb', wyckoff='wˈIkˌɔf', buhre='bjˈʊɹi',
  zerega='zəɹˈiɡə', mosholu='məʃˈOlu', nereid='nˈɪɹiɪd', hoyt='hˈYt', bleecker='blˈikəɹ', rego='ɹˈiɡO', sutphin='sˈʌtfɪn', siclen='sˈɪklən', tremont='tɹˈimɑnt', lorimer='lˈɔɹɪməɹ', pelham='pˈɛləm', hewes='hjˈuz', throop='tɹˈup', delancey='dəlˈænsi', cortlandt='kˈɔɹtlənd', junius='ʤˈuniəs', halsey='hˈɔlzi', chauncey='ʧˈɔnsi', huguenot='hjˈuɡənˌɑt',
  hylan='hˈIlən', canarsie='kənˈɑɹsi', gravesend='ɡɹˌAvzˈɛnd', bogart='bˈOɡɑɹt', driggs='dɹˈɪɡz', remsen='ɹˈɛmzən', joralemon='ʤəɹˈælɪmən', nevins='nˈɛvɪnz', dongan='dˈɑŋɡən', utrecht='jˈutɹɛkt', stillwell='stˈɪlwˌɛl', hostos='ˈOstOs', pitkin='pˈɪtkɪn').items()}
E2K = [('t^ʃ', 'ʧ'), ('d^ʒ', 'ʤ'), ('e^ɪ', 'A'), ('a^ɪ', 'I'), ('a^ʊ', 'W'), ('o^ʊ', 'O'), ('ɔ^ɪ', 'Y'), ('ɜː', 'ɜɹ'), ('ɚ', 'əɹ'), ('r', 'ɹ'), ('ʲ', ''), ('ː', ''), ('^', ''), ('ɐ', 'ə'), ('ᵻ', 'ɪ'), ('o', 'ɔ'), ('̩', '')]
have = {l.split(' ', 1)[0] for l in open(d + 'lexicon-us-en.txt')}; need = sorted({w.lower() for _, t in J.values() for w in re.findall(r"[A-Za-z']+", t)} - have - set(LOCAL))
import espeakng_loader; from phonemizer.backend.espeak.wrapper import EspeakWrapper; EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path()); from phonemizer.backend import EspeakBackend
def k2(p):
    for a, b in E2K: p = p.replace(a, b)
    return ' '.join(p.replace(' ', '').replace('ɹɹ', 'ɹ'))
extra = dict(zip(need, map(k2, EspeakBackend('en-us', with_stress=True, tie='^').phonemize(need)))); lex = f'/tmp/lexicon-{k}.txt'
with open(lex, 'w') as f: f.write(''.join(l for l in open(d + 'lexicon-us-en.txt') if l.split(' ', 1)[0] not in LOCAL) + ''.join(f'{w} {p}\n' for w, p in {**extra, **LOCAL}.items()))
if k == 0: print(len(need), 'sounded out:', list(extra.items())[:60])
import sherpa_onnx as so
T = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d + 'model.onnx', voices=d + 'voices.bin', tokens=d + 'tokens.txt', lexicon=lex, data_dir=d + 'espeak-ng-data'), num_threads=1), max_num_sentences=1))
for i, (f, (v, text)) in enumerate(sorted(J.items())):
    o = f'{OUT}/{f}.mp3'
    if i % of != k or os.path.exists(o): continue
    a = T.generate(text, sid=v, speed=1.0 if v != COND else 1.12); x = np.array(a.samples, dtype=np.float32)
    if not len(x): print('EMPTY', f, text); continue
    e = np.convolve(np.abs(x), np.ones(240) / 240, 'same'); q = np.nonzero(e > 0.006)[0]
    if not len(q): print('EMPTY', f, text); continue
    x = x[max(0, q[0] - 480): q[-1] + 1200]; n = len(x) // 480 or 1; rms = np.sqrt(np.mean(x[: n * 480].reshape(n, -1) ** 2, 1)); x = x * (0.12 / np.sqrt(np.mean(rms[rms > 0.02] ** 2) if (rms > 0.02).any() else 0.1)); x = np.tanh(x * 0.95)
    os.makedirs(os.path.dirname(o), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', o], input=x.astype(np.float32).tobytes(), check=True)
print('done', k)
