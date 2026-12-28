// Mamlaka Hill Chapel Ruaka: site data, projection and landmark metadata.
// Horizontal positions come from two sources: OpenStreetMap ways (surroundings)
// and the digitised compound layout in data/mhc-site.json.
import osm from '../data/mhc-osm-snapshot.json' with {type:'json'};
import site from '../data/mhc-site.json' with {type:'json'};
import {createProjection,polygonAreaXZ} from './geo.js';

export const mhcOrigin={lat:-1.2065,lon:36.7950};
export const osmSnapshot=osm,siteLayout=site;
const projection=createProjection(mhcOrigin);
export const project=([lon,lat])=>projection.project(lon,lat);
export const unproject=(x,z)=>projection.unproject(x,z);
const many=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.map(project)]));
export const polygons=many(site.polygons),lines=many(site.lines),points=many(site.points);
/** Fit an oriented rectangle: local +X follows the first edge, local +Z the second. */
export function fitRect(q){
  const mid=(a,b)=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2}),l=mid(q[0],q[3]),r=mid(q[1],q[2]),t=mid(q[0],q[1]),b=mid(q[3],q[2]);
  const dx=r.x-l.x,dz=r.z-l.z,L=Math.hypot(dx,dz),ex=dx/L,ez=dz/L;
  return {x:(l.x+r.x)/2,z:(l.z+r.z)/2,ex,ez,L,D:Math.abs((b.x-t.x)*-ez+(b.z-t.z)*ex),angle:Math.atan2(-ez,ex)};
}
export const rects=Object.fromEntries(Object.entries(many(site.rects)).map(([k,q])=>[k,fitRect(q)]));
export const toWorld=(r,x,z)=>({x:r.x+r.ex*x-r.ez*z,z:r.z+r.ez*x+r.ex*z});
export const toLocal=(r,p)=>({x:(p.x-r.x)*r.ex+(p.z-r.z)*r.ez,z:-(p.x-r.x)*r.ez+(p.z-r.z)*r.ex});
export const rectCorners=(r,grow=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>toWorld(r,a*(r.L/2+grow),b*(r.D/2+grow)));
export const wayPoints=e=>e.geometry.map(project);
export const isRing=e=>e.type==='way'&&e.geometry.length>=4&&e.geometry[0].every((v,i)=>v===e.geometry.at(-1)[i])&&polygonAreaXZ(wayPoints(e))>2;

// Arrangement given first-hand by the site owner on 2026-12-28: the stage is
// against the wall straight ahead of the main entrance with the pool behind it;
// 22 steps with a pause between them climb to the entrance; a corridor runs end
// to end behind it, with a second entrance into the sanctuary; side seats turn
// 45 degrees to the stage and those by the far edges 90 degrees. The staircase
// fills the strip seen from overhead. Riser, tread, landing and floor sizes and
// the partition of the west side room are estimates, in metres.
export const hallLayout={stageWall:'north',partition:4.6,floor:.2,stairs:{risers:22,rise:.15,tread:.62,landing:2.2,width:10.4,top:4.3},corridor:{door:3.8,ceiling:3.6}};

// Older OSM outlines inside the compound (and the kiosk row in the car park)
// are replaced by the more detailed digitised layout.
export const replacedWays=new Set([1293418517,1293418518,1293418519,1293418520,1293418521,1293418522,1293418523,1293418524,1293418525,1293418526,1293418527,1293418502,1293418503,1293418516]);
export const MALL_WAY=963923390;
export function contextHeight(e,area){
  const t=e.tags,h=Number.parseFloat(t.height),n=Number.parseFloat(t['building:levels']);
  if(h>0)return {height:h,source:'OSM height'};
  if(n>0)return {height:n*3.2,source:n+' mapped storeys'};
  if(e.id===MALL_WAY)return {height:21,source:'estimated'};
  return {height:area<45?2.9:area<140?4.4:area<420?6.8:area<1500?7.6:10,source:'estimated'};
}
export function roadSpec(e){
  const t=e.tags,k=t.highway;
  const special={231503034:12,914893329:10,1046739686:9}[e.id];
  const width=special||(k==='primary'?(t.junction?9:8):k==='primary_link'?5.5:k==='secondary'?(t.oneway==='yes'?7:9):k==='unclassified'?(t.oneway==='yes'?7:8):k==='residential'?5.5:k==='service'?4.2:k==='pedestrian'?3:1.8);
  return {width,path:['footway','path','pedestrian','steps','cycleway'].includes(k),lanes:['primary','secondary','unclassified','primary_link'].includes(k),oneway:t.oneway==='yes'||t.junction==='roundabout'};
}
const RANGE=640; // context beyond this fades into haze
export const near=p=>Math.hypot(p.x,p.z-120)<RANGE;
/** Main carriageways for moving traffic, ending where the surroundings fade. */
export function drivenRoads(){
  const out=[];
  for(const e of osmSnapshot.elements){
    if(e.type!=='way'||!e.tags?.highway||e.tags.tunnel==='yes')continue;const spec=roadSpec(e);if(spec.path||!spec.lanes)continue;
    const add=route=>{if(route.length>1)out.push({route,width:spec.width,oneway:spec.oneway,lanes:2,name:e.tags.name,ring:e.tags.junction==='roundabout',speed:e.tags.name==='Northern Bypass'?13:8});};
    let run=[];for(const p of wayPoints(e))if(near(p))run.push(p);else{add(run);run=[];}add(run);
  }
  return out;
}
const church='https://mamlakahillchapelruaka.org/',facade=church+'wp-content/uploads/2026/10/youth-1.jpg',court=church+'wp-content/uploads/2026/12/55617766689_29e0bf95e4_o-scaled.jpg';
export const landmarks=[
  {id:'auditorium',name:'Main auditorium',short:'Main auditorium',rect:'auditorium',h:9,use:'Sunday services at 9 am and 12 noon',position:'Digitised from overhead view',photo:'Front, side glazing and stage seen in church photos',notes:'White clear-span hall, about 50 by 28 m in plan. The stage, screens, cross, truss, drapes, side wall and chairs follow church photographs. The people are generic figures showing a Sunday service. The stage stands against the wall straight ahead of the main entrance, with the pool behind it. Seats at the sides turn 45° towards the stage and those by the far edges turn 90°. The number of rows, the aisles and exact spacing are indicative.',refs:[['Façade photograph',facade],['Stage photograph',church+'wp-content/uploads/2026/10/LADIES.jpg']]},
  {id:'entrance',name:'Front entrance',short:'Entrance',rect:'portico',h:6.4,use:'Main way into the auditorium',position:'Digitised from overhead view',photo:'Staircase, gates and façade seen in photos',notes:'Twenty-two granite steps, with a landing halfway, climb from the road to a buff stone portico with a white sign panel and folding laser-cut gates. Behind the glass doors a corridor runs the full length of the hall, and a second entrance leads into the sanctuary. The step count and corridor were given by the site owner; step sizes and the resulting rise of about 3.3 m are estimates. The sign uses a neutral typeface and leaves out the church’s emblem.',refs:[['Façade photograph',facade]]},
  {id:'canopy',name:'Tensile canopy',short:'Canopy',poly:'canopy',h:7,use:'Shaded space between the auditorium, pool and gardens',position:'Digitised from overhead view',photo:'Overhead view only',notes:'White two-peak membrane. The outline is digitised; peak heights and pole positions are estimated.',refs:[]},
  {id:'pool',name:'Pool terrace',short:'Pool',poly:'pool',h:.6,use:'Swimming pool and paved terrace',position:'Digitised from overhead view',photo:'Overhead view only',notes:'The figure-of-eight pool, small splash pool, terrace and three poolside roofs follow the overhead view. Furniture is indicative.',refs:[]},
  {id:'mainbuilding',name:'Tiled main building',short:'Main building',rect:'hall',h:10,use:'Halls, offices and classrooms (use not confirmed)',position:'Digitised from overhead view',photo:'Roof and eaves seen in church photos',notes:'Formerly Herisquare Lounge, converted into a church around 2016. A cluster of hipped clay-tile roofs; roof lines are simplified, and wall openings are indicative.',refs:[['Conversion news report','https://hivisasa.com/posts/church-buys-famous-nightclub-converts-it-into-a-chapel']]},
  {id:'courtyard',name:'Garden courtyard',short:'Courtyard',poly:'gardenMain',h:.6,use:'Lawns and outdoor gatherings',position:'Digitised from overhead view',photo:'Seen in church photos',notes:'Lawns edged with croton hedges and palms, next to low timber-clad wings with clay-tile roofs and white fascia boards.',refs:[['Courtyard photograph',court]]},
  {id:'carpark',name:'East car park',short:'Car park',poly:'carPark',h:.5,use:'Parking east of the chapel (ownership not confirmed)',position:'Digitised from overhead view',photo:'Overhead view only',notes:'Bay markings and small trees follow the overhead view. Parked cars are illustrative.',refs:[]},
  {id:'tworivers',name:'Two Rivers Mall',short:'Two Rivers Mall',way:MALL_WAY,h:21,use:'Shopping mall opposite the chapel',position:'OpenStreetMap outline',photo:'Not modelled in detail',notes:'Mapped outline with an estimated height and an illustrative façade, included as context for the view south.',refs:[]}
];
// Heights are above the chapel terrace.
export const presets=[
  {name:'Whole compound',target:[-26,2,-12],eye:[-78,74,88]},
  {name:'Grand staircase',on:'portico',target:[.2,1.9,2],eye:[-4.6,-1.2,27]},
  {name:'Garden courtyard',at:'gardenMain',target:[4,2,-10],eye:[-13,3.2,7]},
  {name:'Pool & canopy',at:'pool',target:[6,1.6,6],eye:[-19,8,-16]},
  {name:'Entrance corridor',on:'auditorium',target:[4,1.55,15.7],eye:[-17,1.9,16.6],inside:true},
  {name:'Ushers at the doors',on:'auditorium',target:[-.9,1.45,14.2],eye:[-4.6,1.95,17.0],inside:true},
  {name:'Sunday worship',on:'auditorium',target:[-.4,2.5,-12],eye:[1.8,3.3,13.3],inside:true},
  {name:'Worship team & band',on:'auditorium',target:[.6,2.0,-10.2],eye:[-9.6,2.9,-3.4],inside:true},
  {name:'From Northern Bypass',target:[-62,3,-6],eye:[-128,13,66]},
  {name:'Towards Two Rivers',target:[10,0,130],eye:[-75,88,-175]}
];
