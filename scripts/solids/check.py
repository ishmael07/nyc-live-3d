"""Compares baked records with the study's hand-checked ones and with the old city.  Usage: check.py m|x [study folder]
Study: same buildings, same floors, tones from the same source, same edge kinds, tier heights. Old city: nothing without flag 14 or a lidar roof may lose more than 6 m or gain more than 25 % of volume."""
import collections, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from tones_in import TYPES, TJ
def main(a):
    F = footprints(); man = {(int(x), int(y)) for x, y in zip(*(F.b[k][F.b['bin'] // 1000000 == 1] for k in ('tx', 'ty')))}; rec = [r for f in sorted(os.listdir(OWN + 'rec')) if (tuple(map(int, f[:-4].split('_'))) in man) == (a[0] == 'm') for r in pickle.load(open(f'{OWN}rec/{f}', 'rb'))]; by = collections.defaultdict(list); [by[r['bin']].append(r) for r in rec]; log(len(rec), 'buildings,', sum(bool(r['solid']) for r in rec), 'with a solid record,', sum(r['flags'] >> 11 & 1 for r in rec), 'from lidar')
    print('types', collections.Counter(TYPES[r['type']] for r in rec).most_common()); print('walls', collections.Counter(TJ['tones'][r['wall']]['name'] for r in rec).most_common(25)); print('material from', collections.Counter(r['src'] for r in rec)); print('why no lidar', collections.Counter(r['why'] for r in rec if r['why']))
    K = collections.Counter(r['more'] >> 1 & 3 for r in rec if r['flags'] >> 14 & 1); print('keep the old shape (1 famous, 2 stepped, 3 no height)', dict(K)); f = lambda k: sum(r['flags'] >> k & 1 for r in rec); print('shop', f(0), 'fire escape front', f(1), 'rear', f(2), 'glass', f(3), 'vacant', f(4), 'stoop', f(5), 'painted', f(6), 'altered', f(7), 'floors on record', f(10), 'district', f(12), 'landmark', f(13)); print('no old walls', sum(r['more'] & 1 for r in rec), 'names', sum(len(r['names']) for r in rec), 'no front', sum(r['front'] == 0 for r in rec), 'door numbers', sum(r['door'] > 0 for r in rec), 'use', sorted(collections.Counter(r['use'] & 15 for r in rec).items()))
    lose = [(r['bin'], r['city'], r['old'][0], r['Ht']) for r in rec if r['old'] and not r['flags'] >> 14 & 1 and not r['flags'] >> 11 & 1 and r['old'][0] > r['Ht'] + 6]; fat = [(r['bin'], r['old'][2], r['vol']) for r in rec if r['old'] and not r['flags'] >> 14 & 1 and not r['flags'] >> 11 & 1 and r['vol'] > 1.25 * r['old'][2] and r['Ht'] > 9 and r['old'][2] > 100]
    print('without lidar: lower than the old city by more than 6 m', len(lose), lose[:12], '| 25 % more volume', len(fat), fat[:12]); lo = [(r['bin'], r['old'][0], r['Ht']) for r in rec if r['old'] and r['flags'] >> 11 & 1 and not r['flags'] >> 14 & 1 and r['old'][0] > r['Ht'] + 12]; print('with lidar, but 12 m lower than the old city', len(lo), sorted(lo, key=lambda q: q[2] - q[1])[:20])
    for box in 'vm' if len(a) > 1 else '':
        S = json.load(open(f'{a[1]}/buildings/records_{box}.json'))['buildings']; n = fl = ed = et = to = tn_ = 0; miss = []; bad = collections.Counter()
        for s in S:
            c = by.get(int(s['bin'])); m = np.mean(s['rings'][0], 0); c = c and min(c, key=lambda r: np.hypot(*(r['rings'][0].mean(0) - m)))
            if not c: miss.append(s['bin']); continue
            n += 1; fl += c['floors'] == s['floors']
            if c['floors'] != s['floors']: bad[s['floors_from'], s['floors'], c['floors']] += 1
            if (s['material_from'], c['src']) in (('LPC', 3), ('facade filing', 2)): to += 1
            if s['material_from'] in ('LPC', 'facade filing'): tn_ += 1
            mid = [((p + q) / 2, k) for r, k0 in [(r, 0) for r in c['rings']] for p, q, k in zip(r, np.roll(r, -1, 0), c['kind'][sum(len(x) for x in c['rings'][:next(i for i, x in enumerate(c['rings']) if x is r)]):])]; e = 0
            for r in s['rings']:
                r = np.array(r)
                for p, q in zip(r, np.roll(r, -1, 0)):
                    k = s['edges'][e]; e += 1
                    if np.hypot(*(q - p)) < 1.5: continue
                    d, t = min((np.hypot(*(m_ - (p + q) / 2)), k_) for m_, k_ in mid)
                    if d < .3: et += 1; ed += t == k
        print(box, 'buildings', n, 'of', len(S), 'missing', miss[:8], '| floors equal %.1f %%' % (100 * fl / n), '| edge kinds equal %.1f %% of %d' % (100 * ed / max(1, et), et), '| tone from the same record %.1f %%' % (100 * to / max(1, tn_)), '\n   floors that differ', bad.most_common(8))
if __name__ == '__main__': main(sys.argv[1:])
