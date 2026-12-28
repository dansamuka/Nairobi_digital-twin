#!/usr/bin/env python3
"""Build the offline campus snapshot from an OSM 0.6 XML map download.

Usage: python scripts/extract-campus-osm.py /path/to/area.osm YYYY-MM-DD [output.json]
Download URL and display bounds are deliberately distinct: complete ways that
cross the display boundary are retained, not invented or truncated in the data.
"""
import datetime
import json
import pathlib
import sys
import xml.etree.ElementTree as ET

BOUNDS = (-1.2829, 36.8095, -1.2758, 36.8205)
URL = "https://api.openstreetmap.org/api/0.6/map?bbox=36.8090,-1.2850,36.8220,-1.2750"
if len(sys.argv) not in (3, 4):
    raise SystemExit(__doc__)
root = ET.parse(sys.argv[1]).getroot()
raw_bounds = root.find("bounds")
expected = (-1.2850,36.8090,-1.2750,36.8220)
if raw_bounds is None or any(abs(float(raw_bounds.attrib[k])-v)>1e-7 for k,v in zip(("minlat","minlon","maxlat","maxlon"),expected)):
    raise ValueError(f"Expected OSM download bounds {expected}; source URL would otherwise be incorrect")
extracted = datetime.date.fromisoformat(sys.argv[2]).isoformat()
nodes = {int(n.attrib["id"]): n for n in root.findall("node")}
ways = {int(w.attrib["id"]): w for w in root.findall("way")}
def tags(e):
    # Preserve spatial/architectural and identity tags without duplicating
    # unrelated contact, Wi-Fi, language variants or other metadata.
    keys = {"name", "short_name", "alt_name", "building", "building:part", "building:levels",
            "building:colour", "building:material", "height", "min_height", "roof:height",
            "roof:shape", "roof:colour", "roof:material", "roof:direction", "roof:orientation",
            "place", "landuse", "leisure", "sport", "natural", "amenity", "highway", "footway", "junction",
            "surface", "bridge", "tunnel", "layer", "level", "covered", "lanes", "oneway",
            "width", "sidewalk", "sidewalk:left", "sidewalk:right", "crossing", "crossing:markings",
            "barrier", "area", "access", "service", "operator", "type", "backrest", "armrest",
            "material", "colour", "seats", "description", "floors", "ref", "tourism"}
    return {t.attrib["k"]: t.attrib["v"] for t in e.findall("tag") if t.attrib["k"] in keys}
def coord(n):
    return [float(n.attrib["lon"]), float(n.attrib["lat"])]
def geometry(w):
    ids = [int(x.attrib["ref"]) for x in w.findall("nd")]
    return [coord(nodes[i]) for i in ids] if all(i in nodes for i in ids) else []
def touches(g):
    s, w, n, e = BOUNDS
    return bool(g) and min(x[0] for x in g) <= e and max(x[0] for x in g) >= w and min(x[1] for x in g) <= n and max(x[1] for x in g) >= s
def wanted(t):
    return t.get("place") == "square" or t.get("tourism") == "hotel" or any(k in t for k in ("building", "building:part", "highway", "landuse", "leisure")) or t.get("natural") in {"tree","wood","tree_row","grassland","water"} or t.get("barrier") in {"hedge","kerb","wall","fence","gate","bollard"} or t.get("amenity") in {"parking","fountain","bench","shelter","university"}
selected = {i for i, w in ways.items() if wanted(tags(w)) and touches(geometry(w))}
relations = []
for r in root.findall("relation"):
    t = tags(r)
    if not (t.get("type") == "building" or t.get("type") == "multipolygon" and t.get("building")):
        continue
    members = [{"type": x.attrib["type"], "ref": int(x.attrib["ref"]), "role": x.attrib["role"]} for x in r.findall("member")]
    if not any(m["type"] == "way" and m["ref"] in ways and touches(geometry(ways[m["ref"]])) for m in members):
        continue
    if not all(m["type"] != "way" or m["ref"] in ways and geometry(ways[m["ref"]]) for m in members):
        continue
    selected.update(m["ref"] for m in members if m["type"] == "way")
    relations.append({"id": int(r.attrib["id"]), "version": int(r.attrib["version"]), "tags": t, "members": members})
elements = []
for i, n in nodes.items():
    t = tags(n)
    if touches([coord(n)]) and (t.get("natural")=="tree" or t.get("amenity") in {"bench","shelter","fountain"} or t.get("highway")=="crossing" or t.get("barrier") in {"gate","bollard"}):
        lon, lat = coord(n)
        elements.append({"type":"node","id":i,"version":int(n.attrib["version"]),"tags":t,"lon":lon,"lat":lat})
for i in sorted(selected):
    w = ways[i]
    g = geometry(w)
    if len(g) >= 2:
        elements.append({"type":"way","id":i,"version":int(w.attrib["version"]),"tags":tags(w),"geometry":g})
metadata = {"source":"OpenStreetMap API 0.6 map extract","sourceUrl":URL,"extracted":extracted,"license":"ODbL-1.0","attribution":"© OpenStreetMap contributors","licenseUrl":"https://www.openstreetmap.org/copyright","bbox":list(BOUNDS),"selection":"Campus and adjacent blocks; mapped buildings and building relations, road/footpath alignments, landscape, benches, crossings and covered structures; full way geometry preserved."}
p = pathlib.Path(sys.argv[3]) if len(sys.argv)==4 else pathlib.Path(__file__).resolve().parents[1] / "data/campus-osm-snapshot.json"
def compact(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))
p.write_text('{"metadata":'+compact(metadata)+',\n"elements":[\n'+',\n'.join(map(compact,elements))+'\n],\n"relations":'+compact(relations)+'}\n', encoding="utf-8")
print(f"{len(elements)} features; {len(relations)} building relations; {p.stat().st_size} bytes")
