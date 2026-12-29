#!/usr/bin/env python3
"""Build the Upper Hill, Westlands and Parklands extracts from one Overpass download.

Usage: python scripts/build-districts.py OVERPASS.json          (needs shapely)
       python scripts/build-districts.py NORTH.json north

NORTH.json covers -1.256,36.755,-1.180,36.880 and gives the corridor between Limuru Road
and Kiambu Road up to the Northern Bypass. Run it after the first command.


OVERPASS.json is `out body geom` for -1.312,36.785,-1.248,36.842: building, building:part,
highway, railway, leisure, landuse, natural, parking, waterway and barrier ways, trees,
crossings and building relations. Writes data/district-*.json in local metres (x east,
z south, KICC origin, UTM 37S, whole decimetres). What the CBD and campus extracts already
hold is left out. Overlaps are resolved and untagged heights estimated here, and every
building carries the basis of its height.
"""
import collections, json, math, pathlib, random, re, statistics, sys
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep

NORTH = sys.argv[2:] == ["north"]
if len(sys.argv) != 2 and not NORTH:
    raise SystemExit(__doc__)
root = pathlib.Path(__file__).resolve().parent.parent
source = json.loads(pathlib.Path(sys.argv[1]).read_text())
read = lambda n: json.loads((root / "data" / n).read_text())
# ------------------------------------------------------------ UTM zone 37 south
A, F, K0 = 6378137.0, 1 / 298.257223563, .9996
E2 = F * (2 - F); EP = E2 / (1 - E2)
def utm(lon, lat):
    p, l = math.radians(lat), math.radians(lon - 39)
    n, t, c, a = A / math.sqrt(1 - E2 * math.sin(p) ** 2), math.tan(p) ** 2, EP * math.cos(p) ** 2, l * math.cos(p)
    m = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * math.sin(2 * p) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * math.sin(4 * p) - 35 * E2 ** 3 / 3072 * math.sin(6 * p))
    return K0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * EP) * a ** 5 / 120), K0 * (m + n * math.tan(p) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * EP) * a ** 6 / 720))
OX, OY = utm(36.8230555556, -1.2886111111)
def xy(lon, lat):
    x, y = utm(lon, lat); return x - OX, OY - y
# Regions, south-west-north-east in degrees; the first that holds a centre takes it.
REGIONS = {"upper-hill": [(-1.3095, 36.8025, -1.2835, 36.8240)], "westlands": [(-1.2835, 36.7965, -1.2515, 36.8112), (-1.2645, 36.7880, -1.2575, 36.7965)], "parklands": [(-1.2787, 36.8112, -1.2515, 36.8330)]}
# The corridor follows Limuru Road and Kiambu Road, with the first rows of buildings outside them.
EDGE = [(-1.2515, 36.8112), (-1.2430, 36.8085), (-1.2400, 36.8055), (-1.2365, 36.8000), (-1.2260, 36.7985), (-1.2190, 36.7965), (-1.2145, 36.7890), (-1.2105, 36.7825), (-1.2095, 36.7765), (-1.2000, 36.7765), (-1.1985, 36.7900), (-1.1985, 36.8390), (-1.2120, 36.8390), (-1.2200, 36.8408), (-1.2280, 36.8450), (-1.2360, 36.8480), (-1.2490, 36.8505), (-1.2580, 36.8480), (-1.2580, 36.8330), (-1.2515, 36.8330)]
SPLIT = {"ruaka": (-1.2260, 36.77, -1.19, 36.8005), "runda": (-1.2260, 36.8005, -1.19, 36.8315), "kiambu-road": (-1.2400, 36.8315, -1.19, 36.86), "gigiri": (-1.26, 36.79, -1.2200, 36.86)}
NAMES = {}
if NORTH:
    whole, taken, REGIONS = Polygon([xy(w, a) for a, w in EDGE]), Polygon(), {}
    for name, (s, w, n, e) in SPLIT.items():
        NAMES[name] = whole.intersection(box(*xy(w, n), *xy(e, s))).difference(taken); taken = taken.union(NAMES[name]); REGIONS[name] = []
    READY = {k: prep(v) for k, v in NAMES.items()}
def region(x, z):
    if NORTH:
        q = Point(x, z); return next((k for k, v in READY.items() if v.contains(q)), None)
    for name, boxes in SHAPES.items():
        if any(a <= x <= c and b <= z <= d for a, b, c, d in boxes): return name
SHAPES = {k: [NAMES[k].bounds] for k in NAMES} if NORTH else {k: [(*xy(w, n), *xy(e, s)) for s, w, n, e in v] for k, v in REGIONS.items()}

num = lambda v: float(re.match(r"-?[\d.]+", str(v))[0]) if v is not None and re.match(r"-?[\d.]+", str(v)) else None
line = lambda e: [xy(p["lon"], p["lat"]) for p in e["geometry"]]
ways = {e["id"]: e for e in source["elements"] if e["type"] == "way" and len(e.get("geometry", [])) > 1}
closed = lambda e: len(e["geometry"]) > 3 and e["geometry"][0] == e["geometry"][-1]
def poly(points):
    p = Polygon(points)
    if not p.is_valid:
        p = make_valid(p); p = max((g for g in getattr(p, "geoms", [p]) if g.geom_type == "Polygon"), key=lambda g: g.area, default=None)
    return p if p is not None and p.area > 3 else None
# ------------------------------------------------- what the city already draws
cbd, campus = read("cbd-osm-snapshot.json")["elements"], read("campus-osm-snapshot.json")["elements"]
drawn = {e["id"] for e in cbd + campus if e["type"] == "way"}
old_solid, old_road = [], []
for e in cbd + campus:
    if e["type"] != "way" or len(e["geometry"]) < 2: continue
    g, t = [xy(*p) for p in e["geometry"]], e["tags"]
    if (t.get("building") or t.get("building:part")) and e["geometry"][0] == e["geometry"][-1] and len(g) > 3:
        p = poly(g)
        if p: old_solid.append(p)
    elif t.get("highway"): old_road.append(LineString(g).buffer(3, cap_style=2))
mhc = None
if NORTH:
    drawn |= {1293418502, 1293418503, 1293418516, *range(1293418517, 1293418528), 259343110}  # redrawn in the chapel's own model; Huruma Village is an estate, not one building
    pairs_ = lambda a: [(a[k] / 10, a[k + 1] / 10) for k in range(0, len(a), 2)]
    for n in ("upper-hill", "westlands", "parklands"):
        d = read(f"district-{n}.json"); drawn |= {b["i"] for b in d["buildings"]}
        old_solid += [q for q in (poly(pairs_(b["p"])) for b in d["buildings"] if not b.get("r")) if q]
        old_road += [LineString(pairs_(r[6])).buffer(3, cap_style=2) for r in d["roads"]]
    site = read("mhc-site.json"); rings = [[xy(*p) for p in ring] for k, ring in [*site["rects"].items(), *site["polygons"].items()] if k not in ("driveway", "mallLot", "motorYard", "motorYard2", "verge", "vergeWest")]
    mhc = unary_union([q for q in map(poly, rings) if q]).buffer(2); old_solid += [q for q in (poly([xy(*p) for p in ring]) for k, ring in site["rects"].items() if k not in ("driveway", "hallUpper")) if q]
solid_tree, road_tree = STRtree(old_solid), STRtree(old_road)

# -------------------------------------------------------------------- buildings
FLAT = {"roof", "carport"}; GAP = .06  # metres left between neighbours
items = {}
def add(i, tags, points, holes=()):
    if i in drawn or i in items or tags.get("building") in ("no", "entrance", "ruins", "construction") and not tags.get("building:levels"): return
    p = poly(points)
    if p is None: return
    if holes:
        q = Polygon(p.exterior, [h for h in holes if len(h) > 3]); p = q if q.is_valid else p
    c = p.representative_point(); r = region(c.x, c.y)
    if not r or any(old_solid[j].intersection(p).area > .12 * p.area for j in solid_tree.query(p)): return
    over = [old_solid[j].buffer(GAP, join_style=2) for j in solid_tree.query(p) if old_solid[j].intersection(p).area > .001]
    if over: p = max((g for g in getattr(p.difference(unary_union(over)), "geoms", [p.difference(unary_union(over))]) if g.geom_type == "Polygon"), key=lambda g: g.area)
    items[i] = {"id": i, "poly": p, "tags": tags, "region": r, "part": "building:part" in tags and "building" not in tags, "base": num(tags.get("min_height")) or 3.4 * (num(tags.get("building:min_level")) or 0), "roof": tags.get("building") in FLAT or tags.get("building:part") == "roof"}
for r in (e for e in source["elements"] if e["type"] == "relation" and e["tags"].get("type") == "multipolygon" and (e["tags"].get("building") or e["tags"].get("building:part"))):
    outer = [m for m in r["members"] if m["role"] == "outer" and m.get("geometry")]
    inner = [[xy(p["lon"], p["lat"]) for p in m["geometry"]] for m in r["members"] if m["role"] == "inner" and m.get("geometry")]
    for m in outer:
        g = m["geometry"]
        if g[0] == g[-1]: add(m["ref"], {**r["tags"], **ways.get(m["ref"], {}).get("tags", {})}, [xy(p["lon"], p["lat"]) for p in g], inner)
    for m in r["members"]:
        if m["role"] == "inner" and not ways.get(m["ref"], {}).get("tags", {}).get("building"): drawn.add(m["ref"])
for i, e in ways.items():
    t = e.get("tags", {})
    if closed(e) and (t.get("building") or t.get("building:part")): add(i, t, line(e))
LOW = {"garage", "garages", "shed", "kiosk", "hut", "guardhouse", "toilets", "service", "greenhouse", "cabin", "gatehouse"}
HOME = {"house", "detached", "residential", "semidetached_house", "terrace", "bungalow", "villa"}
WORK = {"commercial", "office", "retail", "hotel", "hospital", "government", "public", "industrial", "warehouse"}
# Published heights, where the map has storeys or nothing (docs/DISTRICTS.md).
RECORD = {} if NORTH else {1411388812: 184, 1163591758: 143, 1163591765: 133, 239064716: 66}
# Two Rivers and its hotel, Village Market: read from photographs (docs/DISTRICTS.md).
SEEN = {963923390: 21, 963923394: 21, 785864429: 13.2}
tagged = []
for b in items.values():
    t = b["tags"]; h, n = num(t.get("height")), num(t.get("building:levels"))
    if b["id"] in RECORD: b["h"], b["by"] = RECORD[b["id"]], "record"
    elif h: b["h"], b["by"] = h, "osm"
    elif n: b["h"], b["by"] = n * 3.4 + 1, "levels"
    elif b["roof"]: b["h"], b["by"] = 3.6, "canopy"
    else: b["h"] = None
    if b["h"] and not b["part"] and not b["roof"]: tagged.append(b)
near = STRtree([b["poly"].centroid for b in tagged])
def estimate(b):
    a, k, c = b["poly"].area, b["tags"].get("building") or "yes", b["poly"].centroid
    if b["id"] in SEEN: return SEEN[b["id"]]
    if NORTH and b["tags"].get("shop") == "mall": return 14
    if NORTH and k == "yes" and a > 3000: return 7
    if a < 45 or k in LOW: return 3.2
    if k in HOME: return 6.4 if a > 90 else 3.6
    if b["tags"].get("amenity") == "place_of_worship" or k in ("church", "mosque", "temple", "chapel"): return 9.6 if a > 300 else 5
    if k in ("school", "kindergarten", "marketplace") or b["tags"].get("amenity") in ("school", "kindergarten", "marketplace"): return 7.4 if a > 200 else 4.2
    if k in ("industrial", "warehouse"): return 7
    h = [tagged[j]["h"] for j in near.query(c.buffer(150))]
    floors = statistics.median(h) / 3.4 if len(h) >= 3 else 4 if k in WORK or k == "apartments" else 2.4
    cap = 1 if a < 70 else 2 if a < 260 else 3 if a < 420 else 5 if a < 900 else 7
    if k == "apartments": floors, cap = max(4, floors * .8), max(4, cap)
    elif k not in WORK: floors *= .7
    return round(max(1, min(cap, floors))) * 3.3 + .4
for b in items.values():
    if b["h"] is None: b["h"], b["by"] = estimate(b), "estimate"
log = collections.Counter()
rank = lambda b: (b["part"], b["by"] in ("record", "osm", "levels"), bool(b["tags"].get("name")), b["poly"].area)
def drop(b): b["dropped"] = True; log["dropped"] += 1
geoms = lambda g: [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and not q.is_empty]
def trim(b, by):
    cut = b["poly"].difference(by["poly"].buffer(GAP, join_style=2))
    pieces = [h for g in geoms(cut) if g.area > 3 for h in geoms(g.buffer(-.2, join_style=2))]
    if not pieces: return drop(b)
    q = max(pieces, key=lambda g: g.area).buffer(.2, join_style=2).difference(by["poly"].buffer(GAP / 2, join_style=2))
    b["poly"] = max((g for g in getattr(q, "geoms", [q]) if g.geom_type == "Polygon"), key=lambda g: g.area).simplify(.03); log["trimmed"] += 1
# Mapped parts replace the outline they fill; otherwise the outline is their podium.
parts = [b for b in items.values() if b["part"]]
for b in list(items.values()):
    if b["part"] or b["roof"] or not parts: continue
    inside = [p for p in parts if p["poly"].intersects(b["poly"]) and p["poly"].intersection(b["poly"]).area > .8 * p["poly"].area]
    if not inside: continue
    for p in inside: p["parent"] = b["id"]; p["tags"] = {**{k: v for k, v in b["tags"].items() if k == "name"}, **p["tags"]}
    if unary_union([p["poly"] for p in inside if p["base"] < 1]).intersection(b["poly"]).area > .9 * b["poly"].area: drop(b)
    elif b["h"] >= max(p["h"] for p in inside) - 3: b["h"], b["by"] = min(14, round(max(p["h"] for p in inside) * .2, 1)), "estimate"
def pairs():
    live = [b for b in items.values() if not b.get("dropped") and not b["roof"]]; tree, out = STRtree([b["poly"] for b in live]), []
    for i, b in enumerate(live):
        for j in tree.query(b["poly"]):
            o = live[j]
            if j <= i or b["base"] >= o["h"] - .01 or o["base"] >= b["h"] - .01: continue
            a = b["poly"].intersection(o["poly"]).area
            if a > .001: out.append((a, b, o))
    return sorted(out, key=lambda t: (-t[0], t[1]["id"], t[2]["id"]))
first = pairs()
for _ in range(14):
    found = pairs()
    if not found: break
    for _, b, o in found:
        if b.get("dropped") or o.get("dropped"): continue
        a = b["poly"].intersection(o["poly"]).area
        if a <= .001 or b["base"] >= o["h"] - .01 or o["base"] >= b["h"] - .01: continue
        small, big = sorted((b, o), key=lambda q: (q["poly"].area, q["id"]))
        if a / small["poly"].area > .93:
            if small["h"] <= big["h"] + (1 if not small["part"] else .01): drop(small)
            else: small["base"] = big["h"]; log["stacked"] += 1
        else: trim(*sorted((b, o), key=rank))
left = pairs()

# ------------------------------------------------------------- roads and paths
live = [b for b in items.values() if not b.get("dropped")]
solid = [b["poly"] for b in live if not b["roof"] and b["base"] < 4] + old_solid; tree = STRtree(solid)
PATHS = {"footway", "path", "steps", "pedestrian", "cycleway"}; SKIP = {"construction", "proposed", "corridor", "elevator", "platform", "raceway", "bridleway", "rest_area", "services"}
def width(t):
    w, n, k = num(t.get("width")), num(t.get("lanes")), t["highway"]
    if w and 1 <= w < 40: return w
    if k in PATHS: return {"pedestrian": 4, "steps": 2.2}.get(k, 2)
    if n and 1 <= n <= 8: return n * (3.4 if n == 1 else 3.2)
    if t.get("junction") == "roundabout": return 7
    return {"motorway": 7, "motorway_link": 4.6, "trunk": 9.6, "trunk_link": 5, "primary": 9.6, "primary_link": 5, "secondary": 9.6, "secondary_link": 5, "tertiary": 7.5, "tertiary_link": 5, "unclassified": 6.6, "residential": 6, "living_street": 5}.get(k, 3.8)
out = {k: {"buildings": [], "roads": [], "greens": [], "lots": [], "waters": [], "trees": [], "crossings": [], "rails": []} for k in REGIONS}
dm = lambda pts: [v for p in pts for v in (round(p[0] * 10), round(p[1] * 10))]
def runs(g):  # split a line at region borders
    pts, res, cur, name = [], [], [], None
    for a, b in zip(g, g[1:]):
        n = max(1, math.ceil(math.dist(a, b) / 40)); pts += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    pts.append(g[-1]); corner = set(g)
    for p in pts:
        r = region(*p)
        if r != name:
            if name and len(cur) > 1: res.append((name, cur + ([p] if r else [])))
            cur, name = [p], r
        elif r: cur.append(p)
    if name and len(cur) > 1: res.append((name, cur))
    return [(n, [p for k, p in enumerate(c) if p in corner or k in (0, len(c) - 1)]) for n, c in res]
narrowed = 0; road_shapes = []
for i, e in sorted(ways.items()):
    t = e.get("tags", {}); k = t.get("highway")
    if t.get("railway") == "rail" and i not in drawn and (num(t.get("layer")) or 0) >= 0:
        for r, c in runs(line(e)): out[r]["rails"].append([i, dm(c)])
    if not k or k in SKIP or i in drawn or t.get("area") == "yes" or (num(t.get("layer")) or 0) < 0 or t.get("tunnel") == "yes": continue
    raised = k.startswith("motorway") or t.get("bridge", "no") != "no" or (num(t.get("layer")) or 0) > 0
    l = LineString(line(e)); known = [old_road[j] for j in road_tree.query(l)]
    if known and not raised: l = l.difference(unary_union(known))
    w = width(t); limit = 1.2 if k in PATHS else 2.6
    for g in getattr(l, "geoms", [l]):
        if g.length < 4: continue
        hits = [] if raised else [solid[j] for j in tree.query(g.buffer(w / 2 + .5))]
        through = [p for p in hits if p.intersection(g).length > .3]
        keep = g.difference(unary_union([p.buffer(.5) for p in through])) if through else g
        for piece in getattr(keep, "geoms", [keep]):
            if piece.length < 4: continue
            clear = min((p.distance(piece) for p in hits), default=99); f = max(limit, min(w, 2 * (clear - .15))); narrowed += f < w - .05
            for r, c in runs(list(piece.coords)):
                ring = t.get("junction") == "roundabout" or bool(re.search(r"round ?about", t.get("name", ""), re.I))
                n = num(t.get("lanes")); flags = (1 if t.get("oneway") == "yes" or ring else 0) | (2 if ring else 0) | (4 if raised else 0) | (8 if through else 0) | (16 if t.get("oneway") == "-1" else 0)
                out[r]["roads"].append([i, k, t.get("name", ""), round(f, 1), int(n or 0), flags, dm(c)])
                if not raised: road_shapes.append(LineString(c).buffer(f / 2 + (.6 if k in PATHS else 2.4)) if len(c) > 1 else None)
# ------------------------------------------------------------- ground and trees
greens = []
for i, e in sorted(ways.items()):
    t = e.get("tags", {})
    if i in drawn or not closed(e) or t.get("building") or t.get("building:part"): continue
    kind = "wood" if t.get("natural") == "wood" or t.get("landuse") == "forest" else "scrub" if t.get("natural") == "scrub" else t.get("leisure") if t.get("leisure") in ("park", "garden", "pitch", "playground", "sports_centre", "golf_course", "track") else "grass" if t.get("landuse") in ("grass", "village_green", "recreation_ground", "flowerbed", "cemetery") or t.get("natural") == "grassland" else None
    if t.get("natural") == "water" or t.get("leisure") == "swimming_pool": kind = "pool" if t.get("leisure") else "water"
    if t.get("amenity") == "parking" and t.get("parking") not in ("underground", "multi-storey"): kind = "lot"
    if not kind: continue
    p = poly(line(e))
    if p is None: continue
    c = p.representative_point(); r = region(c.x, c.y)
    if not r: continue
    q = p.simplify(.25); row = [i, kind, t.get("name", ""), dm(list(q.exterior.coords)[:-1])]
    (out[r]["lots"] if kind == "lot" else out[r]["waters"] if kind in ("pool", "water") else out[r]["greens"]).append(row)
    if kind not in ("lot", "pool", "water"): greens.append((kind, p, r))
def pieces(p):  # hole-free pieces, cut through each hole
    if p.is_empty or p.area < 60: return []
    if p.geom_type != "Polygon": return [q for g in p.geoms if g.geom_type == "Polygon" for q in pieces(g)]
    if not p.interiors: return [p]
    x, (a, b, c, d) = Polygon(p.interiors[0]).centroid.x, p.bounds
    return pieces(p.intersection(box(a - 1, b - 1, x, d + 1))) + pieces(p.intersection(box(x, b - 1, c + 1, d + 1)))
if NORTH:
    from shapely.ops import polygonize
    for d in out.values(): d["greens"] = [g for g in d["greens"] if g[1] != "wood"]
    greens = [g for g in greens if g[0] != "wood"]; woods = []
    for e in source["elements"]:
        t = e.get("tags", {})
        if t.get("natural") != "wood" and t.get("landuse") != "forest" or t.get("building"): continue
        if e["type"] == "way" and closed(e): q = poly(line(e))
        elif e["type"] == "relation":
            part = lambda role: unary_union([g.buffer(0) for g in polygonize(unary_union([LineString([xy(p["lon"], p["lat"]) for p in m["geometry"]]) for m in e["members"] if m["role"] == role and m.get("geometry")] or [Point(0, 0)]))])
            q = part("outer").difference(part("inner"))
        else: continue
        if q is not None and not q.is_empty: woods.append((e["id"], t.get("name", ""), q))
    clearing = unary_union([b["poly"].buffer(4) for b in live if b["region"]]); done = Polygon()
    for i, n, q in sorted(woods, key=lambda w: -w[2].area):
        q = q.difference(done); done = done.union(q)
        for r, area in NAMES.items():
            for g in pieces(q.intersection(area).simplify(1.5)):
                greens.append(("wood", g, r)); out[r]["greens"].append([i, "wood", n, dm(list(g.exterior.coords)[:-1])])
    for r, area in NAMES.items():
        for g in pieces(area.simplify(.5)): out[r]["greens"].append([0, "suburb", "", dm(list(g.exterior.coords)[:-1])])
        out[r]["places"] = []
    for e in source["elements"]:
        t = e.get("tags", {}); r = region(*xy(e["lon"], e["lat"])) if e["type"] == "node" and t.get("place") and t.get("name") else None
        if r: x, z = xy(e["lon"], e["lat"]); out[r]["places"].append([t["name"], t["place"], round(x), round(z)])
for e in source["elements"]:
    if e["type"] != "node": continue
    x, z = xy(e["lon"], e["lat"]); r = region(x, z)
    if r and e["tags"].get("highway") == "crossing": out[r]["crossings"] += dm([(x, z)])
    if r and e["tags"].get("natural") == "tree" and not any(e["id"] == q["id"] for q in cbd + campus if q["type"] == "node"): out[r]["trees"] += dm([(x, z)])
# Ruaka town, Thindigua and a few estates are built up on satellite imagery but hardly mapped.
# Invented buildings fill them, along the mapped streets, each marked "infill". The zones were
# traced by eye from Esri World Imagery and say only where the ground is built up.
if NORTH:
    at = lambda b, w, h, pts: Polygon([xy(b[0] + (b[2] - b[0]) * x / w, b[3] - (b[3] - b[1]) * y / h) for x, y in pts]).buffer(0)
    RUAKA, KIAMBU = (36.7765, -1.2105, 36.7915, -1.1985), (36.82, -1.23, 36.85, -1.1985)
    ruaka = lambda pts: at(RUAKA, 900, 720, [(x, y - 90) for x, y in pts]); kiambu = lambda pts: at(KIAMBU, 900, 945, pts)
    ZONES = [("town", ruaka(q)) for q in (
        [(0, 350), (60, 310), (140, 380), (170, 400), (165, 485), (0, 455)], [(170, 400), (235, 350), (430, 365), (450, 410), (330, 455), (200, 490), (165, 485)],
        [(0, 505), (210, 520), (310, 555), (480, 575), (545, 590), (620, 650), (560, 690), (520, 760), (420, 780), (390, 808), (185, 808), (185, 640), (105, 620), (105, 808), (0, 808)],
        [(215, 500), (330, 470), (420, 455), (530, 455), (540, 570), (480, 570), (310, 550)], [(540, 450), (660, 470), (720, 520), (800, 560), (880, 610), (800, 620), (700, 560), (640, 590), (560, 580)],
        [(600, 600), (660, 590), (700, 650), (800, 740), (790, 808), (640, 800), (600, 740)], [(455, 95), (690, 95), (640, 180), (560, 290), (540, 420), (495, 415), (490, 320), (520, 260), (480, 190)])]
    ZONES += [("town", kiambu([(395, 0), (560, 0), (470, 130), (410, 235), (420, 330), (450, 420), (440, 480), (380, 380), (375, 260), (345, 215), (370, 130)]))]
    ZONES += [("estate", kiambu(q)) for q in ([(500, 20), (600, 0), (700, 60), (780, 120), (820, 200), (720, 300), (560, 330), (430, 330), (420, 240), (470, 140)], [(130, 0), (300, 0), (290, 90), (230, 130), (100, 90)], [(60, 110), (110, 90), (225, 140), (240, 180), (180, 210), (60, 190)], [(295, 290), (330, 310), (305, 400), (275, 390)], [(430, 380), (520, 385), (530, 430), (450, 440)])]
    dice, count = random.Random(1206), 0
    keep = [q for q in solid + [s for s in road_shapes if s] + old_road if q] + [poly([(a / 10, b / 10) for a, b in zip(w[3][::2], w[3][1::2])]) or Point(0, 0) for d in out.values() for w in d["waters"] + d["lots"]] + [mhc.buffer(4)]
    fixed, cells, infill = STRtree(keep), {}, []
    def free(q):
        x0, y0, x1, y1 = q.bounds; near_ = {k for i in range(int(x0 // 30) - 1, int(x1 // 30) + 2) for j in range(int(y0 // 30) - 1, int(y1 // 30) + 2) for k in cells.get((i, j), ())}
        return not any(keep[j].intersects(q) for j in fixed.query(q)) and not any(infill[k].distance(q) < .9 for k in near_)
    def put(q, height, kind, zone):
        global count
        c = q.centroid; r = region(c.x, c.y)
        if not r or not zone.contains(q) or not free(q): return False
        cells.setdefault((int(c.x // 30), int(c.y // 30)), []).append(len(infill)); infill.append(q); count += 1
        live.append({"id": -(9 * 10 ** 8 + count), "poly": q, "tags": {"building": kind}, "region": r, "part": False, "base": 0, "roof": False, "h": height, "by": "infill"}); return True
    def slab(p, u, w, d): return Polygon([(p[0] + u[0] * a - u[1] * b, p[1] + u[1] * a + u[0] * b) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    streets = sorted((q for d in out.values() for q in d["roads"] if q[1] not in PATHS and not q[5] & 4), key=lambda q: (q[0], q[6][0]))
    for style, zone in ZONES:
        for q in streets:
            l = LineString([(a / 10, b / 10) for a, b in zip(q[6][::2], q[6][1::2])])
            if not l.intersects(zone.buffer(8)): continue
            for side in (-1, 1):
                for row in range(3 if style == "town" else 2):
                    t = dice.uniform(3, 9)
                    while t < l.length - 3:
                        a, b = l.interpolate(max(0, t - 2)), l.interpolate(min(l.length, t + 2)); n = math.hypot(b.x - a.x, b.y - a.y) or 1; u = ((b.x - a.x) / n, (b.y - a.y) / n)
                        town = style == "town"; w, d = (dice.uniform(10, 17), dice.uniform(10, 15)) if town else (dice.uniform(10, 14), dice.uniform(8, 11))
                        off = side * (q[3] / 2 + (3.2 if town else 6) + d / 2 + row * (16.5 if town else 21)); m = l.interpolate(t); roll = dice.random()
                        levels = (1 if roll < .3 else 2 if roll < .5 else dice.choice((3, 4, 5)) if roll < .84 else dice.choice((6, 7, 8))) if town else dice.choice((1, 2, 2))
                        if dice.random() < (.93 if town else .82): put(slab((m.x - u[1] * off, m.y + u[0] * off), u, w, d), round(levels * 3.3 + .4, 1), ("apartments" if levels > 2 else "yes") if town else "house", zone)
                        t += w + (dice.uniform(1.2, 3.5) if town else dice.uniform(5, 9))
    village = next(poly(line(e)) for e in source["elements"] if e["id"] == 259343110); x0, y0, x1, y1 = village.bounds; y = y0
    while y < y1:  # Huruma Village: one mapped outline round many small homes
        x = x0
        while x < x1: w, d = dice.uniform(5, 8), dice.uniform(4, 6); put(slab((x + w / 2, y + 3), (1, 0), w, d), 3.2, "hut", village); x += w + 1.1
        y += 7.4
    solid += infill; print("infill", count)
# These districts are leafy: spaced planting in woods and parks and in the gardens
# between buildings. Positions are illustrative and stay clear of walls and roads.
rng = random.Random(1963); blocked = STRtree(solid + [s for s in road_shapes if s] + old_road + [poly([(a / 10, b / 10) for a, b in zip(w[3][::2], w[3][1::2])]) or Point(0, 0) for d in out.values() for w in d["waters"] + d["lots"]] + ([mhc.buffer(6)] if mhc else [])); shapes = blocked.geometries
wild = STRtree([g[1] for g in greens])
planted = {k: [] for k in REGIONS}
for name, boxes in SHAPES.items():
    grid = {}
    for a, b, c, d in boxes:
        x = a
        while x < c:
            z = b
            while z < d:
                p = Point(x + rng.uniform(-6, 6), z + rng.uniform(-6, 6)); roll = rng.random(); z += 13
                kinds = {greens[j][0] for j in wild.query(p) if greens[j][1].contains(p)}
                if kinds & {"pitch", "golf_course", "track", "sports_centre", "playground"} and not kinds & {"wood"}: continue
                if NORTH and "wood" in kinds: continue  # the viewer plants the forests
                if roll > (.85 if "wood" in kinds else .4 if kinds & {"park", "garden", "scrub"} else .1 if "grass" in kinds else .36 if NORTH else .27): continue
                if region(p.x, p.y) != name or any(shapes[j].distance(p) < 2.6 for j in blocked.query(p.buffer(2.6))): continue
                planted[name].append((p.x, p.y))
            x += 13
USE = {}
for name, d in out.items():
    for b in sorted((b for b in live if b["region"] == name), key=lambda b: b["id"]):
        t = b["tags"]; p = b["poly"]
        row = {"i": b["id"], "h": round(b["h"], 1), "b": b["by"], "p": dm(list(p.exterior.coords)[:-1])}
        if p.interiors: row["o"] = [dm(list(h.coords)[:-1]) for h in p.interiors]
        if b["base"]: row["y"] = round(b["base"], 1)
        if b.get("parent"): row["q"] = b["parent"]
        if b["roof"]: row["r"] = 1
        kind = t.get("amenity") or t.get("building") or t.get("building:part")
        if kind not in ("yes", None): row["k"] = kind
        for k, s in (("n", "name"), ("l", "building:levels"), ("c", "building:colour"), ("d", "start_date")):
            if t.get(s): row[k] = t[s]
        d["buildings"].append(row)
    d["planted"] = dm(planted[name])
    meta = {"source": "OpenStreetMap via Overpass API", "extracted": source["osm3s"]["timestamp_osm_base"][:10], "license": "ODbL-1.0", "attribution": "© OpenStreetMap contributors", "licenseUrl": "https://www.openstreetmap.org/copyright", "written": "scripts/build-districts.py", "units": "decimetres from KICC, x east, z south"}
    body = ",\n".join(json.dumps(k) + ":" + ("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in v) + "\n]" if v and not isinstance(v[0], int) else json.dumps(v, separators=(",", ":"))) for k, v in d.items())
    path = root / f"data/district-{name}.json"; path.write_text("{" + '"metadata":' + json.dumps(meta, ensure_ascii=False) + ",\n" + body + "}\n")
    print(name, {k: len(v) if k not in ("trees", "planted", "crossings") else len(v) // 2 for k, v in d.items()}, dict(collections.Counter(b["b"] for b in d["buildings"])), round(path.stat().st_size / 1e3), "kB")
print("overlapping pairs", len(first), "→", len(left), dict(log), "narrowed", narrowed)
