"""What the weather in Central Park really was, day by day, small enough to travel with the program: src/walk/days.js.

NOAA, Global Historical Climatology Network daily (public domain): USW00094728 New York City Central Park, and USW00014732 LaGuardia for the days on which the park has no wind.
https://registry.opendata.aws/noaa-ghcn/ . Usage: python3 scripts/18_weather.py [first day, 20250101] [folder with the two csv files]
Run it again now and then: a day later than the last one kept shows the weather of the same date a year (or more) before.
"""
import base64, collections, csv, datetime as D, io, os, sys, urllib.request
first = sys.argv[1] if len(sys.argv) > 1 else '20250101'
where = sys.argv[2] if len(sys.argv) > 2 else ''
def read(s):
    p = os.path.join(where, s + '.csv')
    text = open(p) if where and os.path.exists(p) else io.TextIOWrapper(urllib.request.urlopen('https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/%s.csv' % s))
    out = collections.defaultdict(dict)
    for r in csv.reader(text):
        if len(r) > 5 and r[1].isdigit() and r[1] >= first and not r[5]: out[r[1]][r[2]] = int(r[3])
    return out
P, L = read('USW00094728'), read('USW00014732')
day, end, rows, last = D.datetime.strptime(first, '%Y%m%d').date(), D.datetime.strptime(max(k for k, v in P.items() if 'TMAX' in v), '%Y%m%d').date(), bytearray(), None
byte = lambda v: max(0, min(255, int(round(v))))
while day <= end:
    k = day.strftime('%Y%m%d'); p, l = P.get(k, {}), L.get(k, {}); a = lambda n, f=1, d=0: p[n] if n in p else l[n] * f if n in l else d
    if 'TMAX' not in p and 'TMAX' not in l: rows += bytes(last)
    else:
        # half degrees from -40 C | tenths of a millimetre, two bytes | half centimetres | centimetres | tenths of m/s | fifths of m/s | tens of degrees | fog 1, thunder 2, haze 4, ice or sleet 8 | damp of the air, %
        rain = a('PRCP'); last = [byte(a('TMAX') / 5 + 80), byte(a('TMIN') / 5 + 80), rain & 255, rain >> 8, byte(a('SNOW') / 5), byte(a('SNWD') / 10), byte(a('AWND', .55, 25)), byte(a('WSF5', .8, 90) / 2), byte(a('WDF2', 1, 290) / 10),
            ('WT01' in p or 'WT02' in p) | ('WT03' in p) << 1 | ('WT08' in p) << 2 | ('WT04' in p or 'WT06' in p) << 3, byte(a('RHAV', 1, 60))]; rows += bytes(last)
    day += D.timedelta(1)
f = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src/walk/days.js')
open(f, 'w').write("// Central Park, day by day, as measured (NOAA GHCN-Daily, public domain). Made by scripts/18_weather.py, read by climate.js. Eleven bytes a day: highest and lowest temperature, rain, new snow, snow lying, wind, gust, where from, fog and thunder, damp.\nexport const FIRST = '%s-%s-%s', BYTES = 11, DAYS = '%s';\n" % (first[:4], first[4:6], first[6:], base64.b64encode(bytes(rows)).decode()))
print(len(rows) // 11, 'days to', end, len(rows), 'bytes')
