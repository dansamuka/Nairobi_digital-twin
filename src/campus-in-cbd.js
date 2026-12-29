// UoN Main Campus inside the CBD view. The buildings, gate, footbridge, fountain, lawns and
// planting are the campus tab's own models, moved by one shift between the two map origins.
import * as THREE from 'three';
import {spatialSnapshot,projectPoint,pointInPolygon} from './campus-spatial.js';
import {buildCampusBuildings,buildCampusEntrances,buildCampusPalms,buildCampusFrontages} from './campus-buildings.js';
import {publicRealmPlan,addPublicRealm} from './campus-public-realm.js';
import {resolveEntrance,customBridgeWays} from './campus-entrances.js';
import {footbridgeRing,footbridgeWalk} from './campus-footbridge.js';
import {civilForecourt,lanesideParking} from './campus-precinct.js';
import {seededRandom} from './realism.js';
import {campusOffset,fromCampus,campusInclude} from './cbd-spatial.js';

const toCampus=p=>({x:p.x-campusOffset.x,z:p.z-campusOffset.z});
const bridge=resolveEntrance('university-bridge',spatialSnapshot.elements),clearing=bridge?footbridgeRing(bridge.layout,1.2):[];
/** Mapped trees that would stand in the engineering forecourt or on the footbridge. */
export const treeClear=p=>{const q=toCampus(p);return !civilForecourt(q)&&!pointInPolygon(q,clearing);};
export const footbridgeOutline=bridge?footbridgeRing(bridge.layout).map(fromCampus):[];
/** The walk over the footbridge, for people. */
export const footbridgeRoute=()=>{const w=footbridgeWalk(bridge.layout);return {...w,route:w.route.map(p=>({...p,...fromCampus(p)}))};};
/** Lawn, gatherings and laneside parking of the campus, in CBD coordinates. */
export function campusLife(entries){
  const c=entries.get('court').center,f=entries.get('fountain').center,at=([x,z,n])=>({x:c.x+x,z:c.z+z,n}),lane=spatialSnapshot.elements.find(e=>e.type==='way'&&e.id===125687152)?.geometry.map(([a,b])=>projectPoint(a,b));
  return {
    gatherings:[...[[-14,8,4],[10,-12,3],[22,14,5],[-24,-16,3],[-4,-26,4],[-8,-8,5],[6,12,4],[26,24,4]].map(at),{x:f.x-7,z:f.z+6,n:3},{x:f.x+8,z:f.z+3,n:2}],
    lawn:[[[-36,-24],[-6,-4],[30,26]],[[-34,24],[4,2],[34,-22]],[[-38,0],[0,6],[38,2]]].map(l=>({width:2.6,route:l.map(([x,z])=>({x:c.x+x,z:c.z+z}))})),
    parked:lane?lanesideParking(lane,seededRandom(41)).map(p=>({...p,...fromCampus(p)})):[]
  };
}
/** Draw the campus. Returns its entries and labels with centres in CBD coordinates. */
export function addCampus(layers,surfaces){
  const group=name=>{const g=new THREE.Group();g.name='UoN Main Campus · '+name;g.position.set(campusOffset.x,0,campusOffset.z);return g;},buildings=group('buildings'),foliage=group('planting'),landscape=group('grounds'),roads=group('footbridge'),entries=new Map(),labels=[],elements=spatialSnapshot.elements;
  const label=(id,name,x,y,z)=>labels.push({id,name,x:x+campusOffset.x,y,z:z+campusOffset.z}),built=buildCampusBuildings({elements,buildings,foliage,surfaces,entries,label,include:campusInclude});
  buildCampusEntrances({elements,buildings,roads,surfaces,entries,label});buildCampusFrontages(buildings,elements,surfaces);
  buildCampusPalms(foliage,elements.filter(e=>e.type==='node'&&e.tags?.natural==='tree'&&Number.isFinite(e.lat)).map(e=>projectPoint(e.lon,e.lat)));
  // Hedges, fences, walls and seats; the streets themselves belong to the city network.
  addPublicRealm({roads:landscape,foliage,landscape},publicRealmPlan(elements,customBridgeWays),surfaces,built.obstacles,elements,{furnitureOnly:true});
  layers.buildings.add(buildings);layers.foliage.add(foliage);layers.landscape.add(landscape);layers.express.add(roads);
  for(const e of entries.values()){e.center=fromCampus(e.center);e.outline?.removeFromParent();}
  return {entries,labels};
}
