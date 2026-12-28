# UoN historic science precinct — architectural study

## Source-linked geometry

The 2026-12-28 OSM snapshot and its projection are unchanged. Two existing generic context footprints are promoted to named landmarks. No additional inferred buildings or duplicate boxes are introduced.

| Building | OSM way | Mapped area | Oriented envelope | Display height |
|---|---:|---:|---:|---|
| Hyslop | [79594296](https://www.openstreetmap.org/way/79594296) | 816 m² | 52.23 × 15.64 m | 16.8 m (estimate) |
| Science Theatre | [79594593](https://www.openstreetmap.org/way/79594593) | 443 m² | 33.13 × 18.79 m | 5.6 m (estimate) |

The map-derived geometric area is not the university's reported plinth or usable floor area. The Science Theatre is represented by its single mapped, rounded double-lobed outline; the two roof lobes are not claimed to be an independently georeferenced Science I/II subdivision.

## Reference review

- [UoN IPMO, Iconic Building](https://ipmo.uonbi.ac.ke/node/259), 2026: Hyslop street-level photo, showing the exposed-concrete circular screen, horizontal blue framework, ground-level V-shaped piers, dark recesses, stone plinth, and prominent ornamental end.
- [archiDATUM end-wall close-up](https://archidatum.com/gallery?id=3456&node=3446): dark central panel with grouped, rounded script-like raised ornamental marks and substantial negative space. [University Finance exterior photograph](https://finance.uonbi.ac.ke/index.php/node/576) and the 2026 IPMO photo show the tall centered panel and large pale angular lines. These are visual references; the exact individual forms, their meaning, artist and orientation of the unphotographed end are not verified.
- [archiDATUM photograph gallery](https://archidatum.com/gallery?id=3455&node=3446): close view of the hollow circular concrete sunshades, colored horizontal bands and angled support piers, plus ornament and vertical scoring on an end wall. Images are used as references only; no copied texture or image is distributed.
- [VarsityFocus, August 2012, p. 37](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/8ac67b74-dd7c-43ca-9590-f3bb5a20399f/content#page=39): dates Hyslop to 1963, explains its former science-block use and then geography use, and references its ornamental motifs and science theatres.
- [UoN main-campus aerial photograph](https://humanresource.uonbi.ac.ke/), 2019 site image: shows the long pale Hyslop roof and lower adjacent double-lobed Science Theatre. The southern roof lobe is pale and the northern one appears darker, both with rounded concrete perimeter fascia. One small roof protrusion is visible on the pale lobe. Actual pitch, material, elevations and rooftop hardware are not measured.
- [UoN procurement, 2024, p. 80](https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=80): describes the Science II theatre as single-storey and documents Hyslop's multilevel nature. This is not a roof drawing or a surveyed height. The OSM name is Science Theatre, not Science II specifically.
- [ETH Studio Basel, Nairobi, Kenya: Migration Shaping the City, pp. 140–141](https://studiobasel.ethz.ch/assets/downloads/NairobiKenya-MigrationShapingtheCity_CC-BY-NC-ND.pdf#page=144): describes the original chemistry building's concrete circular shading screen.

## Implementation

**Hyslop:** Four horizontal tiers of hollow, depth-bearing tube units with recessed reflective glazing, contrasting blue transoms, concrete V-shaped supports, layered masonry plinth, scored end walls, abstract raised ornamental relief, pale roof with a raised central clerestory (highest at mid-length, white fins), read from the university aerial. The graphics refinement uses a bevelled shared hollow ring, vertex-level cavity shading, subtle per-unit color variation, recessed subdivided glazing, weathered aggregate and fine normal/roughness/color maps. The tall raised artwork panel is treated separately: eight original rounded stroke motifs are clustered in asymmetric blocks with deliberate gaps, and irregular pale angular linework is modelled as raised strokes. The dedicated **Hyslop · artwork** camera points at this panel. Ring spacing, art stroke shapes, exact glyph ordering, artist, reverse elevation, piers and glazing are not surveyed; the relief is not a transcription of the real artwork.

**Science Theatre:** Continuous rounded two-lobed silhouette with low massing, pale concrete coping following every OSM perimeter segment, two footprint-clipped inset roof decks, a continuous raised coping band and inner return, narrow transverse roof joint, shallow pale southern crown, darker recessed northern deck and the small pale rooftop protrusion visible in the aerial. Seeded color, surface-normal and roughness maps supply subtle mineral grain, weather staining and seam variation. The roof color/shape cues came from the aerial; its split, height difference, pitch, material, hardware type and openings remain interpreted rather than measured.

Both use the existing Three.js engine and original procedural materials, without external image loads or new packages. The static directional shadow map is refreshed only after geometry, lighting or layer changes; architecture inspection raycasts use the mapped mass proxy rather than testing every instance on pointer movement. The landmark list and dedicated camera presets expose both the architecture and source references. Both remain independently inspectable with OSM way IDs, annotated uncertainty, and roof references.

## Validation

Run `npm run check` and `npm run build`. The geometry validator checks hollow through-tube radius/depth and cavity shading, instanced support and eight grouped relief types, shared PBR texture maps, finite geometry, mapped building identity, inset deck/coping coverage (no excess plan area), northern/southern level separation, roof curvature, no duplicate context footprints, scene extent, source references and picking metadata. Existing spatial, roof clipping and fountain tests also remain in place. The scope is the two adjacent buildings at the historic Hyslop science precinct; other science facilities on other campuses and the separate Nuclear Science building near Engineering are not reconstructed in this update.

## Graphics review budget

The visual refinement is intentionally confined to the two science-precinct models. The Hyslop model uses eight instanced artwork glyph meshes and one shared concrete screen geometry; the Science Theatre replaces individual roof coping boxes with continuous clipped meshes. Seven 256 × 256 material finishes allocate color, linear normal and roughness textures once on demand, shared across instances. This adds no package, remote image or runtime service. Device-specific frame rates are not asserted.
