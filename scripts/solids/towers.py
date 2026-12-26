"""Towers finished since 2017 whose height is published: figures of architects, owners and the press, the same as in the map view (OpenStreetMap). Only plain numbers are used: height, steps, colour.
Key: house number and street in the spelling of fetch.street(). h: height in metres; steps: from below (top, share of the outline's length, of its width, shift along, shift across); wall: tone of public/data/walk/tones.json; type: of the same file.
Without steps the tower takes the pieces of the map view, else the rule of newer.py."""
TOWERS = {
    (217, 'W 57 ST'): dict(name='Central Park Tower, 1,550 ft', h=472.4, wall=42, type='GLS', lot=True, steps=[(38, 1, 1, 0, 0), (95, .74, .86, 0, 0), (330, .56, .7, .04, 0), (449, .5, .62, .04, 0), (472.4, .42, .5, .04, 0)]),
    (430, 'E 58 ST'): dict(name='Sutton Tower, 847 ft', h=258.2, wall=16, type='GLS', steps=[(24, 1, 1, 0, 0), (120, .94, .92, 0, 0), (190, .9, .86, 0, 0), (246, .84, .8, 0, 0), (258.2, .6, .6, 0, 0)]),
    (30, 'E 29 ST'): dict(name='Rose Hill, 639 ft', h=194.8, wall=3, type='NYB'),
    (42, 'TRINITY PL'): dict(name='77 Greenwich, 500 ft', h=152.4, wall=41, type='GLS'),
    (1558, '3 AVE'): dict(name='180 East 88th, 524 ft', h=159.7, wall=10, type='NYB'),
}
LOWER = {(520, 'W 28 ST')}      # 11 floors by its architect's own page, the list says 25: the outline of the city is right
