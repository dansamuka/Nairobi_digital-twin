# UoN Main Campus digital twin

- Scope: Main Campus academic precinct and western Chancellor's Court context. The UoN handbook describes University Way/Nyerere Road, Harry Thuku Road, Mamlaka Road and Nairobi River as the broad campus bounds. This scene is a focused interpretation, not a legal campus boundary.
- Projection: EPSG:4326 to EPSG:32737, campus-local origin; one scene unit = one metre.
- Five landmarks have mapped reference coordinates and OSM way IDs (Towers, Great Court, Gandhi Wing, Education Building, JKML). Taifa Hall, Main Administration Block and Chancellor's Court are map-inferred and marked approximate unless a named OSM way is matched. Links to university and location references are in the data module and each inspector.
- Runtime Overpass geometry: only closed valid landmark way polygons are consumed; named road centerlines and mapped footpaths are optional. OSM contributor attribution and ODbL apply. The source status reports matches, not a blanket claim of accuracy.
- Fallback: reference-point-based rectangular massing, schematic road/path centerlines and approximate lawn edges. Western court placement is provisional. Tree positions are mapped if available, otherwise illustrative; canopy shape/size is always stylized. Tower massing height is the OSM-derived 66 m reference reported on Wikidata Q113555886, not independently surveyed. Other heights are procedural.
- No interiors, campus boundary survey, verified tree canopy footprints, photogrammetry, or exact façade geometry are claimed.
- Runtime: separate lazy-loaded campus renderer, no new dependencies; renders only on camera/layer/lighting/geometry changes and only while visible. CBD animation is gated when hidden.
- Validation: `npm run check` includes campus registry checks; `npm run build` compiles the module. Browser review should exercise both the offline and sourced paths, tab switching and mobile controls.

## Photo-referenced rendering
The enhanced view adds original procedural concrete, stone, tile, asphalt, pavers and turf materials, a synthetic daylight environment for reflections, directional shadows, and batched facade, landscape and road details. Presets include Courtyard and Street-level. It uses the existing Three.js dependency; all visual detailing is generated locally with no imagery downloads at runtime.

Visual references (architectural vocabulary, not traced or texture-mapped photographs):
- [UoN Towers, university project office](https://ipmo.uonbi.ac.ke/node/259): blue glazing, pale piers, recessed bays and roof crown.
- [University academic division, campus views](https://academics.uonbi.ac.ke/node/374): modernist facade grids, concrete screens, landscaped campus and Great Court.
- [Jomo Kenyatta Memorial Library](https://uonlibrary.uonbi.ac.ke/basic-page/jomo-kenyatta-memorial-library) and [physical resources](https://uonlibrary.uonbi.ac.ke/basic-page/physical-resources): pale cladding, ribbon windows and sheltered glazed entrance.
- [University Dean of Students](https://academics.uonbi.ac.ke/sections/dean-students): warmer cladding and glazed entrance vocabulary.

Other buildings are interpretive campus-style architecture. Building facade bay repetitions, roof masses, hedges, flowers, lane paint, sidewalks, and canopy shapes are illustrative. No new coordinates or measured heights are inferred from the photographs, and this is not a photogrammetric replica.
