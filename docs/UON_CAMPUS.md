# UoN Main Campus digital twin

- Scope: Main Campus academic precinct and western Chancellor's Court context. The UoN handbook describes University Way/Nyerere Road, Harry Thuku Road, Mamlaka Road and Nairobi River as the broad campus bounds. This scene is a focused interpretation, not a legal campus boundary.
- Projection: EPSG:4326 to EPSG:32737, campus-local origin; one scene unit = one metre.
- Current positioning: a reviewed, bundled OSM snapshot dated 2026-12-28 contains ten landmark outlines (eight named/part matches and two inferred identities), a mapped fountain point, 492 further building/context outlines or relation parts, 93 mapped pedestrian linear ways (including the separately rendered bridge branches), six pedestrian areas and 166 mapped tree points. It replaces the older runtime Overpass and rectangular fallback design. The [expanded public-realm audit](UON_PUBLIC_REALM.md) explains the new scope and provenance. See [spatial audit](UON_CAMPUS_SPATIAL_AUDIT.md) for the source IDs and measured changes.
- The fountain's OSM point is unnamed; sculpture identity is inferred from its location and campus photographs. Taifa Hall and the Administration Block use mapped unnamed candidate outlines, not confirmed names.
- OSM reports 66 m for Towers and 20 m for JKML; neither is independently surveyed. The separately mapped six-storey Towers podium uses an estimated height. Other building heights, road widths, sculpture details and tree sizes remain procedural.
- No interiors, campus boundary survey, verified tree canopy footprints, photogrammetry, or exact façade geometry are claimed.
- Runtime: separate lazy-loaded campus renderer backed by the source-linked offline snapshot, no new dependencies; renders only on camera/layer/lighting changes and only while visible. CBD animation is gated when hidden.
- Validation: `npm run check` checks the snapshot, source IDs, centroids, geometry, road clipping, duplicate-building prevention, and roof/fountain registry; `npm run build` compiles the module.

## Photo-referenced rendering
The enhanced view adds original procedural concrete, stone, tile, asphalt, pavers and turf materials, a physically based sky for reflections and haze, soft directional shadows, and batched facade, landscape and road details. Presets include Courtyard and Street-level. It uses the existing Three.js dependency; all visual detailing is generated locally with no imagery downloads at runtime.

Visual references (architectural vocabulary, not traced or texture-mapped photographs):
- [UoN Towers, university project office](https://ipmo.uonbi.ac.ke/node/259): blue glazing, pale piers, recessed bays and roof crown.
- [University academic division, campus views](https://academics.uonbi.ac.ke/node/374): modernist facade grids, concrete screens, landscaped campus and Great Court.
- [Jomo Kenyatta Memorial Library](https://uonlibrary.uonbi.ac.ke/basic-page/jomo-kenyatta-memorial-library) and [physical resources](https://uonlibrary.uonbi.ac.ke/basic-page/physical-resources): pale cladding, ribbon windows and sheltered glazed entrance.
- [University Dean of Students](https://academics.uonbi.ac.ke/sections/dean-students): warmer cladding and glazed entrance vocabulary.

Other buildings are interpretive campus-style architecture, except where specific mapped attributes or referenced photographs are available. The expanded snapshot fixes mapped hedge and sidewalk positions; hedge heights, furniture forms, lane paint, and undocumented canopy dimensions remain illustrative. No new coordinates or measured heights are inferred from the photographs, and this is not a photogrammetric replica.

## Photorealism pass

- **Progressive lighting** (`src/campus-render.js`): moving the camera draws one ordinary frame. When it rests, up to 72 frames (36 on touch devices, 24 on slow ones) are averaged with a jittered camera, sun and shadow-tested sky directions. This gives smooth edges, soft shadows and real ambient occlusion. It then stops, so an idle page uses no GPU time.
- **Surfaces** (`src/realism.js`): rain streaks, red-soil splash, worn turf and patched asphalt are computed in world space, so textures no longer visibly repeat. Window panes vary in tint and some have curtains drawn.
- **Trees**: 166 mapped OSM points plus clearly identified illustrative canopies within mapped wooded areas and tree rows. Branches, leaf cards, crown shape and species are illustrative.
- **Neighbouring buildings**: 492 mapped outlines/parts; source-tagged heights, building levels, roof forms and colours are used when available. Undocumented facade/window details remain illustrative; selected surrounding landmarks have photo-referenced forms.
- **Vehicles and people** (`src/campus-life.js`, `src/traffic-model.js`, `src/people.js`): generated along mapped roads, parking areas and footways. They are not counts or observations, and one layer switch hides them. Some bays in the mapped car parks are used by moving cars, which arrive from the road, park, wait and leave (`src/parking.js`); which bays, and how often, is illustrative.
- **Sun direction**: morning light now comes from the east and golden hour from the west; the two were reversed. The three light settings remain representative, not computed for a date.
- **Clean view** hides panels and labels.

What still limits realism is source data rather than rendering: surveyed facade photographs for textures, a complete tree survey, and terrain. None of these is invented here.

## Building-specific architecture

Generic facades have been replaced for the main buildings. See [the architectural study](UON_ARCHITECTURE.md) for what each photograph shows and what is still assumed. It supersedes the Towers, Gandhi Wing, Education, library, Administration and Taifa Hall rows in the table below, and the earlier fountain silhouette.

## Roof and Fountain of Knowledge study

The roof study replaces the generic rooftop boxes with eight individual, footprint-clipped forms. The [university's main-campus aerial photograph](https://humanresource.uonbi.ac.ke/) and [labelled building gallery](https://finance.uonbi.ac.ke/index.php/node/576) are the primary context. The gallery image links and the [JKML aerial archive entry](https://erepository.uonbi.ac.ke/items/ae4c210c-47f6-473c-a1e7-4b80bda6d713) could not all be retrieved as images, so the available aerial photograph and accessible photographs were used rather than claiming verification of the exact rooftop plans.

| Landmark | Modelled visual form | Evidence / confidence |
| --- | --- | --- |
| UoN Towers | Raised side cores, broad elevated metal canopy on slender supports, flat slab | [UoN project photograph](https://ipmo.uonbi.ac.ke/node/259); relative heights, rooftop equipment and hidden plan inferred |
| Education Building | Shallow pale-blue sloping roof | Official campus aerial; pitch and detailed roof plan inferred |
| Jomo Kenyatta Memorial Library | Two long pale sloping sections separated by a valley | Official campus aerial, [library exterior](https://uonlibrary.uonbi.ac.ke/basic-page/physical-resources); exact pitch and roof plan inferred |
| Gandhi Wing | Flat stepped roof with pale sloping roof section | Official campus aerial, [Gandhi Wing entrance](https://academics.uonbi.ac.ke/sections/dean-students); steps and sections approximate |
| Main Administration Block | Repeated peaked/folded roof, high glazed bays, expressed piers | [Historical Gandhi Library image](https://erepository.uonbi.ac.ke/handle/11295/57236) and [description of the former library / Administration Block](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/08110ce3-2e25-49b8-a1e6-13c85d166618/content#page=2); gallery separately labels Gandhi Library and Administration Block, so building identity/placement remains provisional |
| Taifa Hall | Low-pitched auditorium massing | [UoN venue description](https://dca.uonbi.ac.ke/basic-page/taifa-hall); roof exterior not verified, provisional geometry |
| Hyslop Building | Long pale low-profile roof; weathered bevelled hollow circular screens, V supports and interpreted raised ornamental artwork | [University exterior photo](https://ipmo.uonbi.ac.ke/node/259), [aerial](https://humanresource.uonbi.ac.ke/); dimensions and rear elevation approximate |
| Science Theatre | Low double-lobed rounded roof with a shallow pale crown, recessed darker deck and continuous coping | [University aerial](https://humanresource.uonbi.ac.ke/) and [UoN procurement](https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=80); exact pitch and openings inferred |

The Fountain of Knowledge (Dr Yajnik Memorial Fountain) was designed by F. V. Foit in the early 1960s. References: [UoN historical account](https://sports.uonbi.ac.ke/index.php/latest-news/fountain-knowledge-icon-behold), [Business Daily historical article](https://www.businessdailyafrica.com/bd/lifestyle/society/how-did-we-forget-dr-yajnik-memorial-fountain--1994384), and [2019 Wikimedia photograph by Timothy A. Gonsalves, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Fountain_Knowledge_Univ_Nairobi_May19_R1600644.jpg). The original procedural model reproduces the broad observed visual characteristics: high warm-brown pierced crescent form, lower dark pierced zoomorphic form, two shallow pools, rough stone edging and trickling water. Photographs are references only; no downloaded image textures are distributed. Formal sculptural dimensions, ornament and reverse surfaces are unmeasured, as are the exact basin outlines and relative orientations. The spatial audit pins the sculpture to the mapped unnamed fountain node 4435945968; its identity is corroborated by the aerial context but is not explicitly named in OSM. No claim is made about today's operation of the water feature.

Fountain and Roof survey camera presets provide close and elevated inspections. Each roof inspector links the source and explicitly states confidence. The 3D roof geometry is clipped to the input polygon, including concave footprints; no roof asset or external runtime texture dependency has been added. Great Court and Chancellor's Court are landscape spaces rather than buildings.

Validation: `npm run check` tests every roof model, finite vertex geometry, clipping area on convex and concave footprints, and fountain picking metadata; `npm run build` compiles all assets.


The [Hyslop and Science Theatre architectural study](UON_SCIENCE_PRECINCT.md) records the sources, scope, test coverage and unresolved facade/roof details of the dedicated models.

## Administration Block, main gate and University Way footbridge
> The Administration model described first here is kept in `src/campus-administration.js` but is not displayed. Frontal photographs show eight gables and taller proportions, so the scene uses the eight-bay model in `src/campus-architecture.js`.

- **Administration:** replace the generic rectangular facade with a photo-referenced model of the former library. The original unnamed mapped OSM way 79622529 and 10 m estimated valley height are unchanged. The reconstructed seven peaked bays align to the long Great Court edge; the folded plates and continuous eaves are clipped to the mapped irregular outline. The articulated rubble-faced branching piers, recessed multi-pane glazing, alternating cantilever shades, thin pale fascia and dark underside follow the [University administration photograph](https://administration.uonbi.ac.ke/slideshow-entry/administration-department-central), [university archive photograph and architectural description](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/08110ce3-2e25-49b8-a1e6-13c85d166618/content#page=2), [historical Gandhi Library photograph](https://erepository.uonbi.ac.ke/handle/11295/57236) and [university aerial](https://humanresource.uonbi.ac.ke/). The archive credits Henning and Chitty and describes giraffe-inspired piers. Seven bays, depths, heights, roof pitch and reverse/short elevations are estimates; the former-library attribution to this unnamed mapped outline remains inferred.
- **Hyslop-side main gate:** a curved open-book silhouette, layered pale fascia, dark blue underside, blue steel gates, stone pillars and tiled gatehouse roofs follow [the 2001 university archive report](https://erepository.uonbi.ac.ke/server/api/core/bitstreams/a4d82b4e-d1b5-43e0-8f64-21735458879b/content#page=2) and [a photograph showing the gate in front of Hyslop](https://www.standardmedia.co.ke/education/article/2001361387/how-to-balance-state-control-and-autonomy-in-universities). The gate is placed at an intermediate vertex of the mapped campus access driveway [OSM way 1532515161](https://www.openstreetmap.org/way/1532515161), with the roof across the drive. This is an inferred location, not an independently mapped gate. The shield plaque is a simplified placeholder, not an official heraldic reproduction; guardhouse details and gate state are illustrative.
- **UoN/Central Police Station pedestrian footbridge over University Way:** photo-referenced model on [OSM bridge way 582460174](https://www.openstreetmap.org/way/582460174), with ramps and stairs from satellite imagery. See `docs/UON_ARCHITECTURE.md`. Heights are estimates.
- Separate cameras and inspectors for the facade, roof, gate and bridge preserve the latest progressive lighting, clean-view mode and realistic materials from PR #7. All architecture remains locally generated; no new package or imagery fetch is required.
