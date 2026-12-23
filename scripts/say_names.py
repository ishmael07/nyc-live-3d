"""How station and street names are said aloud. Used by build_voice.py."""
import re
ONES = 'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split()
CARD = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
def ordinal(n):
    if n >= 100: h = CARD[n // 100] + ' hundred'; return h + ' ' + ordinal(n % 100) if n % 100 else h + 'th'
    if n < 20: return ONES[n]
    return TENS[n // 10][:-1] + 'ieth' if n % 10 == 0 else TENS[n // 10] + ' ' + ONES[n % 10]
W = dict(St='Street', Av='Avenue', Ave='Avenue', Avs='Avenues', Sts='Streets', Sq='Square', Pkwy='Parkway', Blvd='Boulevard', Bl='Boulevard', Rd='Road', Pl='Place', Hts='Heights', Ctr='Center', Dr='Drive', Ln='Lane',
  Tpke='Turnpike', Hwy='Highway', Pk='Park', Mt='Mount', Ft='Fort', Wash='Washington', Expwy='Expressway', Ter='Terrace', Ct='Court', Cres='Crescent', Plz='Plaza', Sta='Station', Terr='Terrace', Hosp='Hospital', Br='Bridge', Cir='Circle', Bwy='Broadway', Jr='Junior', Dwy='Driveway', Exwy='Expressway', Expy='Expressway', Opp='opposite', Pky='Parkway', Conc='Concourse', Rte='Route')
SAY = [(r'\bJFK\b', 'J F K'), (r'\b[Ff]dr\b|\bFDR\b', 'F D R'), (r'\bNYU\b', 'N Y U'), (r'\bWTC\b', 'World Trade Center'), (r'\bNY\b', 'New York'), (r'\bMLK\b', 'Martin Luther King'), (r'\bLIRR\b', 'L I R R'), (r'\bSI\b', 'Staten Island'), (r'\bLGA\b', 'LaGuardia Airport'), (r'\bDeKalb\b', 'Dekalb'), (r'\bAirtrain\b|\bAirTrain\b', 'Air Train')]
def say(n):
    n = n.replace('–', '-')
    n = re.sub(r'^(\d+)-(\d+) Sts', lambda m: f'{ordinal(int(m[1]))} to {ordinal(int(m[2]))} Streets', n)
    n = re.sub(r"\bSt(?=\.? (Mary|George|Lawrence|Ann|Nicholas|John|Mark|Felix|James|Paul|Marks|Raymond|Peter|Theresa|Ouen|Edward|Albans|Joseph|Jude|Luke|Johns|Lucas|Francis)\b)", 'Saint', n)
    n = re.sub(r'^W (?=\d)|(?<=[ -])W (?=\d)', 'West ', n); n = re.sub(r'^E (?=\d)|(?<=[ -])E (?=\d)', 'East ', n)
    n = re.sub(r'\bE (?=[A-Z][a-z]+\b)', 'East ', n) if not re.search(r'(Av|Avenue) E\b', n) else n
    n = re.sub(r'\b(N|S|W) (?=[A-Z][a-z]+\b)', lambda m: {'N': 'North ', 'S': 'South ', 'W': 'West '}[m[1]], n) if not re.search(r'(Av|Avenue) [NSW]\b', n) else n
    n = re.sub(r'\b(\d+)(?:st|nd|rd|th)?\b(?! ?(Hall|Bus|WTC|World))', lambda m: ordinal(int(m[1])), n)
    n = re.sub(r'\s*\(([^)]*)\)', r', \1', n); n = re.sub(r'\s*[-/]\s*', ', ', n)
    n = ' '.join(W.get(w.rstrip(',.'), w.rstrip(',.')) + (',' if w.endswith(',') else '') for w in n.split())
    for a, b in SAY: n = re.sub(a, b, n)
    return n
if __name__ == '__main__':
    import json
    print(' | '.join(sorted({say(s['n']) for s in json.load(open('public/data/subway.json'))['stops'].values()})))

