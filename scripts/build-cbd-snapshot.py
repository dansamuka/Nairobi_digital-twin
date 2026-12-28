#!/usr/bin/env python3
"""Build the offline CBD snapshot from two published OpenStreetMap extracts.

Usage: python scripts/build-cbd-snapshot.py BUILDINGS.geojson ROADS.geojson TAGGED.json [output.json]

BUILDINGS and ROADS: github.com/Samuel-Kasusya/nairobi-3d-city (Overpass, July 2026).
TAGGED: github.com/drwjkirkpatrick-web/ascii-city nairobi_osm.json (ways with full tags).
The campus snapshot in this repository supplies newer tags where it overlaps.
Only OpenStreetMap data (ODbL) is taken; geometry is never edited here.
"""
import collections, json, math, pathlib, sys

if len(sys.argv) not in (4, 5):
    raise SystemExit(__doc__)
BBOX = (-1.2956, 36.8118, -1.2785, 36.8305)  # south, west, north, east
KEYS = {"name", "short_name", "alt_name", "old_name", "building", "building:part", "building:levels", "building:colour", "building:material",
        "height", "min_height", "roof:height", "roof:shape", "roof:colour", "roof:material", "roof:levels", "landuse", "leisure", "natural", "water",
        "amenity", "highway", "footway", "junction", "surface", "bridge", "tunnel", "layer", "covered", "lanes", "oneway", "width", "sidewalk",
        "crossing", "barrier", "area", "access", "service", "operator", "tourism", "historic", "religion", "start_date", "railway", "ref", "parking"}
root = pathlib.Path(__file__).resolve().parent.parent
load = lambda p: json.loads(pathlib.Path(p).read_text())
buildings, roads, tagged = load(sys.argv[1])["features"], load(sys.argv[2])["features"], load(sys.argv[3])
campus = {e["id"]: e for e in load(root / "data/campus-osm-snapshot.json")["elements"] if e["type"] == "way"}
nodes = tagged["nodes"]
line = lambda w: [[nodes[str(i)]["lon"], nodes[str(i)]["lat"]] for i in w["nodes"]]
ways = {int(w["id"]): {"tags": w["tags"], "geometry": line(w)} for w in tagged["ways"]}
keep = lambda t: {k: str(v) for k, v in t.items() if k in KEYS and v not in (None, "")}
def touches(g):
    s, w, n, e = BBOX
    return min(p[0] for p in g) <= e and max(p[0] for p in g) >= w and min(p[1] for p in g) <= n and max(p[1] for p in g) >= s
out, count = {}, collections.Counter()
for f in buildings:
    p, rings = f["properties"], f["geometry"]["coordinates"]
    if not touches(rings[0]) or p["id"] in out and len(out[p["id"]]["geometry"]) >= len(rings[0]):
        continue
    tags = {"building:part" if p["part"] else "building": p["building"] or "yes", "name": p["name"], "height": p["height"], "building:levels": p["levels"], "min_height": p["minHeight"]}
    richer = (ways.get(p["id"]) or {}).get("tags", {}), (campus.get(p["id"]) or {}).get("tags", {})
    for t in richer:
        tags.update(t)
    if p["part"]:
        tags.pop("building", None) if tags.get("building:part") else None
    e = {"type": "way", "id": p["id"], "tags": keep(tags), "geometry": rings[0]}
    if len(rings) > 1:
        e["holes"] = rings[1:]
    out[p["id"]] = e; count["buildings"] += 1
# Ways with tags: every kind other than buildings, plus buildings only that extract has.
sign = lambda g: (tuple(g[0]), tuple(g[-1]), len(g))
for source, items in (("tagged", ways.items()), ("campus", campus.items())):
    for i, w in items:
        t, g = w["tags"], w["geometry"]
        if len(g) < 2 or not touches(g) or i in out and source == "tagged":
            continue
        kind = next((k for k in ("building", "building:part", "highway", "railway", "leisure", "landuse", "natural", "barrier") if k in t), "parking" if t.get("amenity") == "parking" else None)
        if not kind or kind == "landuse" and t["landuse"] not in ("grass", "forest", "village_green", "recreation_ground", "flowerbed"):
            continue
        if kind in ("building", "building:part") and i not in out and source == "campus":
            continue  # superseded: the July extract no longer has it
        if i in out:
            if kind not in ("building", "building:part"):
                out[i]["tags"].update(keep(t))
            continue
        out[i] = {"type": "way", "id": i, "tags": keep(t), "geometry": g}; count[kind] += 1
pair = lambda a, b: tuple(sorted((tuple(a), tuple(b))))
drawn = {k: {pair(a, b) for e in out.values() if k in e["tags"] for a, b in zip(e["geometry"], e["geometry"][1:])} for k in ("highway", "railway")}
# Remaining roads, railways and parks have no way ID in their extract: numbered below zero.
nid = -1
for f in roads:
    p, g = f["properties"], f["geometry"]["coordinates"]
    if p["kind"] == "park":
        g = g[0]
        if touches(g) and not any("leisure" in e["tags"] and sign(e["geometry"]) == sign(g) for e in out.values()):
            out[nid] = {"type": "way", "id": nid, "tags": keep({"leisure": "park", "name": p.get("name")}), "geometry": g}; nid -= 1; count["park"] += 1
        continue
    if not touches(g):
        continue
    # Only stretches that no tagged way covers; streets are often split differently.
    key, run, runs = "railway" if p["kind"] == "rail" else "highway", [], []
    for a, b in zip(g, g[1:]):
        if pair(a, b) in drawn[key]:
            run = []
            continue
        if not run:
            run = [a]; runs.append(run)
        run.append(b); drawn[key].add(pair(a, b))
    for r in runs:
        if not touches(r):
            continue
        out[nid] = {"type": "way", "id": nid, "tags": keep({"railway": "rail"} if p["kind"] == "rail" else {"highway": p["class"], "name": p.get("name")}), "geometry": r}
        nid -= 1; count["rail without ID" if p["kind"] == "rail" else "road without ID"] += 1
points = [{"type": "node", "id": int(i), "lat": n["lat"], "lon": n["lon"], "tags": keep(n["tags"])} for i, n in nodes.items() if n["tags"].get("natural") == "tree" or n["tags"].get("highway") in ("crossing", "traffic_signals") or n["tags"].get("amenity") in ("bench", "fountain")]
known = {p["id"] for p in points}
points += [e for e in load(root / "data/campus-osm-snapshot.json")["elements"] if e["type"] == "node" and e["id"] not in known and (e["tags"].get("natural") == "tree" or e["tags"].get("highway") == "crossing")]
points = [p for p in points if BBOX[0] <= p["lat"] <= BBOX[2] and BBOX[1] <= p["lon"] <= BBOX[3]]
count["nodes"] = len(points)
data = {"metadata": {"source": "OpenStreetMap, through two published extracts and the campus snapshot", "extracted": "2026-07-19", "taggedExtract": "2026-11-27",
        "sources": ["https://github.com/Samuel-Kasusya/nairobi-3d-city", "https://github.com/drwjkirkpatrick-web/ascii-city", "data/campus-osm-snapshot.json"],
        "license": "ODbL-1.0", "attribution": "© OpenStreetMap contributors", "licenseUrl": "https://www.openstreetmap.org/copyright", "bbox": BBOX,
        "selection": "Buildings and building parts, roads and paths, railways, parks, water, planting, parking and barriers. Negative IDs mark features whose extract carried no OSM ID."},
        "elements": [*sorted(out.values(), key=lambda e: e["id"]), *points]}
target = pathlib.Path(sys.argv[4]) if len(sys.argv) == 5 else root / "data/cbd-osm-snapshot.json"
body = ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in data["elements"])
target.write_text('{"metadata":' + json.dumps(data["metadata"], ensure_ascii=False) + ',\n"elements":[\n' + body + "\n]}\n")
print(target, target.stat().st_size, dict(count))
