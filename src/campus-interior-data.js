const repository = 'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/';

export const interiorSources = {
  towerRegister: ['UoN Towers floor schedule · UoN procurement, p. 81', 'https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=81'],
  towerPlans: ['Tower and podium plans · UoN architecture study, pp. 83–84', `${repository}904f438e-189a-4dc1-a4a8-96f322daa1fa/content#page=97`],
  towerSection: ['Building section · UoN architecture study, fig. 19', `${repository}ced13936-1715-4e48-9550-cc3516d610e1/content#page=105`],
  chandaria: ['Chandaria and dining room photographs · UoN conference brochure', 'https://uonbi.ac.ke/sites/default/files/UNIVERSITY%20OF%20NAIROBI-%20conference%20facilities.pdf#page=1'],
  meeting: ['Fourth-floor meeting room photographs · UoN Corporate Affairs', 'https://dca.uonbi.ac.ke/basic-page/meeting-rooms'],
  lecture: ['Lecture theatre photograph · UoN corporate magazine, p. 45', 'https://www.uonbi.ac.ke/sites/default/files/September17%20Focus%20corporate.pdf#page=45'],
  confucius: ['Confucius Institute, seventh-floor contact · UoN', 'https://confucius.uonbi.ac.ke/basic-page/contact-details'],
  libraryPlans: ['JKML plans and lighting survey · K. M. Matt, UoN, pp. 51–57', `${repository}20d71b9f-db2d-45b8-9480-d505181eefd9/content#page=62`],
  libraryCollections: ['Historic floor-by-floor collections · UoN repository, p. 15', `${repository}881c1b70-1d62-43e2-822b-196abe6dd4aa/content#page=21`],
  libraryGuide: ['JKML services and entrance photo · UoN Library', 'https://uonlibrary.uonbi.ac.ke/basic-page/jomo-kenyatta-memorial-library'],
  libraryAtrium: ['Atrium and staircase photograph · UoN Academics', 'https://academics.uonbi.ac.ke/node/374'],
  libraryCarrels: ['Reading hall photograph · UoN Diplomacy', 'https://idis.uonbi.ac.ke/feature/library'],
  libraryRenovation: ['Ground-floor tiling and first-floor glazing · UoN Library, March 2025, pp. 16–17', 'https://uonlibrary.uonbi.ac.ke/sites/uonlibrary.uonbi.ac.ke/files/UoN%20Library%20Newsletter%20%28March%2C%202025%29%20UPDATE.pdf#page=16'],
  graduate: ['Ground-floor Graduate Research Library · UoN Library', 'https://uonlibrary.uonbi.ac.ke/basic-page/graduate-research-library-manual'],
  engineering: ['First-floor engineering collection · UoN Mechanical Engineering', 'https://mechanical.uonbi.ac.ke/basic-page/library'],
  kenet: ['Third-floor office announcement · KENET', 'https://www.kenet.or.ke/node/141'],
  press: ['2024 JKML tour and third-floor Press signage · UoN Library', 'https://uonlibrary.uonbi.ac.ke/index.php/latest-news/dvc-research-innovation-enterprise-leads-delegation-germanys-baden-wurttemberg-tour'],
};

const level = (id, name, kind, detail, references = [], extra = {}) => ({id, name, kind, detail, references, ...extra});
const office = (n, name, kind, detail, extra = {}) => level(String(n), `Level ${n} · ${name}`, kind, detail, [], extra);

export const campusInteriors = {
  towers: {
    name: 'UoN Towers', defaultLevel: '6',
    ways: {podium: 1408251907, tower: 1408251906, axis: 1408833838},
    references: ['towerRegister', 'towerPlans', 'towerSection'],
    levels: [
      level('B2', 'Basement 2 · Parking and plant', 'parking', 'UoN lists parking and plant across two basements. The division between floors, bays and equipment footprints is approximate.'),
      level('B1', 'Basement 1 · Parking and plant', 'parking', 'UoN lists 30 parking spaces across both basements. The model divides the spaces equally for illustration.'),
      level('G', 'Ground · Entrance and banking hall', 'lobby', 'The floor schedule records a large lobby, three entrances or exits, reception and a banking hall. Door positions and finishes are approximate.'),
      level('1', 'Level 1 · Two lecture theatres', 'lecture', 'The schedule lists theatres for 500 and 300 people. Seating follows the published lecture-theatre photograph. Row arrangement is reconstructed.', ['lecture'], {seats: [500, 300]}),
      level('2', 'Level 2 · Lecture and offices', 'lecture', 'The schedule lists a 300-seat lecture theatre, three small offices and storage. Room boundaries are approximate.', ['lecture'], {seats: [300]}),
      level('3', 'Level 3 · Two lecture theatres', 'lecture', 'The schedule lists theatres for 500 and 300 people. Seating follows the published lecture-theatre photograph. Row arrangement is reconstructed.', ['lecture'], {seats: [500, 300]}),
      level('4', 'Level 4 · Seminars and lecture theatre', 'lecture', 'The procurement schedule lists five 60-person seminar rooms and a 300-seat theatre. The conference brochure shows a bookable room but gives a different capacity. Model seating follows the procurement schedule.', ['meeting'], {seats: [300], seminars: 5}),
      level('5', 'Level 5 · Dining and auditorium stage', 'dining', 'The published dining room has polished tile, round tables and a curved staircase. The model also shows the stage below the level-six seating entry. Support rooms and the junction between spaces are approximate.', ['chandaria']),
      level('6', 'Level 6 · Chandaria Auditorium', 'auditorium', 'The 500-seat hall spans levels five and six. Photos show three curved seating banks, blue carpet, a rounded timber stage, wood wall panels and curved ceiling clouds. The model matches the documented capacity with reconstructed row spacing.', ['chandaria'], {seats: [500]}),
      level('7', 'Level 7 · Confucius Institute', 'institute', 'The institute confirms its seventh-floor address. Reception, teaching rooms and furniture are representative.', ['confucius']),
      level('8', 'Level 8 · Confucius Institute', 'institute', 'The university lists both levels seven and eight for the institute. The classrooms and offices are representative.', ['confucius']),
      office(9, 'Classrooms and offices', 'teaching', 'The university lists classrooms and offices. Their arrangement follows the form of the typical tower plan.'),
      office(10, 'Classrooms and offices', 'teaching', 'The university lists classrooms and offices. Their arrangement follows the form of the typical tower plan.'),
      office(11, 'Classrooms and offices', 'teaching', 'The university lists classrooms and offices. Their arrangement follows the form of the typical tower plan.'),
      office(12, 'Leasable executive offices', 'executive', 'The university lists commercial offices. Partitions and furniture are representative.'),
      office(13, 'Classrooms and offices', 'teaching', 'The university lists classrooms and offices. Their arrangement follows the form of the typical tower plan.'),
      office(14, 'Leasable executive offices', 'executive', 'The university lists commercial offices. Partitions and furniture are representative.'),
      ...[15, 16, 17, 18, 19].map(n => office(n, 'University executive offices', 'executive', 'The university lists internal executive offices. Partitions and furniture are representative.')),
      office(20, 'Building services', 'plant', 'The university lists air conditioning, water storage and building maintenance. Equipment is shown schematically.'),
      office(21, 'Open solar and ventilation deck', 'solar', 'The university lists solar panels and ventilators on an open deck. Equipment placement is schematic.'),
      office(22, 'Aviation room and helipad', 'helipad', 'The university lists an aviation room and helipad. The rooftop geometry is inferred from published imagery.'),
    ],
  },
  library: {
    name: 'Jomo Kenyatta Memorial Library', defaultLevel: 'G',
    ways: {library: 79418528},
    references: ['libraryPlans', 'libraryGuide'],
    levels: [
      level('LG', 'Lower ground · Archives and back issues', 'archive', 'The lighting survey maps this floor. The historical collections study places archives and back issues here. Aisles and furniture are representative.', ['libraryCollections']),
      level('G', 'Ground · Atrium, catalogue and circulation', 'library-entry', 'University photos show the rounded stair landings, glazed lobby, timber soffits and cylindrical columns. The ground hall was retiled in 2024–25. The Graduate Research Library is documented here. Catalogue, circulation and the service areas are reconstructed within the published plan.', ['libraryAtrium', 'libraryCarrels', 'libraryRenovation', 'graduate', 'libraryCollections']),
      level('1', 'Level 1 · Engineering, sciences and reading', 'stacks', 'UoN locates engineering books on this floor. Older records list sciences, technology, education, sociology and other collections. The 2025 newsletter confirms new glazed KENET and library staff partitions. Exact shelf runs and office positions are approximate.', ['engineering', 'libraryCollections', 'libraryRenovation', 'libraryCarrels']),
      level('2', 'Level 2 · Humanities and social sciences', 'stacks', 'The historical collections study lists business/MBA, philosophy, literature, geography, social sciences and economics. Current shelf-by-shelf locations are unverified.', ['libraryCollections', 'libraryCarrels', 'libraryAtrium']),
      level('3', 'Level 3 · East Africana and UN collections', 'special', 'The historical study locates East Africana, the UN collection and University Press here. A 2024 tour shows Press signage, and KENET reports third-floor space. Precise room boundaries remain approximate.', ['libraryCollections', 'press', 'kenet', 'libraryAtrium']),
    ],
  },
};
