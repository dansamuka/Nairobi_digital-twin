# UoN campus and immediately surrounding blocks — spatial and architectural audit

## Coverage and source

Pinned **28 December 2026** OpenStreetMap API 0.6 extract, [original bounding-box download](https://api.openstreetmap.org/api/0.6/map?bbox=36.8090,-1.2850,36.8220,-1.2750). Display extent in WGS84 south/west/north/east: **−1.2829, 36.8095, −1.2758, 36.8205**, approximately 1.22 × 0.79 km. This contains the previous Main Campus / Chancellor's Court extent, adjoining blocks across University Way, Harry Thuku Road, State House Road/Mamlaka Road and Uhuru Highway. The complete original way geometries are retained; road display geometry is clipped only to the display extent. The OSM dataset is ODbL 1.0, © OpenStreetMap contributors ([attribution and licence](https://www.openstreetmap.org/copyright)).

Reproduce the extract from the downloaded XML: `python scripts/extract-campus-osm.py <extract.osm> 2026-12-28`. Use the actual extraction date for another snapshot. No runtime OSM/API call is needed. An audit against the previous pinned snapshot found no changed geometries among the retained features.

| Source coverage | Count in new snapshot/render plan |
| --- | ---: |
| OSM features (nodes and ways) | 1,247 |
| Building relations | 18 |
| Additional rendered building outlines / relation parts (excluding the main landmark registry) | 492 (previously 86) |
| Context records with explicit OSM height | 26 |
| Context records with OSM building levels | 95 (overlaps height count) |
| Context records with tagged roof shape / roof colour | 9 / 40 |
| Linear road ways | 232 |
| Linear pedestrian ways | 93, including three detailed bridge/stair ways |
| Pedestrian area outlines | 6 |
| Below-grade ways | 10 |
| Main Expressway segments (elevated clipped render segments) | 5 |
| University Way roundabout arcs | 4 |
| Bench nodes / hedge ways / roof or carport outlines | 28 / 9 / 9 |
| Kerb, fence, wall ways | 40 |
| Individual mapped tree nodes | 166 |

Counts cover only the available map extract and its display extent, not every real-world building or amenity. There may be incomplete/outdated OSM outlines, missing buildings, or untagged facilities. A building relation can have several outlines/parts. An OSM height is reported, not surveyed by this project. OSM data and visible architecture from photographs have separate confidence levels.

## Main campus details

- Original landmark models, fountain, Hyslop screen/artwork, Science Theatre roof, Administration architecture, main gate and detailed footbridge are retained.
- The former synthetic Great Court perimeter hedge is replaced by mapped hedge alignments/polygons, including source ways [1302563005](https://www.openstreetmap.org/way/1302563005) and [1302563009](https://www.openstreetmap.org/way/1302563009). Canopy heights/texture are procedural. The university's [campus aerial](https://humanresource.uonbi.ac.ke/) is the visual reference for the landscaped court.
- Walkways, plaza polygons, tagged sidewalks, open roof/carport outlines and covered footway segments use the source geometry. Roof slabs have estimated supporting posts; covered routes inside structures are not assigned duplicate roofs. Tagged below-grade corridors are not rendered as surface trails; use the **Below-grade paths** toggle for a clearly labelled schematic overlay. The actual tunnel opening dimensions, accessible gradients and stair risers are not known.
- Benches are located at the 28 OSM points, including JKML/court locations; a specific four-seat wooden bench has mapped material/backrest metadata. Others use conservative concrete seat forms, with orientation derived from nearby footpaths. These are not replicas of undocumentable furniture designs. Kerbs, fences, walls and open shade outlines have map-measured horizontal alignments and interpreted cross-sections.
- Individual tree positions are mapped. Further visual canopies within mapped woods and tree rows represent documented vegetation areas, not independently mapped individual trees.
- Marked crossings are not fabricated from crossing point tags alone. Paving materials, lane paint, road width where untagged, fixture dimensions and landscaping species remain estimates.

## Adjacent buildings and roads

- The expanded footprint dataset includes adjoining city blocks and named buildings such as Anniversary Towers, Kenya National Theatre, St Paul's University Chapel, View Park Towers, Maendeleo House, Windsor House, Kenya Methodist University Hub, Norfolk Towers, and nearby UoN halls/hostels. All available named building outlines are inspectable; labels are collision-managed.
- Multipolygon buildings retain mapped courtyard openings (e.g. Mamlaka A/B, Hall 10/11, Box, Uniafric House). Explicit relations distinguish mapped upper masses from podiums where sufficient source tags exist (e.g. Hazina Trade Centre, Hazina Towers, Nginyo Towers, View Park Towers and Yala Towers). Other ambiguous or incomplete building parts are not double-extruded. Mercantile House has a mapped upper mass over an unmeasured lower base.
- The context renderer uses mapped height in preference to storey-derived height, mapped roof shapes/colours, and tagged building colour/material when present. Unknown context heights, façade bays and roof forms remain representative. Roof shape tags establish a type, not a survey-grade ridge or roof pitch.
- Four neighbouring landmarks receive individually researched elements: [Anniversary Towers owner photographs](https://www.kenyare.co.ke/about-us/property-investments/anniversary-towers-nairobi) and [UoN architectural study p. 48](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/d9f0f6ab-18ae-4ddd-95b9-a47ba06f6d03/content#page=48) document reflective blue glass, pale vertical ribs and twin stepped crowns; [St Paul's group strategic plan p. 24](https://stpaulshg.org/shared-files/3403/?Strategic+plan+2017-2020.pdf=#page=24) shows the chapel's steep roof and white structural ribs; [Kenya National Theatre recent exterior](https://www.bignewsnetwork.com/news/278859018/kenya-nairobi-chinese-new-year-celebrations) shows the red marquee. [Fairmont The Norfolk’s brochure](https://pub-mediabox-storage.rxweb-prd.com/exhibitor/products/exh-9c34157f-95b6-4b5c-9ffd-3300afde54fc/product-documents/pro-0dae4fba-a0f0-401e-869c-b7bd243908d1/21e67cae-d939-4faa-ab63-cf753ed95c95.pdf#page=1) documents the low-rise brick and red tile vocabulary; the main wing association is inferred from its inclusion within [mapped hotel premises](https://www.openstreetmap.org/way/83245285), not a separately confirmed named building. These are source-informed procedural reconstructions, not surveyed or photogrammetric replicas.
- Uhuru Highway and University Way retain separate mapped carriageway centerlines and tagged lane counts. The current **University Way Round About** is composed of four connected OSM ways, [1153349815](https://www.openstreetmap.org/way/1153349815), [1158813839](https://www.openstreetmap.org/way/1158813839), [1158813840](https://www.openstreetmap.org/way/1158813840), and [1158814388](https://www.openstreetmap.org/way/1158814388). The island is inferred inward from the actual ring, not an arbitrary new circular junction.
- Nairobi Expressway centreline and ramp alignments follow the mapped motorway/motorway-link ways, including bridges tagged `yes` and `viaduct`. The main deck is vertically separated from ground lanes, with estimated barriers, clearance, ramps and piers. Layer tags indicate relative ordering, not actual elevation; engineering ramp gradients, exact support positions, road cross-sections and island limits are not verified. Piers avoid mapped at-grade carriageways/buildings where feasible.
- New camera presets focus on the University Way roundabout, Expressway and campus environs. The existing orbit, pan, zoom, time-of-day, road, foliage and activity controls continue to operate. No runtime dependencies are added.

## Verification and limitations

`npm run check` includes `scripts/validate-campus-public-realm.mjs`, checking source features, four connected roundabout arcs, bridge/tunnel classification, mapped courtyard holes, roof bounds, benches, landscaping, supported shading, finite merged geometry and the preserved bridge route; the existing architecture, heritage and science tests remain in place. The production Chrome smoke test in the validation workflow exercises WebGL initialization, presets, inspector, below-grade overlay and both tabs with outside requests blocked. A local attempt was blocked by the unavailable browser binary; the workflow is the runtime gate. `npm run build` verifies the self-contained static bundle.

This pass is a geospatially anchored, photo-informed visual digital twin. Exact architectural replication of all adjacent façades, bench designs, roof pitches, landscaping and elevated-road structures needs a verified site survey, current high-resolution aerial imagery, façade elevations or terrestrial photogrammetry. Undocumented details are labelled as interpretations rather than fabricated measurements.
