# UoN architectural study

Models are in `src/campus-architecture.js`. Plans are the mapped OSM outlines. No photograph is copied, traced or used as a texture.

## Photographs used
- [Finance office gallery, "The University of Nairobi Building and Colleges"](https://finance.uonbi.ac.ke/index.php/node/576): labelled photos of Education, Gandhi Wing (aerial), Gandhi Library / Administration Block, Towers, library entrance, Hyslop, 8-4-4 and the fountain.
- [Campus aerial](https://humanresource.uonbi.ac.ke/functional-unit/security-services): roofs and massing, taken before the Towers were built.
- Satellite views (Esri World Imagery and Google Maps, viewed 28 December 2026): roof outlines of the Towers, helipad, podium and Administration. Used for measurement only.
- [Iconic Building page](https://ipmo.uonbi.ac.ke/node/259): Administration front, Towers with Education and Administration, Hyslop.
- [Library historical gallery](https://uonlibrary.uonbi.ac.ke/basic-page/uon-historical-gallery): 1960s-2007 views of the Gandhi Wing, Gandhi Library and the library aerial.
- [Civil Engineering department presentation](https://civil.uonbi.ac.ke/sites/civil.uonbi.ac.ke/files/2020-08/Recorded%20Chairman%20CCED%20UoN%20Presentation.pdf): Civil Block from Harry Thuku Road, and a satellite view of roofs.
- [The Standard, 5 October 2025](https://www.standardmedia.co.ke/national/article/2001531136/why-kenya-police-stations-are-getting-modern-makeover): Central Police Station gate, seen from the footbridge.
- [The Kenya Times](https://thekenyatimes.com/law-order/central-police-station-location-direction-and-key-contacts/): Central Police Station boundary wall.
- [Footbridge photographs, Wanderlog](https://wanderlog.com/place/details/11129887/uoncentral-police-station-footbridge): five views, from Muindi Mbingu Street, University Way, below the portal and on the deck.
- [Archidatum article](https://www.archidatum.com/articles/old-is-gold-throwback-photographic-chronology-through-the-university-of-nairobi/): text only; describes the library as four floors in three parallelograms.

## What is modelled
| Building | Features seen in photographs | Assumed |
| --- | --- | --- |
| UoN Towers | Pale panelled side slabs with small square windows; four blue glass strips and three balconied bays; lettered crown; taller east core; octagonal helipad; taller block behind the east side; curved front with orange terrace | North front; floor-by-floor spacing |
| Administration (Gandhi Library) | Eight gables; tapered pebble piers; hexagonal bays; green soffits; four sunshades; long canopy; mostly brown panels at the east end | Rear front; 14.6 m eaves, from facade proportions |
| Gandhi Wing | White bands and ribbon windows; terracotta wing ends and entrance slab; ochre stair blocks; top fin band; pale gabled roofs | East fronts; entrance slab width |
| Education | Three storeys over an arcade; louvres between fins; pierced end panels; south fins; blue roof; lift box | West front |
| Jomo Kenyatta Library | Three wings round a triangular saw-tooth atrium; deep concrete bands; blank ends; columns and red-framed glazing | Wing thickness; portal position |
| Taifa Hall, link and stone block | Rendered hall; ribbed white link; mixed coursed stone block | Hall ground floor; heights |
| 8-4-4 | Three concrete storeys, strip windows, rounded corners | Side and rear fronts |
| Mechanical Engineering | Five storeys behind close-set pale fins; blue roof; brick end tower; low windowless hall with rusted roof and blue-framed entrance | Rear front; heights |
| American Wing | Four storeys of white panels and ribbon windows; slim columns; two dark red bays; blue roof band; white roof rooms and dish | Entrance position (trees hide it); rear and side fronts |
| Civil Engineering Block | White gabled wings with striped blue pediments; two blue string bands; open galleries; hanging-curve canopy on tan columns; block screens; disc water tank | Depth of the inner court; rear |
| Faculty offices, labs and conference hall | Long brown ridge roof (satellite) | Walls, windows and height |
| Science Theatre | Waisted board-marked shell over a recessed stone base; pale coping; mushroom vent; darker roofing at the flared end | Levels; doors |
| Central Police Station | Cream three-storey block with pierced screens; KENYA POLICE wall; red, yellow and navy boundary wall; ridged canopy over the gate; two-storey range along the drive | Ranges round the yard (satellite roofs only); plan divided inside one mapped outline |
| University Way footbridge | Yellow and grey painted girder; ribbed portal and city-end pylon; flared pier heads; striped barriers; floodlights; lettering; bare concrete inner parapets, handrail and grooved deck; long ramps and both stairs in plan (satellite) | Deck 6.35 m and portal 16 m by proportion; west-side painting; ramp columns and solid ends; stair details |
| Fountain | Banded leaning slab curling into a beak, east of the dark animal form | Dimensions; reverse side |

The police station has no name in the map data; its outline is identified from the photograph and its position beside the gate. Two plain blue gates (engineering lane and car-park exit) stand on mapped driveways; no photograph of either was found, so their design is assumed. Palms replace street trees in front of the Civil Block, as photographed.

## Footbridge
`src/campus-footbridge.js` builds the bridge. The main span keeps the mapped centreline. The earlier model ended in a stair near Harry Thuku Road and stopped short on Muindi Mbingu Street; satellite imagery shows a ramp of about 70 m at each end. The painted greeting is reproduced. The road agency's name and emblem are left out, with plain ovals in their place. Nearby lines that ran through the ramps are adjusted in `data/campus-outline-corrections.json`.

## Moving traffic
`src/campus-traffic.js` joins the mapped carriageways into a network. Vehicles keep left, follow the one ahead and take turns at junctions. Numbers and turns are illustrative, not observed. The still campus image is kept with its depth, so only vehicles are redrawn each frame.

Four royal palms are placed where the photographs show them. They are not OSM tree points.

The Administration front carries "Mahatma Gandhi Graduate Library" lettering, and the university labels the same building as the main administration building, so both names refer to it.
