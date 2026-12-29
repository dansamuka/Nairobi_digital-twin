#!/usr/bin/env python3
"""Build the Upper Hill, Westlands and Parklands extracts from one Overpass download.

Usage: python scripts/build-districts.py OVERPASS.json      (needs shapely)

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

if len(sys.argv) != 2:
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
def region(x, z):
    for name, boxes in SHAPES.items():
        if any(a <= x <= c and b <= z <= d for a, b, c, d in boxes): return name
SHAPES = {k: [(*xy(w, n), *xy(e, s)) for s, w, n, e in v] for k, v in REGIONS.items()}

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
for r in (e for e in source["elements"] if e["type"] == "relation" and e["tags"].get("type") == "multipolygon"):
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
RECORD = {1411388812: 184, 1163591758: 143, 1163591765: 133, 239064716: 66}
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
for e in source["elements"]:
    if e["type"] != "node": continue
    x, z = xy(e["lon"], e["lat"]); r = region(x, z)
    if r and e["tags"].get("highway") == "crossing": out[r]["crossings"] += dm([(x, z)])
    if r and e["tags"].get("natural") == "tree" and not any(e["id"] == q["id"] for q in cbd + campus if q["type"] == "node"): out[r]["trees"] += dm([(x, z)])
# These districts are leafy: spaced planting in woods and parks and in the gardens
# between buildings. Positions are illustrative and stay clear of walls and roads.
rng = random.Random(1963); blocked = STRtree(solid + [s for s in road_shapes if s] + old_road + [poly([(a / 10, b / 10) for a, b in zip(w[3][::2], w[3][1::2])]) or Point(0, 0) for d in out.values() for w in d["waters"] + d["lots"]]); shapes = blocked.geometries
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
                if roll > (.85 if "wood" in kinds else .4 if kinds & {"park", "garden", "scrub"} else .1 if "grass" in kinds else .27): continue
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
