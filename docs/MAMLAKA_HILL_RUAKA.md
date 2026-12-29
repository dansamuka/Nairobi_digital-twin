# Mamlaka Hill Chapel, Ruaka

Tab: **Mamlaka Hill Chapel, Ruaka** (direct link `#mamlaka-ruaka`). Code: `src/mhc.js`, `src/mhc-data.js`, `src/mhc-buildings.js`. This is an unofficial visual model, not a survey.

## Where each part comes from

| Part | Source | Confidence |
|---|---|---|
| Location | Chapel pin on OpenStreetMap (node 5327933217), cross-checked with the Waze listing and the church's own directions | High |
| Surrounding buildings, roads, water, woodland | OpenStreetMap snapshot, 2026-12-28 (`data/mhc-osm-snapshot.json`) | Mapped |
| Auditorium, canopy, pool, tiled buildings, lawns, hedges, car park | Read by eye from an overhead view at about 0.31 m per pixel (`scripts/build-mhc-site.py` -> `data/mhc-site.json`) | About 1-2 m in plan |
| Portico, sign panel, folding laser-cut gates, planters, palms | Church photograph and two photographs from the site owner | Good likeness; sizes estimated. Neutral typeface, no church emblem; the gates’ tree pattern is our own drawing |
| Tiled roofs, white fascias, timber cladding, hedges, palms | Church photograph of the courtyard | Good likeness; sizes estimated |
| Stage against the wall facing the main entrance, pool behind it; no stairs except at the main entrance | First-hand description from the site owner, 2026-12-28 | High |
| Stage, screens, truss, chairs, curtains | Church photographs of the interior | Good likeness; sizes and number of rows indicative; see the photo audit below |
| Grand staircase: 22 steps in two flights of 11 with a landing | Step count and pause from the site owner, 2026-12-28; finishes from his photographs; plan strip from the overhead view | Count high; 15 cm risers, 62 cm treads and a 2.2 m landing are estimates |
| Corridor end to end behind the entrance, solid wall, second entrance to the sanctuary | First-hand description from the site owner | Arrangement high; width, finishes, high-level windows and furniture are illustrative |
| Side seats turned 45° to the stage, those by the far edges 90° | First-hand description from the site owner | Arrangement high; block sizes and numbers indicative |
| West side room | Seen through the glazed partition | Depth estimated |
| All heights and roof pitches | Estimated | Low |
| Ground levels | Chapel terrace raised about 3.2 m, worked out from the 22 steps; no elevation data used | Bank shape and how the rise fades into the surroundings are assumptions |
| Uses of individual buildings, car park ownership | Not confirmed | Low |
| Windows on unseen walls, furniture, vehicles, people | Illustrative | None |

## In the city view

The chapel portion of the Nairobi CBD tab uses this tab's own contents: compound, interior, Sunday service, strollers, planting, fields, parked vehicles, building heights, places and viewpoints, within 640 m of the site. The grounds, planting and viewpoints are shared code (`src/mhc-site.js`), so a change appears in both. The streets there belong to the city's road network, laid over the same rising ground (`src/mhc-in-city.js`).

## Alignment

The overhead view and OpenStreetMap differ by about 4.5 m north-south here. The compound is shifted 0.5 m east and 4.5 m south to match the OpenStreetMap roads. Fourteen older OSM outlines inside the site are replaced by the digitised versions.

## Correcting it

Edit the pixel positions in `scripts/build-mhc-site.py`, run `python scripts/build-mhc-site.py data/mhc-site.json`, then `npm run check`. Measured heights would be the most useful correction; they are set in `src/mhc-buildings.js`.

## Rights

No photograph, satellite tile or logo is included. The sign uses a neutral typeface. Photographs on mamlakahillchapelruaka.org were viewed as references and are linked, not copied. Map data is © OpenStreetMap contributors, ODbL 1.0. Overhead reference: Esri World Imagery (Esri, Vantor, Earthstar Geographics and the GIS User Community).

## Photo audit, 2026-12-28

About 35 photographs in the church's public media library, plus two from the site owner, were compared with the model. They were used as reference only; none is stored in this repository or used as a texture.

| Detail added or corrected | Seen in (`wp-content/uploads/…`) | Remaining uncertainty |
| --- | --- | --- |
| Large central screen, small screen at each end, lit cross left of centre, vertical pixel strips, coloured washes | `2026/10/musicm.jpg`, `music3.jpg`, `LADIES.jpg`, `youth3-1.jpg` | An earlier photo (`2026/06/KIM_3927.jpg`) shows the cross in the centre with no central screen; the newer uploads were followed |
| Rectangular box truss hung over the front rows with speakers at its corners | `KIM_3927.jpg`, `musicm.jpg` | Size and height |
| Black lining above the stage, patterned swags along rafters, pendant lamps | `KIM_3927.jpg`, `2026/09/KIM_4565.jpg` | Depth of the sag |
| White panelled side wall with folding panels, marked exits, curtained windows | `KIM_4565.jpg` | Taken to be the west wall; door order read from one angle |
| Black stage front with the strapline in white script, floor subs, monitors, flowers | `EPI08611-1.jpg`, `55135528728…jpg` | The church emblem is left out |
| Clear lectern on curved chrome sides | `KIM_4565.jpg`, `youth2-1.jpg` | Position |
| Chairs with a crown-shaped back edged in gold; dark chairs in the front rows | `55135528728…jpg`, `KIM_4565.jpg` | Number of dark rows |
| Diagonal wind braces by the glazing | `2026/12/55632803844…jpg` | Which bays |
| Cream visitors' tent with paned windows, blue chairs and a red-covered table | `55530049220…jpg`, `55529761718…jpg` | Its place on the north-west lawn is a guess |
| Ushers in white shirts, waistcoats and lanyards; worship team in brown, orange and ochre | `youth1-1.jpg`, `musicm.jpg` | Dress varies from week to week |

Not confirmed by any photograph found: the corridor's finishes, the position of the drums and keyboard, and the second entrance (described by the site owner).

## People and movement

The congregation, worship team, band, ushers and passers-by are generic invented figures. No real person is depicted, and the numbers do not describe attendance. They are drawn in the same moving layer as the traffic, sway to a common beat of 72 per minute, and can be paused with *Movement* or hidden with *Vehicles & people*. They stay still for visitors who prefer reduced motion, and touch devices show about half as many.
