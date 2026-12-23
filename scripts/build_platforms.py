#!/usr/bin/env python3
"""Writes public/data/platforms.json: how the platforms and tracks of each station lie, the colour its columns are painted and the colours of its tilework.
Read from the station articles of the English Wikipedia (CC BY-SA 4.0; facts only, no text is kept).
usage: python3 scripts/build_platforms.py CACHE_DIR   (CACHE_DIR/list.json: article titles; CACHE_DIR/p/<md5 of the title>.html: the pages)"""
import json, os, re, sys, hashlib, collections, urllib.request
from bs4 import BeautifulSoup
W = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
COL = {k: v for k, v in [q.rsplit(' ', 1) for q in '''dark blue 1f3a66;light blue 7fb0d4;navy blue 1f2f55;sky blue 7db7dc;slate blue 55708c;pale blue a4c4d8;teal blue 2a7286;royal blue 2b4a9c;blue-green 2c7a74;blue green 2c7a74;dark green 1f4d38;light green 8cbc86;hunter green 1f4f38;forest green 24563a;lime green 86b83e;pale green a9c8a4;olive green 6d7340;mint green a0cdb2;emerald green 1f7a52;dark red 7a1f22;brick red 94402f;maroon 5c1f26;burgundy 6e1f2e;crimson a01c30;scarlet c0243a;salmon e39a80;coral de7a62;pink dd9aa6;dark yellow cc9a22;pale yellow e6d68e;golden yellow e0ad2c;mustard yellow d1a02c;yellow e2b92a;gold cd9c3a;golden cd9c3a;gamboge d9991c;orange-yellow eda63a;orange df7e2c;red-orange d0532c;red b02a2c;light brown 9a7450;dark brown 46301f;sienna brown 7d4526;brown 6d4a2e;tan c0a47a;buff d6bd8c;beige d3c4a0;cream eae0c4;ivory ece5d0;peach eab691;lavender a093c4;lilac b59cc4;violet 5d4688;purple 61407e;indigo 3b3f7c;mauve 9a7088;turquoise 34969a;teal 23716f;aqua 6bb5b8;cyan 58a8bc;grey 8d9093;gray 8d9093;silver b4b8bb;black 1b1c1f;white eceae2;blue 2d5589;green 2f6d49;yellowish d9bf62;bronze 8a6a3c;copper b06b3e;rust 9c4f2c;terracotta b4623e'''.split(';')]}
COL = dict(sorted(COL.items(), key=lambda q: -len(q[0]))); CR = '(?:' + '|'.join(map(re.escape, COL)) + ')'
cols = lambda s: [m[0].lower() for m in re.finditer(r'\b' + CR + r'\b', s, re.I)]
WORDS = dict(zip('First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth'.split(), '1 2 3 4 5 6 7 8 9 10'.split()))
def key(n):
    n = re.sub(r' station.*', '', n); n = re.sub(r'\b(' + '|'.join(WORDS) + r')\b', lambda m: WORDS[m[1]], n); n = re.sub(r'(\d+)(st|nd|rd|th)\b', r'\1', n)
    n = re.sub(r'\b(Streets?|Sts?|Avenues?|Avs?|Boulevard|Blvd|Parkway|Pkwy|Road|Rd|Square|Sq|Place|Pl|Heights|Hts|Center|Ctr|the|Drive|Terminal|Beach|Island)\b\.?', '', n); return set(re.findall(r'[a-z0-9]+', n.lower()))
def num(s, w):
    n = 0
    for m in re.finditer(r'(\d+)((?: \w+(?:-\w+)*){0,4}?) ' + w + r' platforms?( \([^)]*(?:abandon|closed|unused|disused|not in)[^)]*\))?', s): n += 0 if m[3] or re.search('abandon|unused|closed', m[2]) else int(m[1])
    return n
st = json.load(urllib.request.urlopen('https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000', timeout=60)); names = [(s['gtfs_stop_id'], key(s['stop_name']), s['division'], key(s['line']), s['structure']) for s in st]
out, used, miss = {}, {}, []
for t in json.load(open(f'{W}/list.json')):
    f = f"{W}/p/{hashlib.md5(t.replace(' ', '_').encode()).hexdigest()}.html"
    if 'station' not in t or not os.path.exists(f): continue
    s = BeautifulSoup(open(f, errors='ignore').read(), 'html.parser'); T = key(t); par = re.search(r'\((.*?)\)', t); boxes = []
    for ib in s.find_all('table', class_='infobox'):
        d = {}
        for r in ib.find_all('tr'):
            h, v = r.find('th', recursive=False), r.find('td', recursive=False)
            if h and v: d.setdefault(h.get_text(' ', strip=True), v.get_text(' ', strip=True))
        if 'Platforms' in d and 'Line' in d: boxes.append(d)
    # the paragraphs about each platform, under the heading that names its line when an article covers several
    sec, texts = '', collections.defaultdict(str)
    for e in s.find_all(['h2', 'h3', 'h4', 'p', 'li']):
        if e.name[0] == 'h': sec = e.get_text(' ', strip=True)
        else: texts[sec] += ' ' + re.sub(r'\[ ?\w+ ?\]', '', re.sub(r'\s+', ' ', e.get_text(' ')))
    for d in boxes:
        L = key(d['Line']); best = None
        for i, n, div, ln, struct in names:
            a = len(n & T) / max(1, len(n | T)); b = len(ln & L) / max(1, len(ln)); q = a + 0.7 * b + (0.3 if div in d['Line'] else 0)
            if a >= 0.3 and (b > 0 or len(boxes) == 1 and a > 0.8) and (best is None or q > best[0]): best = (q, i, struct)
        if not best: miss.append((t, d['Line'])); continue
        i = best[1]
        if i in used and used[i][0] >= best[0]: continue
        p = d['Platforms']; tr = re.match(r'\D*(\d+)', d.get('Tracks', '')); o = {'t': int(tr[1]) if tr else 0, 'i': num(p, 'island'), 's': num(p, 'side')}
        if re.search(r'level|stacked|split|bi-level', p + d.get('Tracks', '')): o['v'] = 1
        lw = L - {'line', 'irt', 'bmt', 'ind', 'platforms', 'platform'}
        body = ' '.join(v for k, v in texts.items() if len(boxes) == 1 or key(k) & lw)
        sent = [x for x in re.findall(r'[^.]+\.', body)]
        for x in sent:
            m = re.search(r'\b(' + CR + r')\b(?:[- ]painted)?(?: \w+)?(?: \([^)]*\))?(?: (?:I-beam|H-beam|steel|tiled|concrete|square|round|rectangular|metal|cast-iron|platform|support|mezzanine|and))*[- ]*columns', x, re.I) or re.search(r'columns\b[^.,;]{0,60}?\b(?:are|were|is)?\s*(?:painted|colored|coloured|are)\b[^.,;]{0,24}?\b(' + CR + r')\b', x, re.I)
            if m and 'windscreen' not in x and 'canop' not in x: o['c'] = '#' + COL[m[1].lower()]; o['ct'] = 1 if re.search('tiled', m[0]) else 0; break
        if re.search(r'(columnless|column-less|no columns|does not have columns|do not have columns)', body): o['ct'] = 2
        if best[2] == 'Subway':
            til = [x for x in sent if re.search(r'trim ?-?line|tile band|tablets?|frieze|mosaic', x) and not re.search(r'artwork|Arts|artist|installed in|street stair', x)]; tx = ' '.join(til)
            m = re.search(r'\bon (?:an? |the )?(?:\w+ )?(' + CR + r')\b[^.]{0,20}?background', tx, re.I); n = re.search(r'\b(' + CR + r')\b(?: \w+)?(?: \w+)? (?:lettering|letters|numbering|numerals)', tx, re.I)
            b = re.search(r'((?:\b\w+[ -,]*){1,5}) borders?\b', tx); tl = next((x for x in til if re.search('trim ?-?line|tile band|frieze', x)), ''); band = cols(re.split(r'\bwith\b', tl)[0]) or cols(tl)
            bg = COL.get(m[1].lower()) if m else None; bd = [COL[c] for c in cols(b[1])] if b else []; bn = [COL[c] for c in band if c != 'white']
            if bg or bn: o['w'] = ['#' + (bn[0] if bn else bg), '#' + (bd[0] if bd else bn[1] if len(bn) > 1 else (bg or bn[0])), '#' + (COL[n[1].lower()] if n else 'eceae2'), '#' + (bg or bn[0])]
        used[i] = best; out[i] = o
json.dump(out, open(os.path.join(ROOT, 'public/data/platforms.json'), 'w'), separators=(',', ':'))
sub = {n[0] for n in names if n[4] == 'Subway'}
print(len(out), 'stations,', len(sub & set(out)), 'of', len(sub), 'underground;', 'columns', sum('c' in o or o.get('ct') == 2 for i, o in out.items() if i in sub), 'tiles', sum('w' in o for o in out.values()), 'missed', miss[:12]); print(collections.Counter((o['t'], o['i'], o['s'], o.get('v', 0)) for i, o in out.items() if i in sub).most_common(30))
