// Heights and neighbours of the modelled buildings, shared by the campus view
// and the overlap audit (scripts/validate-campus-overlaps.mjs).
import {landmarks} from './campus-data.js';
import {spatialSnapshot,resolveLandmark,contextBuildings,sourceHeight,isRing,ringPoints} from './campus-spatial.js';

// Photo-proportioned heights where OSM has none; mapped heights always win.
export function architectureHeight(el){
  const mapped=sourceHeight(el),photo={1302548201:13.6,1302548202:15,79418625:10.8,244282966:17.6,125224209:10.6,248966938:7.4,248966923:6.6,248966962:4.2,244282776:4.6,248965907:3.6,239939615:10.4,445860811:3.2,1302554836:3.2,445860804:3.2,1199232523:3,1199232524:3}[el.id];
  // Untagged kiosks and guardrooms are single-storey, not two-storey blocks.
  if(mapped.description==='Illustrative height'&&el.tags?.building!=='carport'&&!photo&&isRing(el)){
    const p=ringPoints(el);let area=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];area+=a.x*b.z-b.x*a.z;});
    if(Math.abs(area)/2<62)return {height:3,description:'Illustrative single storey'};
  }
  return photo&&mapped.description==='Illustrative height'?{height:photo,description:photo+' m · estimated by proportion'}:mapped;
}
let plan=null;
const bounds=p=>[Math.min(...p.map(q=>q.x)),Math.max(...p.map(q=>q.x)),Math.min(...p.map(q=>q.z)),Math.max(...p.map(q=>q.z))];
/** Outlines of other buildings close enough to touch this one's projections. */
export function neighbourRings(id,points,reach=6){
  plan??=[...landmarks.filter(l=>l.height).map(l=>{const r=resolveLandmark(l);return {id:r.source.id,ring:r.points};}),
    ...contextBuildings(spatialSnapshot.elements,landmarks).map(e=>({id:e.id,ring:ringPoints(e)}))].map(b=>({...b,box:bounds(b.ring)}));
  const [x0,x1,z0,z1]=bounds(points);
  return plan.filter(b=>b.id!==id&&b.box[0]<x1+reach&&b.box[1]>x0-reach&&b.box[2]<z1+reach&&b.box[3]>z0-reach).map(b=>b.ring);
}
