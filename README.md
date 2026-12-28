# Nairobi Digital Twin

A source-auditable, real-time 3D reconstruction of Nairobi CBD and its near skyline context, built with Three.js.

## Status

**v1.0 implementation complete through Phase 9.**

The viewer is cumulative and phase-switchable: choose P1–P9 in the left panel to see exactly what each phase adds.

| Phase | Status | What becomes viewable |
|---|---|---|
| P0 | ✅ | Ground-truth registry, projection, source confidence, camera plan and technical architecture. |
| P1 | ✅ | Geospatial greybox: OSM context, roads, parks, rail, terrain scaffold and source-positioned landmark proxies. |
| P2 | ✅ | Architecture-specific neutral landmark models for the principal Nairobi anchors. |
| P3 | ✅ | PBR materials, Nairobi daylight/solar path, atmospheric sky, shadows and environment lighting. |
| P4 | ✅ | Trees, streetlights, benches, civic flags, park detail and Uhuru Park water. |
| P5 | ✅ | Moving cars, matatus, boda-bodas, pedestrians and commuter rail. |
| P6 | ✅ | Night lighting, emissive windows, rain, haze, wet-road response and bloom. |
| P7 | ✅ | Low/Medium/High/Ultra/Auto quality controls and live renderer diagnostics. |
| P8 | ✅ | Landmark inspector, guided camera tour, camera presets and full product controls. |
| P9 | ✅ | Release/QA state, documented caveats, source attribution and reproducible build pipeline. |

## Run

### Zero-install static mode

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

This mode loads Three.js and proj4 from jsDelivr, so it needs an internet connection. The published site does not: GitHub Pages serves the bundled build (`npm run build`), and `scripts/validate-build.mjs` fails the build if it depends on an outside library host. Only the optional live CBD map data (Overpass) comes from elsewhere.

### Vite

```bash
npm install
npm run dev
```

Validation:

```bash
npm run check
npm run build
```

## Viewer controls

- **P1–P9** — inspect the project cumulatively by implementation phase.
- **Time** — 0–24 h solar/day-night control from P3 onward.
- **Weather** — Clear / Haze / Rain from P6 onward.
- **Activity** — traffic and pedestrian density from P5 onward.
- **Quality** — Auto / Low / Medium / High / Ultra from P7 onward.
- **Landmark labels** — toggle source-labelled anchors.
- **Camera validation** — seven fixed geographic views.
- **Tour** — guided camera cycle from P8 onward.
- **Landmark inspector** — in P8/P9 click a detailed landmark to inspect source-confidence metadata.

## Geographic contract

- Ingest: **EPSG:4326** (WGS84)
- Working CRS: **EPSG:32737** (WGS84 / UTM zone 37S)
- Local origin: **KICC**
- Runtime: **1 Three.js unit = 1 metre**
- East = +X, North = -Z, Up = +Y

The app attempts live OpenStreetMap/Overpass geometry first. If public Overpass endpoints are rate-limited or unreachable, it visibly switches to a deterministic fallback rather than presenting fallback geometry as sourced OSM data.

## Moving around

| | Mouse and keyboard | Touch |
|---|---|---|
| Move across the ground | Drag, arrow keys or W A S D | One finger |
| Zoom to a spot | Scroll, double-click, `+` / `-` | Pinch, double-tap |
| Turn and tilt | Right-drag, Ctrl-drag or Shift-drag; Q / E; Shift + arrows | Twist; two fingers up or down |
| North up / straight down / opening view | N / U / R | On-screen buttons |
| Search every area | `/` | Search box |

All views share `src/earth-controls.js` and `src/earth-hud.js`. Inside buildings, dragging looks around instead.

Road corners, kerbs and paint are drawn by `src/junctions.js`, driving is in `src/traffic-model.js`, and people are in `src/people.js`. Centre lines and footways are mapped; corner radii, give-way lines, traffic and people are illustrative.

## Technology

- Three.js `0.185.1`
- Proj4 `2.22.0`
- Vite `8.2.2`
- WebGLRenderer + EffectComposer/UnrealBloomPass
- Sky.js atmospheric sky
- InstancedMesh for repeated trees, lamps, vehicles and pedestrians

## Important accuracy note

This is a **visual/geographic digital-twin baseline**, not a cadastral, engineering, survey, traffic-engineering, or photogrammetry product. Landmark placement is source-auditable, but several façade details, secondary-building heights, activity patterns and the current broad terrain surface are controlled visual approximations where authoritative open data is unavailable.

See:

- [`docs/VIEWABLE_MILESTONES.md`](docs/VIEWABLE_MILESTONES.md)
- [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md)
- [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md)
- [`LICENSES_AND_ATTRIBUTION.md`](LICENSES_AND_ATTRIBUTION.md)

## UoN Main Campus

Select **UoN Main Campus** in the top navigation (direct link: `#uon-campus`). The independent, lazy-loaded Three.js scene uses the same WGS84 → UTM 37S convention with a campus-local origin at −1.2797, 36.8165. Search, fly-to viewpoints for landmarks, roof surveys, the Expressway, roundabout and surroundings, clickable landmarks, layer toggles and lighting are available. Switch to Nairobi CBD to resume the original viewer; the hidden campus scene does not render, and the hidden city animation skips updates.

Campus geometry is **not survey-grade**: the viewer loads a pinned, offline OpenStreetMap extract, including 492 additional building outlines/parts in the campus and immediately adjoining blocks, mapped pedestrian routes and benches, University Way roundabout and the grade-separated Nairobi Expressway. No invented building outlines are substituted for missing map data. Source IDs, height/roof evidence and estimated details are distinguished in the inspector. Trees, façade details, street furniture dimensions, road cross-sections and unreported heights remain interpretations. See [campus data notes](docs/UON_CAMPUS.md) and [public-realm audit](docs/UON_PUBLIC_REALM.md).

## Mamlaka Hill Chapel, Ruaka

Select **Mamlaka Hill Chapel, Ruaka** (direct link: `#mamlaka-ruaka`). The chapel compound, including the auditorium interior, sits in its mapped surroundings between the Northern Bypass and Two Rivers Mall. Plan positions are good to about 1–2 m; heights are estimated. See [site notes](docs/MAMLAKA_HILL_RUAKA.md).
