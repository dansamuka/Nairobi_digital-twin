# UoN campus spatial audit — 2026-12-28

## Method and dataset

- Downloaded the [OpenStreetMap API v0.6 map extract](https://api.openstreetmap.org/api/0.6/map?bbox=36.8100,-1.2820,36.8190,-1.2765) successfully (HTTP 200). Source scope expanded to include the true Chancellor's Court, western sports grounds and Central Catering Unit (CCU). The older bounding box excluded most of the court to the north and west.
- Converted the XML to [source-linked offline data](../data/campus-osm-snapshot.json) with `scripts/extract-campus-osm.py`, preserving WGS84 vertices, source way/node IDs, element versions, relevant map tags, building relation 19280751, extraction date, scope and attribution. The input is an OSM data extract, not satellite imagery, a traced Google map or a survey.
- Cross-checked names and spatial relationships against the [University of Nairobi study-site map, p. 29](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/6a037ddf-975c-4960-b35a-88f68332554a/content#page=29), [Taifa Hall procurement specification, p. 70](https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2022-06/TENDER%20FOR%20SUPPLY%20%2CDELIVERY%20AND%20INSTALLATION%20OF%20AUDIO%20VISUAL%20AND%20LIVESTREAMING%20EQUIPMENT.pdf#page=70), [Dean of Students office location](https://academics.uonbi.ac.ke/sections/dean-students), [Chancellor's Court graduation announcement](https://clinicalstudies.uonbi.ac.ke/event/university-nairobi-63rd-graduation-ceremony) and the campus aerial photograph referenced in the [university HR site](https://humanresource.uonbi.ac.ke/). The study map's textual and visual description was accessible; its scanned PDF image could not be downloaded independently. It was used only for relative location/identity corroboration, not to derive geometry.
- All modeled source footprints are rendered from the pinned extract projected to UTM 37S, including irregular shapes and the rotated campus grid. The point/area centroid is calculated from the source geometry, not the arithmetic mean of repeated vertices or a schematic rectangle.
- Distances below are planimetric distances in projected metres between the previous **configured fallback point** and the new mapped footprint-area centroid or fountain point. They are not a survey accuracy assessment or necessarily a displacement from the prior successful live OSM render. Footprint areas are calculated from projected polygons and rounded.

## Landmark audit

| Landmark | Prior fallback lat, lon | Updated lat, lon | Source element and confidence | Approx. displacement | Mapped area |
| --- | --- | --- | --- | ---: | ---: |
| UoN Towers | -1.2791100, 36.8165100 | -1.2792420, 36.8164373 (corrected, see below) | [1408251906](https://www.openstreetmap.org/way/1408251906), high-rise building part, relation [19280751](https://www.openstreetmap.org/relation/19280751) | 17.3 m | 842 m² |
| Great Court | -1.2798000, 36.8166500 | -1.2798206, 36.8166232 | [79622541](https://www.openstreetmap.org/way/79622541), named grass outline | 3.8 m | 4,865 m² |
| Taifa Hall | -1.2795000, 36.8171300 | -1.2796540, 36.8174222 | [1302548203](https://www.openstreetmap.org/way/1302548203), unnamed candidate opposite American Wing and next to Gandhi Wing; identity inferred | 36.7 m | 511 m² |
| Mahatma Gandhi Wing | -1.2799800, 36.8173300 | -1.2800242, 36.8173302 | [1580259992](https://www.openstreetmap.org/way/1580259992), named outline (OSM spelling “Ghandhi”) | 4.9 m | 1,640 m² |
| Education Building | -1.2796200, 36.8162300 | -1.2796111, 36.8162372 | [79418479](https://www.openstreetmap.org/way/79418479), named outline | 1.3 m | 1,009 m² |
| Jomo Kenyatta Memorial Library | -1.2801300, 36.8158000 | -1.2800981, 36.8158253 | [79418528](https://www.openstreetmap.org/way/79418528), named outline | 4.5 m | 3,291 m² |
| Main Administration Block | -1.2793100, 36.8169400 | -1.2794032, 36.8168657 | [79622529](https://www.openstreetmap.org/way/79622529), unnamed candidate along north side of Great Court; identity inferred | 13.2 m | 1,586 m² |
| Fountain of Knowledge | -1.2801500, 36.8169400 | -1.2802616, 36.8168323 | [4435945968](https://www.openstreetmap.org/node/4435945968), unnamed fountain point; identity inferred from proximity and aerial context | 17.2 m | Point only |
| Chancellor's Court | -1.2792000, 36.8138000 | -1.2778822, 36.8123822 | [1302874731](https://www.openstreetmap.org/way/1302874731), named square northwest of original proxy | 214.8 m | 8,473 m² |

## Other corrections

- **Towers:** The OSM relation separates a 22-storey high-rise part (1408251906) from a six-storey lower podium (1408833838). Previously the 66 m tower could be extruded over the whole named outline (1408251907, about 2,454 m²). The tower and podium are now separately modeled; the parent and overlapping subparts are not duplicated. Height 66 m is map reported; podium height is estimated from six tagged storeys.
- **Roads:** University Way (8 source ways), Uhuru Highway (4), Harry Thuku Road (2), State House Road (3) and Slip Road University Way (3) use mapped centre lines. Dual carriageway geometries are retained separately. Where widths are not mapped, a tagged lane count or road class provides an approximate display width. Bridge height and paint are illustrative. Full OSM line data is preserved; the scene clips road display to the extraction bounds.
- **Context:** 88 other mapped building outlines are rendered, including the podium, Hyslop Building, Science Theatre, 8-4-4 Building, CCU, Graduation Square Pavilion, Mechanical Engineering Building and American Wing. Named anchors can be inspected. This count includes nearby structures, not an inventory of university-owned buildings. OSM building parts are not rendered as overlapping duplicates of their modeled parents.
- **Landscape:** The Great Court and Chancellor's Court use mapped irregular polygons, 59 mapped pedestrian way segments and 77 mapped trees. Additional mapped green spaces and parking polygons are represented. Trees' species, canopy sizes and ornamental hedges are illustrative. Fountain basin shape and sculpture heading are not surveyed.
- **Offline baseline:** The campus view uses the bundled snapshot consistently, not a network-dependent OSM API request or fallback rectangular layout. The source badge reports extraction date. The inspector separates geometric source from uncertain building identity. A north-up map-audit camera and a full-campus aerial preset expose layout relationships.

## Building overlap audit

`scripts/validate-campus-overlaps.mjs` builds all 500 buildings and building parts as the page does, plus the gates, boundary walls and footbridge, and tests every close pair triangle by triangle with 2 cm of slack. It also looks for parts hidden wholly inside a neighbour. It runs in `npm run check`.

The mapped outlines themselves do not overlap at ground level; the five coincident pairs in the extract are towers standing on their own podiums. The faults were in the models, which reached beyond their outlines:

| Pair | Cause | Correction |
| --- | --- | --- |
| Administration / Towers | Displaced tower outline, up to 2.4 m into Administration | Tower moved to its photographed position (next section); Administration is a full rectangle |
| Administration / Towers podium | Rear canopy, sunshade and roof overhang | Drawn in over the two western rear bays |
| Education / Towers | North end squared off; tower base and coping bands too wide | Stepped mapped end; tower base and bands keep to the outline |
| Towers / podium | Windows and bands on the shared wall | Omitted on party walls |
| Taifa Hall / Gandhi Wing | Entrance canopy 3.8 m deep | 3.0 m deep |
| Gandhi Wing / blue-roofed building | Eaves into the wing, 0.46 m gap | No eaves or windows on that side |
| Faculty offices / laboratories | Roof overhang and trim across a shared wall | Omitted on the shared wall |
| Main Gate / guardhouse and carport | Gatehouses drawn over both | Inferred gate position moved 2.7 m towards University Way |

Trees, vehicles and street furniture are outside this check.

## Towers and Administration: outline correction

The mapped tower part cut a recess into Administration's west end. Two satellite views show a complete rectangular roof with a straight west end, so the recess is not real. A 66 m tower leans across its surroundings in aerial imagery, and the outline appears to have been traced with that displacement.

- **Shape:** traced from the tower roof in Esri World Imagery, about 0.3 m per pixel.
- **Position:** solved from the [Great Court photograph](https://ipmo.uonbi.ac.ke/node/259), using Administration's piers and gables to locate the camera. Solutions put the ground position 6.2 to 8.4 m east and 1.6 to 2.3 m north of the visible roof. The 5.5 m east and 2.0 m north used here is slightly under that range, because the tower cannot stand inside Administration. Expected error is 1 to 2 m.
- **Result:** the tower stands about 5 to 6 m west of its mapped outline. Administration's end recesses are removed. Its eight gables are confirmed by nine piers in the front photograph.
- **Also corrected:** octagonal helipad, extent of the taller east core, and the taller podium block behind it (25 m, by proportion).

`data/campus-osm-snapshot.json` is unchanged. Replacement outlines are in `data/campus-outline-corrections.json`. The tower interior plans keep the original mapped outline they were fitted to.

## Residual uncertainty

The geometry has been matched to published OSM data; OSM is community-mapped, not a certified cadastral or engineering survey. In particular, the Administration Block and Taifa Hall exact building associations still require on-site or campus facilities-map confirmation, and the unnamed fountain node's identity is inferred. Roof forms, heights (except explicitly OSM-reported values), sculptures, and most road widths are visual estimates. An authoritative georeferenced university facilities plan or survey should replace those assumptions if made available.

## Update and validation

1. Obtain the OSM API XML extract for the same bounds and preserve the extraction date.
2. Run `python scripts/extract-campus-osm.py raw.osm YYYY-MM-DD data/campus-osm-snapshot.json`.
3. Review every landmark's source ID, centroid and any changed source identity; review the map and update registry coordinates and audit evidence before release.
4. Run `npm run check` and `npm run build`. Checks verify source metadata and versions, all nine landmark locations and confidence states, outline centroid proximity, mapped tower part and parent suppression, western court position relative to Great Court, source road coverage and clipping, context footprints, and roof/fountain geometry.

Source data: © OpenStreetMap contributors, [Open Database License](https://www.openstreetmap.org/copyright). The source-linked derived database is separately available in the repository at `data/campus-osm-snapshot.json` under ODbL 1.0; app code and original procedural artwork are distinct.
