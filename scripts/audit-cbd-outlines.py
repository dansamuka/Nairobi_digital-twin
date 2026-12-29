#!/usr/bin/env python3
"""Plan the CBD: resolve overlapping outlines, estimate untagged heights, fit road widths.

Usage: python scripts/audit-cbd-outlines.py [--report]      (needs shapely)

Reads data/cbd-osm-snapshot.json and data/cbd-landmarks.json and writes
data/cbd-plan.json. The snapshot itself is never edited; every change is listed
with its reason so it can be compared with the source outline.
"""
import collections, json, math, pathlib, re, statistics, sys
from shapely import STRtree, make_valid
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

root = pathlib.Path(__file__).resolve().parent.parent
snapshot = json.loads((root / "data/cbd-osm-snapshot.json").read_text())
landmarks = json.loads((root / "data/cbd-landmarks.json").read_text())["landmarks"]
LAT, LON, GAP, SLIVER = -1.2886111111, 36.8230555556, .06, 3.0
KX, KZ = 111319.49 * math.cos(math.radians(LAT)), 110574.3
xy = lambda p: ((p[0] - LON) * KX, (LAT - p[1]) * KZ)
geo = lambda p: [round(p[0] / KX + LON, 8), round(LAT - p[1] / KZ, 8)]
def number(v):
    m = re.match(r"\s*-?[\d.]+", str(v or ""))
    return float(m.group()) if m else None
def polygon(e):
    p = Polygon([xy(q) for q in e["geometry"]], [[xy(q) for q in h] for h in e.get("holes", [])])
    if not p.is_valid:
        p = make_valid(p)
    parts = [g for g in getattr(p, "geoms", [p]) if g.geom_type in ("Polygon", "MultiPolygon")]
    parts = [q for g in parts for q in getattr(g, "geoms", [g])]
    return max(parts, key=lambda g: g.area) if parts else None
ring = lambda p: [geo(q) for q in p.exterior.coords]
closed = lambda e: len(e["geometry"]) >= 4 and e["geometry"][0] == e["geometry"][-1]

elements = {e["id"]: e for e in snapshot["elements"] if e["type"] == "way"}
special = {i for l in landmarks for i in l["ways"]}
hidden = {i for l in landmarks for i in l["parts"]}
missing = (special | hidden) - set(elements)
assert not missing, f"landmark outlines missing from the snapshot: {missing}"
items = {}
for i, e in elements.items():
    t = e["tags"]
    if not closed(e) or not (t.get("building") or t.get("building:part")) or i in hidden:
        continue
    if t.get("building") in ("no", "entrance") or t.get("building:part") == "no" or (number(t.get("layer")) or 0) < 0 and i not in special and not t.get("height"):
        continue
    raw = Polygon([xy(q) for q in e["geometry"]])
    p = polygon(e)
    if p is None or p.area < SLIVER:
        continue
    items[i] = {"id": i, "poly": p, "tags": t, "part": "building:part" in t and "building" not in t, "base": number(t.get("min_height")) or 0, "notes": [] if raw.is_valid else ["self-crossing outline repaired"], "landmark": i in special, "roof": t.get("building") in ("roof", "carport") or t.get("building:part") == "roof"}

# ---------------------------------------------------------------- heights
owner = {i: l for l in landmarks for i in l["ways"]}
tagged = []
for b in items.values():
    h, levels = number(b["tags"].get("height")), number(b["tags"].get("building:levels"))
    if b["id"] in owner:
        b["h"], b["basis"] = owner[b["id"]]["height"], owner[b["id"]]["basis"]
    elif h and h > 0:
        b["h"], b["basis"] = h, "osm"
    elif levels and levels > 0:
        b["h"], b["basis"] = round(levels * 3.3 + 1, 1), "levels"
    elif b["roof"]:
        b["h"], b["basis"] = 3.6, "canopy"
    else:
        b["h"] = None
    if b["h"] and not b["roof"] and not b["part"]:
        tagged.append(b)
# Untagged neighbours of the landmarks whose storeys can be read from imagery and street photographs.
OBSERVED = {241193508: 14.2, 241193506: 14.2, 241193507: 12.5,  # City Hall's tile-roofed wings, level with its front
            125297538: 4.2, 125297539: 4.2, 101811140: 6.0, 699578205: 4.2, 699578206: 3.6,  # low pavilions round the Supreme Court and City Square
            697942892: 4.6, 697942893: 4.6, 697943917: 4.6}  # small tile-roofed houses behind the basilica
def estimate(b):
    """Median of the nearest buildings with mapped heights, limited by plot size. An estimate, and labelled so."""
    area = b["poly"].area; c = b["poly"].centroid
    if area < 45:
        return 3.2
    cap = 1 if area < 45 else 2 if area < 110 else 4 if area < 220 else 7 if area < 420 else 11
    near = sorted((c.distance(o["poly"].centroid), o["h"]) for o in tagged if o["poly"].area > 120)[:7]
    near = [h for d, h in near if d < 190]
    floors = statistics.median(near) / 3.4 if len(near) >= 3 else 3
    named = 1 if b["tags"].get("name") else .8
    return round(max(1, min(cap, round(floors * named))) * 3.3 + .4, 1)
for b in items.values():
    if b["h"] is None:
        b["h"], b["basis"] = (OBSERVED[b["id"]], "photo") if b["id"] in OBSERVED else (estimate(b), "estimate")

# ---------------------------------------------------------------- overlaps
log, before = collections.Counter(), []
def rank(b):
    return (b["landmark"], b["part"], b["basis"] in ("osm", "levels"), bool(b["tags"].get("name")), b["poly"].area)
def drop(b, why):
    b["dropped"] = why; log["dropped"] += 1
def trim(b, by):
    p = b["poly"].difference(by["poly"].buffer(GAP, join_style=2))
    pieces = [g for g in getattr(p, "geoms", [p]) if g.geom_type == "Polygon" and g.area > SLIVER]
    pieces = [max((h for h in getattr(g.buffer(-.18, join_style=2), "geoms", [g.buffer(-.18, join_style=2)]) if h.geom_type == "Polygon"), key=lambda h: h.area, default=None) for g in pieces]
    pieces = [q for q in pieces if q is not None and not q.is_empty]
    if not pieces:
        return drop(b, f"covered by {by['id']}")
    q = max(pieces, key=lambda g: g.area).buffer(.18, join_style=2).difference(by["poly"].buffer(GAP * .5, join_style=2))
    q = max((g for g in getattr(q, "geoms", [q]) if g.geom_type == "Polygon"), key=lambda g: g.area).simplify(.02)
    b["poly"] = q; b["notes"].append(f"trimmed against {by['id']}"); log["trimmed"] += 1
# Parents whose parts describe the whole building give way to those parts.
parts = [b for b in items.values() if b["part"]]
for b in list(items.values()):
    if b["part"] or b["roof"] or b["landmark"]:
        continue
    inside = [p for p in parts if p["poly"].intersection(b["poly"]).area > .8 * p["poly"].area]
    if not inside:
        continue
    ground = [p for p in inside if p["base"] < 1]
    if unary_union([p["poly"] for p in ground]).intersection(b["poly"]).area > .9 * b["poly"].area:
        drop(b, "drawn from its mapped parts")
        for p in inside:
            p["tags"] = {"name": b["tags"].get("name"), **p["tags"]}; p["parent"] = b["id"]
    else:
        for p in inside:
            p["tags"] = {"name": b["tags"].get("name"), **p["tags"]}; p["parent"] = b["id"]
        top = max(p["h"] for p in inside)
        if b["h"] >= top - 3:  # the tag describes the tower, not the podium
            b["h"], b["basis"] = min(11, round(top * .3, 1)), "estimate"; b["notes"].append("podium height estimated; the tagged height belongs to its tower part")
def pairs():
    live = [b for b in items.values() if not b.get("dropped") and not b["roof"]]; tree = STRtree([b["poly"] for b in live]); out = []
    for i, b in enumerate(live):
        for j in tree.query(b["poly"]):
            if j <= i:
                continue
            o = live[j]
            if b["base"] >= o["h"] - .01 or o["base"] >= b["h"] - .01:
                continue
            area = b["poly"].intersection(o["poly"]).area
            if area > .001:
                out.append((area, b, o))
    return sorted(out, key=lambda t: (-t[0], t[1]["id"], t[2]["id"]))
first = pairs(); before = [(round(a, 1), b["id"], o["id"]) for a, b, o in first]
for _ in range(12):
    found = pairs()
    if not found:
        break
    for _, b, o in found:
        if b.get("dropped") or o.get("dropped"):
            continue
        area = b["poly"].intersection(o["poly"]).area
        if area <= .001 or b["base"] >= o["h"] - .01 or o["base"] >= b["h"] - .01:
            continue
        small, big = sorted((b, o), key=lambda x: x["poly"].area); share = area / small["poly"].area
        if share > .93 and not small["landmark"]:
            if big["landmark"] or small["h"] <= big["h"] + 1 and not (small["part"] and big["part"]):
                drop(small, f"duplicate outline inside {big['id']}")
            elif small["h"] <= big["h"] + .01:
                drop(small, f"part hidden inside {big['id']}")
            else:
                small["base"] = big["h"]; small["notes"].append(f"stands on {big['id']}"); log["stacked"] += 1
        elif share > .93 and small["landmark"] and not big["landmark"]:
            trim(big, small)
        else:
            low, high = sorted((b, o), key=rank); trim(low, high)
left = pairs()

# ------------------------------------------------------------------ roads
solid = [b for b in items.values() if not b.get("dropped") and not b["roof"] and b["base"] < 4]
tree = STRtree([b["poly"] for b in solid]); shapes = [b["poly"] for b in solid]
PATHS = {"footway", "path", "steps", "pedestrian", "cycleway", "corridor"}
SKIP = {"construction", "proposed", "corridor", "elevator", "platform"}
def base_width(t):
    w, lanes, k = number(t.get("width")), number(t.get("lanes")), t["highway"]
    if w and 1 <= w < 40: return w
    if k in PATHS: return {"pedestrian": 4, "steps": 2.2}.get(k, 2)
    if lanes and 1 <= lanes <= 8: return lanes * (3.4 if lanes == 1 else 3.2)
    if t.get("junction") == "roundabout": return 7
    return {"motorway": 7, "motorway_link": 4.6, "trunk": 9.6, "trunk_link": 5, "secondary": 9.6, "secondary_link": 5, "tertiary": 7.5, "tertiary_link": 5, "unclassified": 6.8, "residential": 6.2, "living_street": 5.4}.get(k, 4)
highways = [e for e in elements.values() if e["tags"].get("highway") and e["tags"]["highway"] not in SKIP and len(e["geometry"]) > 1 and e["tags"].get("area") != "yes"]
lines = {e["id"]: LineString([xy(p) for p in e["geometry"]]) for e in highways}
# Dual carriageways whose extract lost its one-way tag: a parallel twin that runs the other way.
def heading(l):
    a, b = l.interpolate(.35, normalized=True), l.interpolate(.65, normalized=True); d = math.hypot(b.x - a.x, b.y - a.y) or 1
    return (b.x - a.x) / d, (b.y - a.y) / d
major = [e for e in highways if e["tags"]["highway"] in ("trunk", "secondary", "tertiary")]
one = {}
for e in major:
    t, l = e["tags"], lines[e["id"]]
    if "oneway" in t or l.length < 25: continue
    m, u = l.interpolate(.5, normalized=True), heading(l)
    for o in major:
        if o is e or o["tags"].get("name") != t.get("name") or not t.get("name"): continue
        d = lines[o["id"]].distance(m)
        if 5 < d < 34:
            k = lines[o["id"]]; s = k.project(m); a, b = k.interpolate(max(0, s - 6)), k.interpolate(min(k.length, s + 6)); q = math.hypot(b.x - a.x, b.y - a.y) or 1
            if u[0] * (b.x - a.x) / q + u[1] * (b.y - a.y) / q < -.8:
                one[e["id"]] = True; break
crossing, roads = 0, {}
for e in highways:
    t, l = e["tags"], lines[e["id"]]
    if t["highway"].startswith("motorway") or (number(t.get("layer")) or 0) < 0 or t.get("tunnel") == "yes" or t.get("bridge", "no") != "no":
        continue
    w = base_width(t)
    if one.get(e["id"]) and "lanes" not in t: w = min(w, 8.4 if t["highway"] in ("trunk", "secondary") else 6.4)
    near = [shapes[j] for j in tree.query(l.buffer(w / 2 + 1))]
    entry = {}
    hit = [p for p in near if p.intersection(l).length > .3]
    if hit:
        crossing += 1
        keep = l.difference(unary_union([p.buffer(.4) for p in hit]))
        pieces = [g for g in getattr(keep, "geoms", [keep]) if g.length > 3]
        entry["pieces"] = [[geo(p) for p in g.coords] for g in pieces]; free = pieces
    else:
        free = [l]
    clear = min((p.distance(g) for p in near for g in free), default=99)
    fitted = max(1.2 if t["highway"] in PATHS else 2.4, min(w, 2 * (clear - .15)))
    if fitted < w - .05: log["narrowed"] += 1
    entry["width"] = round(fitted, 2)
    if one.get(e["id"]): entry["oneway"] = True
    roads[str(e["id"])] = entry

ways = {}
for b in sorted(items.values(), key=lambda b: b["id"]):
    if b.get("dropped"):
        ways[str(b["id"])] = {"drop": b["dropped"]}; continue
    r = {"h": round(b["h"], 1), "by": b["basis"]}
    if b["base"]: r["base"] = round(b["base"], 1)
    if b.get("parent"): r["parent"] = b["parent"]
    if b["notes"]: r["note"] = "; ".join(dict.fromkeys(b["notes"]))
    if any(n.startswith(("trimmed", "self")) for n in b["notes"]):
        r["ring"] = ring(b["poly"])
        if b["poly"].interiors: r["holes"] = [[geo(q) for q in h.coords] for h in b["poly"].interiors]
    ways[str(b["id"])] = r
summary = {"outlines": len(items), "overlappingPairsBefore": len(before), "overlapAreaBefore": round(sum(a for a, *_ in before)), "overlappingPairsAfter": len(left), **{k: log[k] for k in ("dropped", "trimmed", "stacked")},
           "roadsThroughBuildingsBefore": crossing, "roadsNarrowed": log["narrowed"], "onewayInferred": len(one), "heights": dict(collections.Counter(w["by"] for w in ways.values() if "by" in w))}
out = {"note": "Written by scripts/audit-cbd-outlines.py from data/cbd-osm-snapshot.json. h = height in metres; by = its basis; base = bottom of the volume.", "summary": summary}
body = lambda d: "{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, separators=(",", ":"), ensure_ascii=False) for k, v in d.items()) + "\n}"
(root / "data/cbd-plan.json").write_text(json.dumps(out, ensure_ascii=False)[:-1] + ',\n"ways":' + body(ways) + ',\n"roads":' + body(roads) + "}\n")
print(json.dumps(summary, indent=1)); print("largest before", [(a, elements[i]["tags"].get("name"), i, elements[j]["tags"].get("name"), j) for a, i, j in before[:14]])
if left: print("LEFT", [(round(a, 2), b["id"], o["id"]) for a, b, o in left[:20]])
