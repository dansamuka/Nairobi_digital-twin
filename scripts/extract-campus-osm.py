#!/usr/bin/env python3
"""Convert a downloaded OSM API /map XML extract to a scoped campus snapshot.
Input is explicitly supplied; no external dependency or live network at build.
Usage: python scripts/extract-campus-osm.py raw.osm YYYY-MM-DD data/campus-osm-snapshot.json
"""
import json, sys, xml.etree.ElementTree as ET
from collections import Counter
from datetime import date
from pathlib import Path

if len(sys.argv)!=4:
    raise SystemExit(__doc__)
raw,extracted,out=sys.argv[1:]
date.fromisoformat(extracted)
root=ET.parse(raw).getroot()
bounds=root.find('bounds')
bbox=[float(bounds.get(k)) for k in ('minlat','minlon','maxlat','maxlon')]
expected=[-1.282,36.810,-1.2765,36.819]
if any(abs(x-y)>1e-7 for x,y in zip(bbox,expected)):
    raise ValueError(f'Expected campus extract {expected}, got {bbox}')
nodes={n.get('id'):[float(n.get('lon')),float(n.get('lat'))] for n in root.findall('node')}
def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
def scoped(p):
    lon,lat=p
    # Both main academic/engineering blocks and the western sports/CCU precinct.
    return (36.8143<=lon<=36.81835 and -1.28095<=lat<=-1.2780) or (36.8110<=lon<=36.81435 and -1.27950<=lat<=-1.27655)
def inbounds(p):return bbox[1]<=p[0]<=bbox[3] and bbox[0]<=p[1]<=bbox[2]
def intersects_scope(g):
    if any(scoped(p) for p in g):return True
    # A large enclosing feature may have vertices outside the precinct.
    lo,hi=min(p[0] for p in g),max(p[0] for p in g)
    south,north=min(p[1] for p in g),max(p[1] for p in g)
    return any(lo<=e and hi>=w and south<=n and north>=s for w,s,e,n in [(36.8143,-1.28095,36.81835,-1.2780),(36.8110,-1.27950,36.81435,-1.27655)])
major={'University Way','Uhuru Highway','Harry Thuku Road','State House Road','Slip Road University Way','Museum Hill Exit A'}
wanted={'building','building:part','building:levels','height','min_height','roof:shape','name','short_name','highway','lanes','width','bridge','layer','oneway','landuse','leisure','natural','amenity','place','surface','sport','operator'}
elements=[]
for e in root.findall('way'):
    t=tags(e); refs=[n.get('ref') for n in e.findall('nd')]
    if not refs or any(n not in nodes for n in refs):continue
    g=[nodes[n] for n in refs]
    area=g[0]==g[-1] and len(g)>=4
    midpoint=[sum(p[0] for p in g[:-1] if area)/max(1,len(g)-1),sum(p[1] for p in g[:-1] if area)/max(1,len(g)-1)] if area else None
    # Include complete polygons, not synthetic rectangles. No trimming of
    # footprints or source road coordinates; scene clips long lines to its bbox.
    include=False
    if area and (t.get('building') or t.get('building:part')):
        include=intersects_scope(g) and (scoped(midpoint) or any(scoped(p) for p in g))
    elif area and (t.get('landuse')=='grass' or t.get('place')=='square' or t.get('leisure') in ['park','garden','pitch','sports_centre'] or t.get('amenity')=='parking'):
        include=intersects_scope(g) and (scoped(midpoint) or t.get('name') in ["Chancellor's Court","University of Nairobi Sports Grounds","The Great Court"])
    elif t.get('highway'):
        include=(t.get('name') in major and any(inbounds(p) for p in g)) or (t.get('highway') in ['footway','pedestrian','path','steps','service'] and intersects_scope(g) and any(scoped(p) for p in g))
    elif t.get('natural')=='tree_row':
        include=any(scoped(p) for p in g)
    if not include:continue
    elements.append({'type':'way','id':int(e.get('id')),'version':int(e.get('version')),'tags':{k:v for k,v in t.items() if k in wanted},'geometry':g})
for e in root.findall('node'):
    t=tags(e);p=nodes[e.get('id')]
    if scoped(p) and (t.get('natural')=='tree' or t.get('amenity')=='fountain'):
        elements.append({'type':'node','id':int(e.get('id')),'version':int(e.get('version')),'tags':{k:v for k,v in t.items() if k in wanted},'lon':p[0],'lat':p[1]})
relations=[]
for e in root.findall('relation'):
    t=tags(e)
    if t.get('type')=='building' and any(m.get('ref')=='1408251907' for m in e.findall('member')):
        relations.append({'id':int(e.get('id')),'version':int(e.get('version')),'tags':t,'members':[{'type':m.get('type'),'ref':int(m.get('ref')),'role':m.get('role')} for m in e.findall('member')]})
# Keep all data IDs and map coordinates, ODbL attribution and original area.
meta={'source':'OpenStreetMap API 0.6 map extract','sourceUrl':'https://api.openstreetmap.org/api/0.6/map?bbox=36.8100,-1.2820,36.8190,-1.2765','extracted':extracted,'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors','licenseUrl':'https://www.openstreetmap.org/copyright','bbox':bbox,'selection':'Campus precincts, buildings, main road corridors, paths, greenspace, and point features; full way geometry preserved.'}
data={'metadata':meta,'elements':sorted(elements,key=lambda e:(e['type'],e['id'])),'relations':relations}
Path(out).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print('Snapshot:',Counter(e['type'] for e in elements),'relations:',len(relations),'bytes:',Path(out).stat().st_size)
