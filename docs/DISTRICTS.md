# Districts around the centre

Upper Hill, Westlands, Parklands and the northern corridor (Gigiri, Karura and Muthaiga; Runda; Ruaka and Two Rivers; Kiambu Road) are part of the Nairobi CBD tab. They share its coordinates (metres from KICC), renderer, traffic, people, search and inspector.

## Map data

`scripts/build-districts.py` turns two OpenStreetMap downloads (Overpass API, 29 and 22 December 2026) into `data/district-*.json`. Run it once with the first download, then with the second and the word `north`. It leaves out everything the CBD and campus already draw. The published site loads these files itself and needs no outside map service.

| District | Buildings and parts | Published height | Height tag | From storeys | Open canopies | Estimated height | Invented | Road sections | Mapped trees | Illustrative trees |
|---|---|---|---|---|---|---|---|---|---|---|
| Upper Hill | 2,326 | 1 | 41 | 111 | 13 | 2160 | 0 | 1,138 | 102 | 5,743 |
| Westlands | 4,531 | 1 | 27 | 164 | 6 | 4333 | 0 | 1,343 | 57 | 6,500 |
| Parklands | 5,082 | 0 | 5 | 120 | 13 | 4944 | 0 | 1,543 | 2 | 7,251 |
| Gigiri, Karura & Muthaiga | 3,145 | 0 | 1 | 59 | 31 | 3050 | 4 | 645 | 121 | 6,193 |
| Runda | 6,012 | 0 | 0 | 1 | 13 | 5344 | 654 | 900 | 0 | 11,975 |
| Ruaka & Two Rivers | 2,861 | 0 | 0 | 9 | 1 | 1637 | 1214 | 495 | 0 | 5,212 |
| Kiambu Road | 2,893 | 0 | 0 | 5 | 0 | 1532 | 1356 | 570 | 0 | 4,517 |

Most heights are estimates from use, plot size and mapped neighbours, and the inspector says so for each building. No estimate exceeds 70 m. The builder found 433 overlapping pairs among the downloaded outlines and trimmed, stacked or dropped outlines until none remained. It cuts or narrows roads where they would cross a wall.

## The northern corridor

It follows Limuru Road and Kiambu Road, with the first rows of buildings outside them, from Muthaiga to just beyond the Northern Bypass.

- **Invented buildings.** OpenStreetMap has the streets of Ruaka town, Thindigua and some estates near Kiambu Road, but few of their buildings. Esri World Imagery shows these places are built up, so invented buildings fill them along the mapped streets. The zones were traced by eye. Each one says "Illustrative building" when selected. Remove the `ZONES` block in the builder to leave them out. Huruma Village is a single mapped outline round an estate; small invented homes fill it.
- **Mamlaka Hill Chapel.** Within 640 m of the chapel the city shows the contents of the chapel's own tab, with its interior, Sunday service and viewpoints; see [`MAMLAKA_HILL_RUAKA.md`](MAMLAKA_HILL_RUAKA.md). No invented buildings or garden trees are placed there.
- **Forests.** Karura, Sigiria and the mapped woods are planted when a district loads. Tree positions are illustrative.
- **Embassies, the UN offices and private homes** are plain map outlines without added detail.

## Landmarks

Outlines are mapped. Photographs were used for reference only and are not copied into the model.

| Landmark | District | OSM way | Height | Confidence | Reference |
|---|---|---|---|---|---|
| Britam Tower | Upper Hill | 1413935255 | 200.1 m to the mast top published; roof 133 m mapped | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:Britam_tower_(cropped).jpg) |
| UAP Old Mutual Tower | Upper Hill | 1577488302 | 163 m published; stages of 49, 99, 115 and 125 m mapped | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:Old_Mutual_Tower,_Nairobi,_KE.jpg) |
| 88 Nairobi Condominium Tower | Upper Hill | 1154588450 | 150 m · OSM reported | Illustrative façade | none used |
| Prism Tower | Upper Hill | 1189990505 | 133 m mapped and published | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:Section_of_Upper_Hill_in_2018.jpg) |
| 316 Upper Hill Chambers | Upper Hill | 1189990509 | 104 m mapped and published | Illustrative façade | none used |
| KCB Plaza | Upper Hill | 239051782 | 100 m mapped; 109.1 m in the published list | Illustrative façade | none used |
| Rahimtulla Tower | Upper Hill | 239064716 | 80 m published; the map gives 68 m | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:Rahimtulla_Tower.jpg) |
| Kenyatta National Hospital | Upper Hill | 1419618225, 1419311915 | 40 m · OSM reported | Illustrative façade. Unnamed outlines; identified by position in the hospital grounds | none used |
| Radisson Blu Hotel | Upper Hill | 652292248 | About 32 m · from 9 storeys | Illustrative façade | none used |
| 4th Avenue Towers | Upper Hill | 1189990506 | About 76 m · from 22 storeys | Illustrative façade | none used |
| Embankment Plaza | Upper Hill | 1573418623 | About 52 m · from 15 storeys | Illustrative façade | none used |
| The Nairobi Hospital Cancer Centre | Upper Hill | 560142842, 1144658647 | About 42 m · from 12 storeys | Illustrative façade | none used |
| Sarova Panafric Hotel | Upper Hill | 125336234 | About 32 m · from 9 storeys | Illustrative façade | none used |
| GTC Office Tower | Westlands | 1411388812 | 184 m mapped and published | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:The_Nairobi_Expressway_in_Chiromo.jpg) |
| GTC Hotel Tower | Westlands | 1163591758 | 143 m mapped and published | Photo-referenced; unseen sides assumed | [photograph](https://commons.wikimedia.org/wiki/File:The_Nairobi_Expressway_in_Chiromo.jpg) |
| GTC residential towers | Westlands | 1163591764, 1163591765, 1163591766, 1163591767 | Tallest 133 m published; the others from 29 and 31 mapped storeys | Illustrative façade | none used |
| GTC podium | Westlands | 1163591757, 1163591756 | About 15 m · from 4 storeys | Illustrative façade | none used |
| Villa Rosa Kempinski | Westlands | 239044333 | About 35 m · from 10 storeys | Illustrative façade | none used |
| The Mirage | Westlands | 1590148021, 1590148041 | About 42 m · from 12 storeys | Illustrative façade | none used |
| Delta Corner Towers | Westlands | 1189996821, 1189996822 | 61 m published; 18 storeys mapped | Illustrative façade | none used |
| One Africa Place | Westlands | 1413798259 | 71 m · OSM reported | Illustrative façade | none used |
| Le’Mac | Westlands | 1584799424 | 126 m published; 124 m mapped | Illustrative façade | none used |
| Sanlam Tower | Westlands | 563204872 | 88 m mapped and published | Illustrative façade | none used |
| Dunhill Towers | Westlands | 1548671580 | About 72 m · from 21 storeys | Illustrative façade | none used |
| Fortis Tower | Westlands | 239006910 | About 45 m · from 13 storeys | Illustrative façade | none used |
| Sarit Centre | Westlands | 962161279 | About 15 m · from 4 storeys | Illustrative façade | none used |
| Westgate Shopping Mall | Westlands | 238852394 | About 15 m · from 4 storeys | Illustrative façade | none used |
| The Mall | Westlands | 239006904 | About 24 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Hyatt Regency Nairobi Westlands | Westlands | 1190876726 | About 59 m · from 17 storeys | Illustrative façade | none used |
| Mövenpick Hotel & Residences | Westlands | 554695649 | About 38 m · from 11 storeys | Illustrative façade | none used |
| Park Inn by Radisson | Westlands | 1415832536 | 45 m · OSM reported | Illustrative façade | none used |
| Oshwal Religious Centre | Westlands | 28243957 | About 10 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Aga Khan University Hospital | Parklands | 244391833, 244391831 | About 7 m · estimated from use, plot size and neighbours | Illustrative façade. Unnamed outlines; identified by the mapped hospital car park beside them | none used |
| Diamond Plaza | Parklands | 553277306, 785431851, 1020864099 | About 66 m · from 19 storeys | Illustrative façade | none used |
| BAPS Shri Swaminarayan Haveli | Parklands | 698857252 | About 35 m · from 10 storeys | Illustrative façade | none used |
| East Africa Satsang Swaminarayan Temple | Parklands | 446049106 | About 10 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Stima Plaza | Parklands | 129297646, 129297639 | About 42 m · from 12 storeys | Illustrative façade | none used |
| Nairobi National Museum | Parklands | 95122002 | About 7 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Valley View Plaza | Parklands | 524758048, 524758049 | About 32 m · from 9 storeys | Illustrative façade | none used |
| Riya Residence | Parklands | 1318103922 | About 66 m · from 19 storeys | Illustrative façade | none used |
| Jumeirah Heights | Parklands | 1306852087 | About 59 m · from 17 storeys | Illustrative façade | none used |
| Hilal Residency | Parklands | 1318131051 | About 62 m · from 18 storeys | Illustrative façade | none used |
| Village Market | Gigiri, Karura & Muthaiga | 785864429, 785864430, 785864431, 238006646, 78307036, 78307042, 246663019, 246663020 | About 38 m for the hotel · from 11 storeys; other roofs about 10–15 m · estimated from photographs | Read from photographs, see below. Unnamed outlines; matched to the site on the map | see below |
| Tribe Hotel | Gigiri, Karura & Muthaiga | 1322366858 | About 7 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Eaton Place | Gigiri, Karura & Muthaiga | 1013847692 | About 14 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Elysian Resort | Runda | 774541117 | About 7 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Two Rivers Mall | Ruaka & Two Rivers | 963923390 | Roof about 20 m, towers about 50 m · estimated from photographs | Read from photographs, see below | [photograph](https://commons.wikimedia.org/wiki/File:Two_rivers_mall_-_Nairobi,_Tourism_in_Kenya_(44119).jpg) |
| Holiday Inn Nairobi Two Rivers Mall | Ruaka & Two Rivers | 963923394 | About 21 m · six storeys counted in photographs | Simplified | see below |
| Eye of Kenya Ferris wheel | Ruaka & Two Rivers | not mapped | 60 m high, 55 m across · published | Read from photographs, see below | see below |
| Rosslyn Riviera Mall | Ruaka & Two Rivers | 554670292 | About 14 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Elizaphan Plaza | Ruaka & Two Rivers | 1320122654 | About 42 m · from 12 storeys | Illustrative façade | none used |
| Ruaka Square | Ruaka & Two Rivers | 1307989693 | About 21 m · from 6 storeys | Illustrative façade | none used |
| Ciata Mall | Kiambu Road | 551713580 | About 14 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| AAR Hospital | Kiambu Road | 1074442834 | About 14 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Our Lady of the Rosary Catholic Church | Kiambu Road | 239164593 | About 15 m · from 4 storeys | Illustrative façade | none used |
| Evergreen Centre | Kiambu Road | 226609160 | About 14 m · estimated from use, plot size and neighbours | Illustrative façade | none used |
| Coral Bells | Kiambu Road | 1126501902 | About 28 m · from 8 storeys | Illustrative façade | none used |

Published heights come from Wikipedia's list of tallest buildings in Nairobi and building articles.

## Two Rivers and Village Market

Both were audited in December 2026 against photographs, published descriptions and the map. No photograph or traced imagery is stored here.

| | Found in the earlier model | Now |
|---|---|---|
| Two Rivers Mall | White box with generic dark bands; one flat roof at 21 m | Brown walls, open parking decks along Two Rivers Road, five glazed terrace levels over the lake between two white fins, painted waves on the car park side, folded pale canopies, solar carports, roof parking, two towers, the entrance dome |
| Eye of Kenya | Missing | 40 cabins that hang level, one turn in 7 minutes, lit after dark, with boarding deck, gatehouse, small rides and kart track |
| Village Market | Four of its eight buildings, as plain cream blocks | All eight: the tile-roofed market of 1995, the pierced stone screen on Limuru Road, the balconied court with its water channel, the Trademark Hotel |

What is known and what is judged:

- **Published:** wheel height, diameter, cabins and ride time ([Coasterpedia](https://coasterpedia.net/wiki/Eye_of_Kenya)); the mall's architects and opening year ([Wikipedia](https://en.wikipedia.org/wiki/Two_Rivers_Mall)); the hotel's storeys (OpenStreetMap).
- **Mapped:** all building outlines, roads, paths, the lake and ponds.
- **Solved from a photograph:** the wheel's place and direction. An aerial photograph was matched to mapped roads and buildings; the result fell 6 m from a mapped path loop of the size of a boarding deck, and the wheel stands on that loop. Good to about 10 m.
- **Judged by eye:** tower footprints and heights, roof canopies, the number and place of openings in the stone screen, dormers, kiosks, rides and the kart track's line.
- **Left out:** shop names and logos, interiors, the ramps' real levels (the ground is flat here), and slopes.

The turning part of the wheel is drawn with the traffic (`src/eye-of-kenya.js`), so **Movement** stops it; an unseen ring casts its shadow in the still view.

## Changes to the earlier skyline

Simple shapes used to stand for four Upper Hill towers. Mapped models of Britam Tower and Old Mutual Tower replace two of them; the old Old Mutual Tower point was in the wrong place. The other two, "Kenya Re Towers" and "CIC / pension towers", are gone because no mapped building could be matched to their recorded points. Until Upper Hill has loaded, all four shapes still show.

## Limits

- The ground is flat. Real Upper Hill stands above the city, and the northern districts are cut by river valleys. The only rise is the chapel's own terrace.
- Road bridges other than the Expressway run at street level.
- Pitched roofs, windows, shopfronts, kerbs, lamps, garden trees, vehicles and people are illustrative.
- State House, embassies and similar sites are drawn only from their public map outlines.

## Loading

On a computer Upper Hill, Westlands and Parklands load one after another once the centre is ready. The four northern districts load when chosen, searched for or approached. On touch devices each one loads when chosen or approached. Small street details and trees are left out for distant districts, and their traffic pauses.
