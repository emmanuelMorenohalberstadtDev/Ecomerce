"""Builds src/app/layout/brand-backdrop/atlas-data.ts from Natural Earth 1:10m (public domain).

Usage: python build-atlas.py <folder with the ne_10m_*.geojson files> <output .ts>
Source: https://github.com/nvkelso/natural-earth-vector (geojson/), files
admin_1_states_provinces, rivers_lake_centerlines, lakes and populated_places_simple.

Every map is projected (Mercator) onto a GRID x GRID square and written as SVG path strings.
Shared borders are stored once, so neighbouring states never draw a doubled line.
"""
import json
import math
import sys
from collections import defaultdict

GRID = 4096
SRC, OUT = sys.argv[1:3]

# Places Natural Earth omits: (name, lon, lat).
EXTRA = {
    'germany': [('Halberstadt', 11.047, 51.896)],
    'cordoba': [('Jesús María', -64.094, -30.981), ('Cosquín', -64.466, -31.245),
                ('Cruz del Eje', -64.808, -30.726), ('Villa Gral. Belgrano', -64.556, -31.978),
                ('Laboulaye', -63.391, -34.127), ('Deán Funes', -64.350, -30.420),
                ('Marcos Juárez', -62.105, -32.698)],
}
RENAME = {'Hanover': 'Hannover', 'Cologne': 'Köln', 'Munich': 'München'}
# Labelled cities and the side their label sits on ('home' marks the route's ends); every other city is an unlabelled dot.
LABELS = {
    'germany': {'Berlin': 'r', 'Hamburg': 'r', 'München': 'r', 'Köln': 'r', 'Frankfurt': 'r', 'Stuttgart': 'r',
                'Düsseldorf': 'l', 'Leipzig': 'r', 'Dresden': 'l', 'Hannover': 'l', 'Nürnberg': 'r',
                'Bremen': 'l', 'Rostock': 'r', 'Kiel': 'r', 'Freiburg': 'r', 'Erfurt': 'r',
                'Saarbrücken': 'r', 'Magdeburg': 'r', 'Regensburg': 'r', 'Kassel': 'l', 'Münster': 'r',
                'Würzburg': 'l', 'Augsburg': 'l', 'Halberstadt': 'home'},
    'cordoba': {'Córdoba': 'home'} | {n: 'r' for n in ('Río Cuarto', 'Villa María', 'Río Tercero', 'Bell Ville',
                                 'Jesús María', 'Laboulaye', 'Deán Funes')}
    | {n: 'l' for n in ('San Francisco', 'Villa Carlos Paz', 'Cosquín', 'Cruz del Eje',
                        'Villa Gral. Belgrano', 'Marcos Juárez')},
}
# Area names: (text, lon, lat, kind).
AREAS = {
    'germany': [('BAYERN', 11.9, 48.62, 'state'), ('BADEN-WÜRTTEMBERG', 9.0, 48.36, 'state'),
                ('HESSEN', 9.1, 50.72, 'state'), ('THÜRINGEN', 11.1, 50.72, 'state'),
                ('SACHSEN', 13.35, 51.45, 'state'), ('SACHSEN-ANHALT', 11.75, 52.62, 'state'),
                ('BRANDENBURG', 13.5, 52.02, 'state'), ('MECKLENBURG-VORPOMMERN', 12.6, 53.72, 'state'),
                ('SCHLESWIG-HOLSTEIN', 9.85, 54.08, 'state'), ('NIEDERSACHSEN', 8.7, 52.72, 'state'),
                ('NORDRHEIN-WESTFALEN', 7.75, 51.6, 'state'), ('RHEINLAND-PFALZ', 7.35, 49.85, 'state'),
                ('NORDSEE', 6.6, 54.5, 'water'), ('OSTSEE', 13.1, 54.95, 'water'),
                ('Harz', 10.2, 51.98, 'range'), ('Schwarzwald', 8.25, 47.78, 'range'),
                ('Erzgebirge', 13.75, 50.38, 'range'), ('Alpen', 11.2, 47.15, 'range')],
    'cordoba': [('CÓRDOBA', -63.1, -33.45, 'title'), ('SANTIAGO DEL ESTERO', -63.3, -29.2, 'state'),
                ('SANTA FE', -61.0, -31.2, 'state'), ('SAN LUIS', -66.1, -33.3, 'state'),
                ('LA RIOJA', -66.6, -30.2, 'state'), ('LA PAMPA', -65.0, -35.4, 'state'),
                ('Mar Chiquita', -62.6, -31.12, 'range'), ('Sierras Grandes', -65.45, -31.5, 'range'),
                ('Sierras Chicas', -63.82, -31.17, 'range'), ('Comechingones', -65.5, -32.6, 'range')],
}
# Mountain ranges as polylines along their crest; hill glyphs are spread over them.
RANGES = {
    'germany': [[(10.25, 51.85), (10.85, 51.7)], [(7.95, 47.85), (8.3, 48.65)], [(12.6, 50.45), (13.6, 50.75)],
                [(10.2, 50.8), (11.0, 50.48)], [(8.9, 48.25), (10.0, 48.6)], [(12.7, 49.2), (13.5, 48.9)],
                [(9.9, 47.35), (11.2, 47.42), (12.9, 47.52)], [(6.5, 50.35), (7.1, 50.25)], [(9.9, 50.3), (10.0, 50.6)]],
    'cordoba': [[(-64.78, -31.2), (-64.82, -31.75), (-64.88, -32.1)], [(-64.42, -30.75), (-64.4, -31.15), (-64.48, -31.55)],
                [(-64.93, -32.35), (-64.98, -33.0)], [(-64.2, -29.85), (-64.1, -30.4)]],
}
MAPS = {
    'germany': dict(center=(10.45, 51.28), lat_span=9.7, own=lambda p: p['adm0_a3'] == 'DEU'),
    'cordoba': dict(center=(-63.75, -32.25), lat_span=7.1,
                    own=lambda p: p['adm0_a3'] == 'ARG' and p['name'] == 'Córdoba'),
}


def load(name):
    with open(f'{SRC}/ne_10m_{name}.geojson', encoding='utf8') as f:
        return [x for x in json.load(f)['features'] if x['geometry']]


def lines(geometry):
    c, t = geometry['coordinates'], geometry['type']
    if t in ('Polygon', 'MultiLineString'):
        return c
    return [c] if t == 'LineString' else [r for p in c for r in p]


def merc(lat):
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def projector(center, lat_span):
    lon0, lat0 = center
    top, bottom = merc(lat0 + lat_span / 2), merc(lat0 - lat_span / 2)
    k, mid = GRID / (top - bottom), (top + bottom) / 2
    return lambda lon, lat: (GRID / 2 + (lon - lon0) * k, GRID / 2 - (merc(lat) - mid) * k)


def simplify(pts, tol):
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        length = math.hypot(bx - ax, by - ay)
        best, at = tol, None
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length if length else math.hypot(x - ax, y - ay)
            if d > best:
                best, at = d, i
        if at:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def chain(segments):
    """Joins undirected segments into polylines that break only at junctions."""
    near = defaultdict(list)
    for a, b in segments:
        near[a].append(b)
        near[b].append(a)
    left, out = {frozenset(s) for s in segments}, []
    starts = [n for n in near if len(near[n]) != 2] + list(near)
    for start in starts:
        for step in near[start]:
            if frozenset((start, step)) not in left:
                continue
            path, prev, cur = [start], start, step
            while True:
                left.discard(frozenset((prev, cur)))
                path.append(cur)
                nxt = [n for n in near[cur] if frozenset((cur, n)) in left]
                if len(near[cur]) != 2 or not nxt:
                    break
                prev, cur = cur, nxt[0]
            out.append(path)
    return out


def svg(paths, close=False):
    out = []
    for pts in paths:
        q = [(round(x), round(y)) for x, y in pts]
        q = [p for i, p in enumerate(q) if i == 0 or p != q[i - 1]]
        if len(q) < 2:
            continue
        rel = ' '.join(f'{b[0] - a[0]} {b[1] - a[1]}' for a, b in zip(q, q[1:]))
        out.append(f'M{q[0][0]} {q[0][1]}l{rel}' + ('z' if close else ''))
    return ''.join(out).replace(' -', '-')


def visible(pts, margin=200):
    """Splits a polyline into the runs that fall inside the map window."""
    run, out = [], []
    for x, y in pts:
        if -margin < x < GRID + margin and -margin < y < GRID + margin:
            run.append((x, y))
        elif run:
            out.append(run)
            run = []
    return [r for r in out + [run] if len(r) > 1]


def loop(r, tol):
    """Simplifies a closed ring, whose equal end points would defeat plain simplify()."""
    half = len(r) // 2
    return simplify(r[:half + 1], tol)[:-1] + simplify(r[half:], tol)


admin, rivers, lakes, places = (load(n) for n in (
    'admin_1_states_provinces', 'rivers_lake_centerlines', 'lakes', 'populated_places_simple'))
result = {}
for key, m in MAPS.items():
    pr = projector(m['center'], m['lat_span'])
    owners = defaultdict(list)
    for f in admin:
        poly = [[pr(x, max(-80, min(84, y))) for x, y, *_ in r] for r in lines(f['geometry'])]
        mine = bool(m['own'](f['properties']))
        poly = [r for r in poly if mine or (max(p[0] for p in r) > 0 and min(p[0] for p in r) < GRID
                                            and max(p[1] for p in r) > 0 and min(p[1] for p in r) < GRID)]
        for r in poly:
            for a, b in zip(r, r[1:]):
                a, b = (tuple(round(v, 2) for v in p) for p in (a, b))
                if a != b:
                    owners[frozenset((a, b))].append(mine)
    pick = lambda test: [tuple(s) for s, o in owners.items() if test(o)]
    outline = chain(pick(lambda o: o.count(True) == 1))
    states = chain(pick(lambda o: o.count(True) > 1))
    context = [r for p in chain(pick(lambda o: True not in o)) for r in visible(p)]
    cities = []
    found = [(RENAME.get(f['properties']['name'], f['properties']['name']), *f['geometry']['coordinates'][:2])
             for f in places if m['own']({'adm0_a3': f['properties']['adm0_a3'], 'name': f['properties']['adm1name']})]
    for name, lon, lat in found + EXTRA[key]:
        x, y = pr(lon, lat)
        cities.append([round(x), round(y), name, LABELS[key].get(name, '')])
    areas = [[round(v) for v in pr(lon, lat)] + [t, k] for t, lon, lat, k in AREAS[key]]
    # Label boxes (left, right, middle), roughly measured, that hill glyphs must leave free.
    taken = [(x - 20 * len(n) * (side == 'l') - 30, x + 24 * len(n) * (side != 'l') + 30, y + 44 * (side == 'home'))
             for x, y, n, side in cities if side]
    taken += [(x - 14 * len(t), x + 14 * len(t), y) for x, y, t, _ in areas]
    hills = []
    for crest in RANGES[key]:
        p = [pr(*c) for c in crest]
        for a, b in zip(p, p[1:]):
            n = max(2, round(math.dist(a, b) / 62))
            for i in range(n):
                t, off = i / n, (-1) ** i * 22
                x, y = round(a[0] + (b[0] - a[0]) * t + off), round(a[1] + (b[1] - a[1]) * t)
                if not any(l - 30 < x < r + 30 and abs(y - mid) < 48 for l, r, mid in taken):
                    hills.append([x, y])
    result[key] = dict(
        country=svg((loop(p, 1.2) for p in outline), True),
        land=svg((loop(p, 2.5) for p in chain(pick(lambda o: len(o) == 1)) if len(p) > 8), True), states=svg(simplify(p, 1.2) for p in states),
        context=svg(simplify(p, 2.5) for p in context),
        rivers=svg(simplify(r, 1.2) for f in rivers for l in lines(f['geometry'])
                   for r in visible([pr(x, max(-80, min(84, y))) for x, y, *_ in l])),
        lakes=svg((loop(r, 1.2) for f in lakes
                   for l in lines(f['geometry']) for r in [[pr(x, max(-80, min(84, y))) for x, y, *_ in l]]
                   if all(-200 < x < GRID + 200 and -200 < y < GRID + 200 for x, y in r)), True),
        hills=hills, cities=cities, areas=areas)
    print(key, {k: len(v) for k, v in result[key].items()}, 'arcs', len(outline), len(states))

with open(OUT, 'w', encoding='utf8', newline='\n') as f:
    f.write('''// Generated by tools/build-atlas.py from Natural Earth 1:10m data (public domain). Do not edit.

/** One map on a 4096 x 4096 grid; line work is stored as SVG path data. */
export interface AtlasMap {
  country: string;
  land: string;
  states: string;
  context: string;
  rivers: string;
  lakes: string;
  hills: [x: number, y: number][];
  cities: [x: number, y: number, name: string, label: 'l' | 'r' | 'home' | ''][];
  areas: [x: number, y: number, text: string, kind: 'state' | 'water' | 'range' | 'title'][];
}

''')
    for key, data in result.items():
        f.write(f'export const {key.upper()}: AtlasMap = {json.dumps(data, ensure_ascii=False, separators=(",", ":"))};\n\n')
