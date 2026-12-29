# Nairobi CBD tab

The CBD uses the same map pipeline, renderer, traffic, people, inspector and interior explorer as the UoN Main Campus tab. It starts offline from a pinned map.

## What the audit found

| Check | Before | Now |
|---|---|---|
| Map source | Fetched from Overpass on each visit, or invented blocks and roads when that failed | Pinned OpenStreetMap snapshot with IDs |
| Landmark models | Axis-aligned shapes at a point. The 16 with mapped outlines overlapped 38 other mapped buildings; Nyayo House lay wholly off its outline | 22 models fitted to their mapped outlines |
| Overlapping mapped outlines | 23 pairs | None |
| Streets crossing buildings | 16 | Cut at the building; no carriageway sample lies more than incidentally inside a wall |
| Untagged heights | Random 8–30 m, unlabelled | Estimated from plot size and nearby mapped heights, labelled as estimates |
| Traffic, people, trees | Invented loops and rows | Mapped streets, footways, car parks and parks |

The old-model figures come from a one-metre grid count of model bounding boxes against the snapshot.

## Map data

`data/cbd-osm-snapshot.json` is built by `scripts/build-cbd-snapshot.py` from two published OpenStreetMap extracts (Samuel-Kasusya/nairobi-3d-city, July 2026; drwjkirkpatrick-web/ascii-city, November 2026) and the campus snapshot. It is not a direct OpenStreetMap download. Negative IDs mark features whose extract carried none. South of about latitude −1.290 the streets have fewer tags, so lane counts are typical and 87 one-way directions are inferred from a parallel twin.

`scripts/audit-cbd-outlines.py` writes `data/cbd-plan.json`. It never edits the snapshot; each trimmed, stacked or dropped outline carries its reason. Heights: 43 reported, 171 from storeys, 10 from photographs, 2134 estimated.

## Landmarks

Plans are mapped. Storey heights, bays, finishes and roofs are read by proportion from the photographs, which were used for reference only and are not copied into the model.

| Landmark | OSM way | Height and basis | Confidence | Reference |
|---|---|---|---|---|
| Kenyatta International Convention Centre | 1396270912, 123414930, 123415406 | 105 m · osm | Photo-referenced from City Square and Kencom; plenary roof assumed | [photograph](https://commons.wikimedia.org/wiki/File:Lascar_Kenyatta_International_Conference_Center_(4522598390).jpg) |
| Times Tower | 1429682199 | 140 m · osm | Photo-referenced south and west fronts; the others assumed alike | [photograph](https://commons.wikimedia.org/wiki/File:CBK_Pension_Towers,_Times_Tower,_and_Co-operative_Bank_House,_Nairobi.jpg) |
| Parliament Buildings | 3224460 | 12 m · photo | Photo-referenced street fronts and aerial; the relief is an abstract pattern | [photograph](https://commons.wikimedia.org/wiki/File:Parliament_Buildings_and_Uhuru_Park,_Nairobi.jpg) |
| Bunge Tower | 699407926 | 125 m · osm | Height and outline mapped; elevations follow published descriptions, not a photograph | none found |
| Nairobi City Hall | 241193505, 697941238 | 14.5 m · photo | Photo-referenced City Hall Way front and roof; courtyard side assumed | [photograph](https://commons.wikimedia.org/wiki/File:Nairobi_city_hall.jpg) |
| Supreme Court Building | 101811139 | 15.5 m · photo | Photo-referenced City Square front; other fronts repeat it | [photograph](https://commons.wikimedia.org/wiki/File:Kenya_High_Court.JPG) |
| Teleposta Towers | 101987509 | 120 m · osm | Photo-referenced; which rear arm is taller is read from two views | [photograph](https://commons.wikimedia.org/wiki/File:Teleposta_Towers,_2025_(01).jpg) |
| KENCOM House | 3224333 | 37 m · levels | Outline and storeys mapped; elevations assumed | none found |
| Nyayo House | 222009878 | 84 m · osm | Photo-referenced from Uhuru Park; rear assumed to repeat it | [photograph](https://commons.wikimedia.org/wiki/File:Nairobi_skyline_featuring_Nyayo_House,_Teleposta_Towers,_and_I&M_Bank_Tower.jpg) |
| Kenya National Archives | 78308386 | 16 m · photo | Photo-referenced front; sides simplified | [photograph](https://commons.wikimedia.org/wiki/File:Kenya_National_Archives_Front_View.jpg) |
| Nairobi Central Railway Station | 499873616 | 7.2 m · photo | Photo-referenced front and roofscape; number of gables estimated | [photograph](https://commons.wikimedia.org/wiki/File:Nairobi_Railway_Station_entrance.jpg) |
| Nairobi Railway Museum | 370306826 | 7 m · illustrative | Mapped outline; elevations assumed | none found |
| Cathedral Basilica of the Holy Family | 101814681, 697942903, 512474153 | 21 m · photo | Photo-referenced south front; body and rear simplified | [photograph](https://commons.wikimedia.org/wiki/File:Cathedral_Basilica_of_the_Holy_Family,_Nairobi,_2025_(01).jpg) |
| I&M Bank Tower | 1410579609 | 99 m · osm | Mapped building parts and heights; ribs photo-referenced | [photograph](https://commons.wikimedia.org/wiki/File:I&M_Bank_Tower,_Nairobi,_Kenya.jpg) |
| Afya Centre | 1393762602 | 69 m · levels | Outline and 21 storeys mapped; elevations assumed | none found |
| Harambee House | 123415435 | 43 m · levels | Outline and 13 storeys mapped; elevations assumed | none found |
| Hilton building | 19300347 | 80 m · osm | Photo-referenced from KICC | [photograph](https://commons.wikimedia.org/wiki/File:KICC,_Nairobi_(20250808-P1048971).jpg) |
| CBK Pension Towers | 699395720 | 110 m · osm | Photo-referenced from the south; plan split between the blades estimated | [photograph](https://commons.wikimedia.org/wiki/File:CBK_Pension_Towers,_Times_Tower,_and_Co-operative_Bank_House,_Nairobi.jpg) |
| Co-operative Bank House | 123243331 | 83 m · osm | Photo-referenced from KICC and the south | [photograph](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg) |
| Treasury Building | 106296560 | 50 m · levels | Photo-referenced from KICC | [photograph](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg) |
| Central Bank of Kenya | 106302138 | 30 m · photo | Photo-referenced from KICC; pavilion positions estimated within the outline | [photograph](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg) |
| National Bank Building | 699393576 | 82 m · osm | Photo-referenced from KICC | [photograph](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg) |

**Upper Hill** lies outside the mapped extract. Britam, UAP, Kenya Re and CIC keep their earlier simple shapes at recorded points, in their own layer. No independent source was found for the CIC Pension Towers, and Kenya Re's own site describes shorter buildings.

## KICC interior

Five spaces in `src/cbd-interior-kicc.js`: the amphitheatre (771 seats on three balconies), Tsavo Ballroom (2,444 m², divisible 1,400 / 1,044), entrance lobby, a typical office floor (five lifts) and the rooftop deck. Those figures are published; levels, partitions, furniture and finishes are reconstructions. Sources are linked in the explorer.

## Illustrative parts

Kerbs, street footways, lane paint, lamps, blank shopfronts, roof tanks, parked cars, vehicles, people, Expressway height and piers, park planting beyond mapped trees, and City Square's paving edge (read from photographs). Ground is flat.

## Controls carried over

Time of day, weather, traffic density, picture quality and the tour remain. The P1–P9 build-stage switcher, the automatic quality mode and the frame-rate panel were removed: the view now redraws only when something changes, as on the campus.

## Checks

- `scripts/validate-cbd-overlaps.mjs` samples every outline and every landmark face against neighbours and carriageways.
- `scripts/validate-cbd.mjs` checks provenance, heights, streets, footways, two minutes of traffic, people, interiors and viewpoints.
- `scripts/validate-campus-browser.mjs` opens the CBD offline in Chrome.
