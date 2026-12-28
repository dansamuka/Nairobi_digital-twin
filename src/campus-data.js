// WGS84 reference points, not surveyed boundaries. Polygon/height provenance is
// tracked separately; fallback dimensions and tree locations are illustrative.
export const campusOrigin={lat:-1.2797,lon:36.8165};
const map='https://erepository.uonbi.ac.ke/server/api/core/bitstreams/6a037ddf-975c-4960-b35a-88f68332554a/content#page=29';
const history='https://studentlife.uonbi.ac.ke/basic-page/historical-projects';
export const landmarks=[
 {id:'towers',name:'UoN Towers',short:'UoN Towers',lat:-1.27911,lon:36.81651,ways:[1408251907,686703973],size:[32,30],height:66,kind:'tower',fn:'Academic and central administrative facilities',era:'2010s · groundbreaking documented in 2013',notes:'Glazed landmark; height is an OSM-reported reference, façade is interpretive.',source:'https://erepository.uonbi.ac.ke/items/a3c17d3d-6c90-4f1e-a1a6-ca082d7478c3/full',locationSource:'https://mapcarta.com/W1408251907'},
 {id:'court',name:'Great Court',short:'Great Court',lat:-1.2798,lon:36.81665,ways:[79622541],size:[49,62],height:0,kind:'green',fn:'Central ceremonial lawn and gathering space',era:'Historic campus landscape · exact date unverified',notes:'Lawn outline uses the mapped grass polygon when available; planting and paths are illustrative.',source:'https://mapcarta.com/W79622541',locationSource:'https://mapcarta.com/W79622541'},
 {id:'taifa',name:'Taifa Hall',short:'Taifa Hall',lat:-1.2795,lon:36.81713,ways:[],match:/^taifa hall$/i,size:[30,24],height:12,kind:'hall',fn:'Public lectures, ceremonies and events',era:'Historic venue · construction date unverified',notes:'University documents its history of public lectures. Position inferred from campus map until a named OSM polygon is found.',source:'https://dca.uonbi.ac.ke/basic-page/taifa-hall',locationSource:map,approx:true},
 {id:'gandhi',name:'Mahatma Gandhi Wing',short:'Gandhi Wing',lat:-1.27998,lon:36.81733,ways:[1580259992,125224215],size:[48,23],height:19,kind:'heritage',fn:'Teaching and student-facing offices',era:'1950s origins · foundation stone documented in 1952',notes:'Associated with the Gandhi Memorial Academy; façade and height are stylized.',source:history,locationSource:'https://mapcarta.com/W1580259992'},
 {id:'education',name:'Education Building',short:'Education Building',lat:-1.27962,lon:36.81623,ways:[79418479],size:[29,40],height:17,kind:'academic',fn:'Academic and university offices, including business faculty offices',era:'Established campus building · exact date unverified',notes:'No verified floor count used.',source:'https://business.uonbi.ac.ke/basic-page/contacts',locationSource:'https://mapcarta.com/W79418479'},
 {id:'library',name:'Jomo Kenyatta Memorial Library',short:'JKML',lat:-1.28013,lon:36.8158,ways:[79418528],size:[43,31],height:16,kind:'library',fn:'Library collections, archives and library administration',era:'Established campus library · exact opening date not asserted',notes:'University describes a four-storey building; visual height remains estimated.',source:'https://uonlibrary.uonbi.ac.ke/basic-page/jomo-kenyatta-memorial-library',locationSource:'https://mapcarta.com/W79418528'},
 {id:'admin',name:'Main Administration Block',short:'Administration',lat:-1.27931,lon:36.81694,ways:[],match:/^(main )?administration block$/i,size:[32,18],height:10,kind:'heritage',fn:'University administration and registrar services',era:'Historic campus development · exact date unverified',notes:'Location is map-inferred until a named OSM footprint is found.',source:'https://administration.uonbi.ac.ke/basic-page/contacts-0',locationSource:map,approx:true},
 {id:'fountain',name:'Fountain of Knowledge',short:'Fountain of Knowledge',lat:-1.28015,lon:36.81694,ways:[],match:/^(fountain of knowledge|(?:dr\.? |prof\.? )?ya[jg]ni?k(?: memorial)? fountain)$/i,size:[13,8],height:0,kind:'fountain',fn:'Historic sculptural memorial and graduation landmark',era:'1962–63 · F. V. Foit',notes:'Two pools and distinctive sculptural forms are based on campus photographs; position is inferred near the Great Court, not surveyed. Exact sculptural dimensions and present water flow are unverified.',source:'https://sports.uonbi.ac.ke/index.php/latest-news/fountain-knowledge-icon-behold',locationSource:'https://humanresource.uonbi.ac.ke/',approx:true},
 {id:'chancellor',name:"Chancellor’s Court",short:"Chancellor’s Court",lat:-1.2792,lon:36.8138,ways:[],match:/^chancellor.?s court$/i,size:[78,63],height:0,kind:'green',fn:'Ceremonial grounds and central catering precinct context',era:'Campus grounds · date unverified',notes:'Western campus context across Uhuru Highway; position and area are illustrative unless mapped.',source:'https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=71',locationSource:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/2e559832-56e6-4395-bb63-9f0b283385bc/content#page=37',approx:true}
];
// Local fallback centre lines in WGS84; widths and paths are not surveyed.
export const corridors=[
 {name:'University Way',width:18,points:[[36.8146,-1.28025],[36.8157,-1.28055],[36.8174,-1.28065],[36.81835,-1.28115]]},
 {name:'Uhuru Highway',width:27,points:[[36.8147,-1.2778],[36.8149,-1.2790],[36.8151,-1.28035],[36.81555,-1.2816]]},
 {name:'Harry Thuku Road',width:12,points:[[36.8151,-1.2784],[36.8163,-1.27855],[36.8174,-1.2789],[36.818,-1.2796]]},
 {name:'State House Road',width:12,points:[[36.8115,-1.2801],[36.8131,-1.2804],[36.8147,-1.2804]]},
 {name:'Great Court walkways',width:3,points:[[36.8163,-1.27945],[36.81635,-1.2801],[36.8170,-1.2801],[36.8170,-1.27945],[36.8163,-1.27945]],path:true}
];
export const campusBbox=[-1.2815,36.8115,-1.2777,36.8185];
export const presets=[
 {name:'Overview',target:'court',offset:[155,190,225]},
 {name:'Great Court',target:'court',offset:[85,68,105]},
 {name:'UoN Towers',target:'towers',offset:[110,75,125]},
 {name:'Courtyard',target:'court',offset:[35,13,49],y:3},
 {name:'Street-level',target:'towers',offset:[38,10,43],y:18},
 {name:'Fountain',target:'fountain',offset:[12,5,15],y:1.8},
 {name:'Roof survey',target:'court',offset:[55,205,110],y:17},
 {name:'Aerial',target:'center',offset:[0,580,4]}
];
