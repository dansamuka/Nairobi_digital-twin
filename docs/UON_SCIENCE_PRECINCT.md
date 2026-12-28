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
- [archiDATUM photograph gallery](https://archidatum.com/gallery?id=3455&node=3446): close view of the hollow circular concrete sunshades, colored horizontal bands and angled support piers, plus ornament and vertical scoring on an end wall. Images are used as references only; no copied texture or image is distributed.
- [VarsityFocus, August 2012, p. 37](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/8ac67b74-dd7c-43ca-9590-f3bb5a20399f/content#page=39): dates Hyslop to 1963, explains its former science-block use and then geography use, and references its ornamental motifs and science theatres.
- [UoN main-campus aerial photograph](https://humanresource.uonbi.ac.ke/), 2019 site image: shows the long pale Hyslop roof and lower adjacent double-lobed Science Theatre. The southern roof lobe is pale and the northern one appears darker, both with rounded concrete perimeter fascia. One small roof protrusion is visible on the pale lobe. Actual pitch, material, elevations and rooftop hardware are not measured.
- [UoN procurement, 2024, p. 80](https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=80): describes the Science II theatre as single-storey and documents Hyslop's multilevel nature. This is not a roof drawing or a surveyed height. The OSM name is Science Theatre, not Science II specifically.
- [ETH Studio Basel, Nairobi, Kenya: Migration Shaping the City, pp. 140–141](https://studiobasel.ethz.ch/assets/downloads/NairobiKenya-MigrationShapingtheCity_CC-BY-NC-ND.pdf#page=144): describes the original chemistry building's concrete circular shading screen.

## Implementation

**Hyslop:** Four horizontal tiers of hollow, depth-bearing tube units with recessed reflective glazing, contrasting blue transoms, concrete V-shaped supports, layered masonry plinth, scored end walls, abstract raised ornamental relief, pale low-profile roof and seam. Rings share a single instanced hollow geometry and use procedural concrete grain. Ring spacing, exact relief pattern, reverse elevation, columns and glazing are visual interpretations, not measurements or exact counts. The relief is not a transcription of the real artwork.

**Science Theatre:** Continuous rounded two-lobed silhouette with low massing, pale concrete coping following every OSM perimeter segment, two footprint-clipped roof surfaces, a small illustrative vent, shaded fascia reveal, base and restrained illustrative upper openings. The visible aerial appearance guides the color/form; facade details and roof construction awaiting close-range photographs.

Both use the existing Three.js engine and original procedural materials, without external image loads or new packages. The static directional shadow map is refreshed only after geometry, lighting or layer changes; architecture inspection raycasts use the mapped mass proxy rather than testing every instance on pointer movement. The landmark list and dedicated camera presets expose both the architecture and source references. Both remain independently inspectable with OSM way IDs, annotated uncertainty, and roof references.

## Validation

Run `npm run check` and `npm run build`. The new geometry validator checks hollow through-tube radius/depth, instanced screen and support presence, finite geometry, mapped building identity, no duplicate context footprints, scene extent, source references and picking metadata. Existing spatial, roof clipping and fountain tests also remain in place. The scope is the two adjacent buildings at the historic Hyslop science precinct; other science facilities on other campuses and the separate Nuclear Science building near Engineering are not reconstructed in this update.
