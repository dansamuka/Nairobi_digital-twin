// Campus entrances and the University Way footbridge. The bridge model is in
// campus-footbridge.js. The gate is only
// anchored to a nearby mapped driveway: its identity/position is provisional.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {projectPoint} from './campus-spatial.js';
import {enhance} from './realism.js';
import {addFootbridge,footbridgeLayout} from './campus-footbridge.js';

export const entranceProfiles={
  'main-gate':{
    id:'main-gate',name:'Main Gate · Hyslop side',short:'Main Gate',kind:'entrance',
    fn:'Campus entrance',era:'Open-book gate documented in 2001; later photographs',
    notes:'Photo-referenced curved open-book canopy, blue gates, stone pylons and flanking gatehouses. Position inferred from the mapped University Way access driveway facing Hyslop; no independent gate coordinate or current operational configuration asserted.',
    source:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/a4d82b4e-d1b5-43e0-8f64-21735458879b/content#page=2',
    locationSource:'https://www.openstreetmap.org/way/1532515161',
    visual:'https://www.standardmedia.co.ke/education/article/2001361387/how-to-balance-state-control-and-autonomy-in-universities',
    architecture:'Sweeping book-shaped roof · layered pale fascia · blue soffit and metal gates · stone supports',
    confidence:'Photo-referenced exterior; inferred driveway location, gate size, crest and material details approximate',
    sourceId:1532515161,geometryLabel:'Mapped access way · gate position inferred',heightLabel:'Estimated · not surveyed',view:{offset:[17,6,26],y:2.9}
  },
  'university-bridge':{
    id:'university-bridge',name:'University Way Footbridge',short:'UoN Footbridge',kind:'entrance',
    fn:'Pedestrian link between the university and the city centre',era:'Existing bridge · construction date not independently confirmed',
    notes:'Yellow and grey painted girder with a tall portal at the campus end. The centreline over University Way follows OSM way 582460174; both long ramps and both stairs follow satellite imagery. Heights are read by proportion, and the painted lettering omits the road agency name and emblem.',
    source:'https://www.standardmedia.co.ke/entertainment/news/article/2001240841/from-prostitution-to-muggings-the-university-of-nairobi-footbridge-infamous-for-wrong-businesses',
    locationSource:'https://www.openstreetmap.org/way/582460174',
    visual:'https://wanderlog.com/place/details/11129887/uoncentral-police-station-footbridge',
    architecture:'Yellow and grey painted concrete girder · flared pier heads · ribbed portal frame · grooved deck · long ramps and two stairs',
    confidence:'Photo-referenced east side, piers, portal and deck; west side, stairs and ramp undersides partly assumed',
    sourceId:582460174,stairIds:[1313668173,1313895329],geometryLabel:'Mapped centreline; ramps and stairs from imagery',heightLabel:'Deck 6.35 m, portal 16 m · proportioned from photographs',view:{offset:[33,1.5,27],y:7}
  }
};
export const customBridgeWays=new Set([entranceProfiles['university-bridge'].sourceId,...entranceProfiles['university-bridge'].stairIds]);
const vec=(p,y)=>new THREE.Vector3(p.x,y,p.z);
const len=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const blue=0x3589b1;
function way(elements,id){return elements.find(e=>e.type==='way'&&e.id===id&&e.geometry?.length>=2);}
const projected=e=>e.geometry.map(([lon,lat])=>projectPoint(lon,lat));
export function resolveEntrance(id,elements){
  const profile=entranceProfiles[id],source=profile&&way(elements,profile.sourceId);if(!source)return null;
  const route=projected(source);
  if(id==='main-gate'){
    // The middle source vertex is the campus driveway approach, not a mapped gate.
    const center=route[1]||route[0],a=route[0],b=route.at(-1),angle=Math.atan2(b.x-a.x,b.z-a.z);
    return {profile,source,route,center,angle,confidence:'inferred-gateway'};
  }
  const layout=footbridgeLayout(route),stairs=layout.stairs;
  const center={x:(route[1].x+route[2].x)/2,z:(route[1].z+route[2].z)/2};
  return {profile,source,route,layout,stairs,center,confidence:'mapped-route'};
}
function builder(group,surfaces){
  const materials={
    concrete:surfaces.science.material('fascia',{color:0xd3d0c2}),stone:surfaces.science.material('aggregate',{color:0xe8cc9e}),
    slab:surfaces.science.material('concrete',{color:0xb1b0a9}),tile:surfaces.science.material('roofPale',{color:0x9b978b}),
    blue:new THREE.MeshStandardMaterial({color:blue,roughness:.55,metalness:.38}),
    steel:new THREE.MeshStandardMaterial({color:0x6d7e78,roughness:.52,metalness:.46}),
    dark:new THREE.MeshStandardMaterial({color:0x2d3230,roughness:.82}),
    gold:new THREE.MeshStandardMaterial({color:0x988254,roughness:.75}),
    glass:new THREE.MeshStandardMaterial({color:0x25363b,roughness:.25,metalness:.24}),
  };
  for(const [k,m] of Object.entries(materials))enhance(m,m.map?'weather':'plain',{amount:.55});
  const parts={};
  function add(k,g){if(g.index){const t=g;g=g.toNonIndexed();t.dispose();}(parts[k]??=[]).push(g);}
  function box(k,p,s,angle=0){if(s.some(v=>v<=0))return;add(k,new THREE.BoxGeometry(...s).rotateY(angle).translate(...p));}
  function beam(k,a,b,width,depth){
    const d=b.clone().sub(a),p=a.clone().add(b).multiplyScalar(.5),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
    if(d.length()<.015)return;
    const g=new THREE.BoxGeometry(width,d.length(),depth).applyQuaternion(q).translate(p.x,p.y,p.z);add(k,g);
  }
  function final(id){
    for(const [k,geos] of Object.entries(parts)){
      const g=mergeGeometries(geos);geos.forEach(x=>x.dispose());if(!g)throw new Error('Invalid entrance mesh batch '+k);
      const m=new THREE.Mesh(g,materials[k]);m.name=id+' · '+k;m.castShadow=m.receiveShadow=true;m.userData.id=id;group.add(m);
    }
    for(const [k,m] of Object.entries(materials))if(!parts[k])m.dispose();
    return group;
  }
  return {add,box,beam,final};
}
function gate(parent,r,surfaces){
  const group=new THREE.Group();group.name='Main Gate · inferred position';group.rotation.y=r.angle;parent.add(group);
  // Set towards University Way, clear of the mapped guardhouse and carport beside the drive.
  const forward=2.7;group.position.set(r.center.x-Math.sin(r.angle)*forward,0,r.center.z-Math.cos(r.angle)*forward);
  const {add,box,final}=builder(group,surfaces);
  const half=8.2,roofY=x=>3.68+1.92*Math.pow(1-Math.abs(x)/half,1.55)+.42*Math.pow(Math.abs(x)/half,12);
  function ribbon(k,lo,hi,z,d){
    const poly=[];
    for(let i=0;i<=40;i++){const x=-half+2*half*i/40;poly.push(new THREE.Vector2(x,roofY(x)+lo));}
    for(let i=40;i>=0;i--){const x=-half+2*half*i/40;poly.push(new THREE.Vector2(x,roofY(x)+hi));}
    add(k,new THREE.ExtrudeGeometry(new THREE.Shape(poly),{depth:d,bevelEnabled:false,curveSegments:1}).translate(0,0,z));
  }
  // Layered white edges and swept curved wings, with blue bands beneath.
  ribbon('blue',-.34,-.08,-1.14,2.28);ribbon('concrete',-.08,.22,-1.24,2.48);ribbon('tile',.22,.34,-1.18,2.36);
  for(const side of [-1,1]){
    const x=side*5.9;
    box('stone',[x,1.64,0],[1.22,3.28,1.25]);box('blue',[x,3.34,0],[1.65,.28,1.70]);
    box('stone',[side*8.1,1.25,0],[3.0,2.5,2.7]);box('glass',[side*8.1,1.65,-1.38],[1.45,.92,.10]);box('blue',[side*8.1,1.65,-1.45],[.065,.94,.05]);
    box('glass',[side*8.1,1.65,1.38],[1.2,.75,.10]);box('blue',[side*8.1,1.48,1.45],[.065,.75,.05]);
    // Tiled hip-like guardhouse canopy. Exact layout is not inferred.
    const roof=new THREE.CylinderGeometry(.38,2.36,1.05,4,1).rotateY(Math.PI/4).scale(.94,1,.86).translate(side*8.1,3.00,0);add('tile',roof);
    box('blue',[side*8.1,2.52,0],[3.25,.17,2.95]);
    // Open entrance with blue grilles folded alongside each side; this is a
    // static architectural view, not an assertion of live access state.
    const gx=side*4.05,gw=3.30;
    box('blue',[gx,1.12,0],[gw,.07,.085]);box('blue',[gx,2.14,0],[gw,.075,.085]);box('blue',[gx,.20,0],[gw,.075,.085]);
    for(let i=0;i<=18;i++)box('blue',[gx-gw*.49+i*(gw*.98/18),1.18,0],[.048,2.02,.06]);
    for(const x2 of [side*(4.05-gw*.5),side*(4.05+gw*.5)])box('blue',[x2,1.24,0],[.10,2.48,.10]);
    box('slab',[x,0.09,0],[1.7,.18,1.75]);
  }
  // The photograph shows a central crest. A restrained sculptural shield
  // placeholder marks that location; it is not an official coat of arms copy.
  const shape=new THREE.Shape([new THREE.Vector2(-.34,0),new THREE.Vector2(.34,0),new THREE.Vector2(.30,-.48),new THREE.Vector2(0,-.75),new THREE.Vector2(-.30,-.48)]);
  add('gold',new THREE.ExtrudeGeometry(shape,{depth:.06,bevelEnabled:false}).translate(0,roofY(0)-.22,-1.31));
  box('dark',[0,roofY(0)-.47,-1.35],[.28,.35,.045]);
  return final(r.profile.id);
}
function bridge(parent,r,surfaces){
  const group=new THREE.Group();group.name='University Way footbridge · photo-referenced';parent.add(group);
  addFootbridge(group,r.route,surfaces,r.profile.id);return group;
}
export function addEntrance(parent,resolved,surfaces){
  return resolved.profile.id==='main-gate'?gate(parent,resolved,surfaces):bridge(parent,resolved,surfaces);
}
