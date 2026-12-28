# Mamlaka Hill Chapel, Ruaka

Tab: **Mamlaka Hill Chapel, Ruaka** (direct link `#mamlaka-ruaka`). Code: `src/mhc.js`, `src/mhc-data.js`, `src/mhc-buildings.js`. This is an unofficial visual model, not a survey.

## Where each part comes from

| Part | Source | Confidence |
|---|---|---|
| Location | Chapel pin on OpenStreetMap (node 5327933217), cross-checked with the Waze listing and the church's own directions | High |
| Surrounding buildings, roads, water, woodland | OpenStreetMap snapshot, 2026-12-28 (`data/mhc-osm-snapshot.json`) | Mapped |
| Auditorium, canopy, pool, tiled buildings, lawns, hedges, car park | Read by eye from an overhead view at about 0.31 m per pixel (`scripts/build-mhc-site.py` -> `data/mhc-site.json`) | About 1-2 m in plan |
| Entrance façade, sign band, glazing, grass pavers | Church photograph | Good likeness; sizes estimated |
| Tiled roofs, white fascias, timber cladding, hedges, palms | Church photograph of the courtyard | Good likeness; sizes estimated |
| Stage at the east end, chairs facing east | Three church photographs: seated men against the front piers, worshippers against the entrance windows, and the west end showing a glazed partition | High |
| Stage, screens, truss, chairs, curtains | Church photographs of the interior | Good likeness; sizes and number of rows indicative |
| Entrance steps | Façade photograph shows two step edges and the door sill | Three risers of 15 cm modelled; count and height to be confirmed on site |
| West side room | Seen through the glazed partition | Depth estimated |
| All heights and roof pitches | Estimated | Low |
| Ground levels | Flat; no elevation data used | Not modelled |
| Uses of individual buildings, car park ownership | Not confirmed | Low |
| Windows on unseen walls, furniture, vehicles, people | Illustrative | None |

## Alignment

The overhead view and OpenStreetMap differ by about 4.5 m north-south here. The compound is shifted 0.5 m east and 4.5 m south to match the OpenStreetMap roads. Fourteen older OSM outlines inside the site are replaced by the digitised versions.

## Correcting it

Edit the pixel positions in `scripts/build-mhc-site.py`, run `python scripts/build-mhc-site.py data/mhc-site.json`, then `npm run check`. Measured heights would be the most useful correction; they are set in `src/mhc-buildings.js`.

## Rights

No photograph, satellite tile or logo is included. The sign uses a neutral typeface. Photographs on mamlakahillchapelruaka.org were viewed as references and are linked, not copied. Map data is © OpenStreetMap contributors, ODbL 1.0. Overhead reference: Esri World Imagery (Esri, Vantor, Earthstar Geographics and the GIS User Community).
