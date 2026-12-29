// Spaces of the Kenyatta International Convention Centre shown in the interior explorer.
// Hall names, capacities and the ballroom area are published; plans inside the mapped
// outlines, levels and furniture are reconstructions.
export const cbdInteriorSources={
  brochure:['Tsavo Ballroom and Amphitheatre descriptions · Go Places city guide 2016, p. 34','https://issuu.com/goplacesdigital/docs/cd_2016_final_flip_book/34'],
  venue:['Hall list and capacities · Cvent venue profile','https://www.cvent.com/venues/it-IT/nairobi/convention-center/kenyatta-international-convention-center/venue-b1602375-98ce-45ac-a690-41d4b245e32f'],
  areas:['Hall areas and history · The Kenya Times, August 2026','https://thekenyatimes.com/national/kicc-nairobi-venue-pricing-history-and-conference-facilities-explained/'],
  history:['Phases, storeys, lifts and height · Wikipedia','https://en.wikipedia.org/wiki/Kenyatta_International_Convention_Centre'],
  tower:['Mapped tower outline · OpenStreetMap','https://www.openstreetmap.org/way/1396270912'],
  amphitheatre:['Mapped amphitheatre outline · OpenStreetMap','https://www.openstreetmap.org/way/123414930'],
  plenary:['Mapped plenary outline · OpenStreetMap','https://www.openstreetmap.org/way/123415406'],
};
export const amphitheatreSeats=771;
export const cbdInteriors={
  kicc:{name:'Kenyatta International Convention Centre',defaultLevel:'amphitheatre',references:['history'],levels:[
    {id:'amphitheatre',name:'Amphitheatre',kind:'amphitheatre',way:123414930,detail:'Published descriptions give 771 tiered seats on three balconies around a round floor. The model has exactly 771 seats inside the mapped circle; row spacing, aisles, delegates’ desks and finishes are reconstructed.',references:['brochure','venue','amphitheatre']},
    {id:'ballroom',name:'Tsavo Ballroom',kind:'ballroom',way:123415406,detail:'The hall is published as 2,444 m², divisible into 1,400 m² and 1,044 m². The model sets that area out inside the mapped plenary block, with part of the floor in theatre rows. Stage position, doors, foyer and finishes are assumed.',references:['areas','venue','plenary']},
    {id:'lobby',name:'Tower · Entrance lobby',kind:'lobby',way:1396270912,detail:'Glazing and columns follow photographs of the open tower base. Five lifts are published. Their position, the reception desk and seating are assumed.',references:['tower']},
    {id:'office',name:'Tower · Typical office floor',kind:'office',way:123414928,detail:'The eighteen-sided plan and radius come from the mapped shaft and photographs. The core with five lifts, ring corridor, partitions and furniture are representative, not a record of any tenant’s floor.',references:['tower']},
    {id:'deck',name:'Tower · Rooftop viewing deck',kind:'deck',way:123414928,detail:'The rooftop is published as a viewing point and helipad. The deck size follows photographs of the drum above the saucer; markings, rail and equipment are illustrative.',references:['brochure','tower']},
  ]},
};
