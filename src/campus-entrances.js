// Campus entrances and the University Way footbridge. The bridge uses the
// exact OSM centreline including both mapped stair branches. The gate is only
// anchored to a nearby mapped driveway: its identity/position is provisional.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {projectPoint} from './campus-spatial.js';
import {enhance} from './realism.js';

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
    notes:'The north–south bridge centreline and two stair branches use OSM ways 582460174, 1313668173 and 1313895329. Deck heights, width, rails, supports, stair geometry and colours remain illustrative; no other bridge’s engineering specifications are assigned to this model.',
    source:'https://www.standardmedia.co.ke/entertainment/news/article/2001240841/from-prostitution-to-muggings-the-university-of-nairobi-footbridge-infamous-for-wrong-businesses',
    locationSource:'https://www.openstreetmap.org/way/582460174',
    visual:'https://wanderlog.com/place/details/11129887/uoncentral-police-station-footbridge',
    architecture:'Raised concrete pedestrian deck · open steel railings · sloping approaches and stair connections',
    confidence:'Mapped route and stair branches; elevations and structure illustrative, not surveyed',
    sourceId:582460174,stairIds:[1313668173,1313895329],geometryLabel:'Mapped centreline and stair routes',heightLabel:'Estimated deck elevation · not surveyed',view:{offset:[32,21,46],y:4}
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
  const stairs=profile.stairIds.map(id=>way(elements,id)).filter(Boolean).map(projected);
  const center={x:(route[1].x+route[2].x)/2,z:(route[1].z+route[2].z)/2};
  return {profile,source,route,stairs,center,confidence:'mapped-route'};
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
export function bridgeHeights(route){return route.map((p,i)=>i===0||i===route.length-1?.20:5.2);}
/** Deck line: level past the campus drive, then a stair flight down to the mapped end. */
export function bridgeDeck(route){
  const heights=bridgeHeights(route),n=route.length;if(n<4)return {deck:route,heights,stair:null};
  const a=route[n-2],b=route[n-1],k=.885,top={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
  return {deck:[...route.slice(0,n-1),top],heights:[...heights.slice(0,n-1),heights[n-2]],stair:[top,b]};
}
function bridge(parent,r,surfaces){
  const group=new THREE.Group();group.name='University Way mapped footbridge';parent.add(group);
  const {add,box,beam,final}=builder(group,surfaces),{deck:route,heights,stair:end}=bridgeDeck(r.route);
  const width=3.35,rail=1.18,deck=.42,wall=.92;
  // Joined mitered deck at every mapped vertex. Coordinates remain exactly
  // those of the source way; only cross-section and heights are illustrative.
  const offsets=route.map((p,i)=>{
    const a=route[Math.max(0,i-1)],b=route[Math.min(route.length-1,i+1)];
    const d=len(a,b);return {x:(b.z-a.z)/d,z:-(b.x-a.x)/d};
  });
  const point=(i,sign,delta=0,w=width)=>new THREE.Vector3(route[i].x+offsets[i].x*sign*w*.5,heights[i]+delta,route[i].z+offsets[i].z*sign*w*.5);
  function slab(k,p){
    const v=[],uv=[];for(const ix of [[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]])for(const j of [...ix].reverse()){v.push(...p[j].toArray());uv.push(p[j].x+p[j].y,p[j].z+p[j].y);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();add(k,g);
  }
  for(let i=0;i+1<route.length;i++){
    const ring=(y,w0,w1)=>[point(i,w0<0?-1:1,y,Math.abs(w0)),point(i,w1<0?-1:1,y,Math.abs(w1)),point(i+1,w1<0?-1:1,y,Math.abs(w1)),point(i+1,w0<0?-1:1,y,Math.abs(w0))];
    slab('slab',[...ring(0,-width,width),...ring(-deck,-width,width)]);
    // Two longitudinal beams carry the deck.
    for(const c of [-1,1])slab('concrete',[...ring(-deck,...(c<0?[-2.5,-1.3]:[1.3,2.5])),...ring(-deck-.72,...(c<0?[-2.5,-1.3]:[1.3,2.5]))]);
    // Solid cast-concrete parapets topped by a steel handrail.
    for(const sign of [-1,1]){
      const o=width+.16,t=width-.14;slab('slab',[...ring(wall,...(sign<0?[-o,-t]:[t,o])),...ring(-deck*.8,...(sign<0?[-o,-t]:[t,o]))]);
      const start=point(i,sign),finish=point(i+1,sign),up=h=>new THREE.Vector3(0,h,0),count=Math.ceil(start.distanceTo(finish)/2.2);
      beam('steel',start.clone().add(up(rail)),finish.clone().add(up(rail)),.075,.075);
      for(let j=i?1:0;j<=count;j++){const p=start.clone().lerp(finish,j/count);beam('steel',p.clone().add(up(wall-.05)),p.clone().add(up(rail)),.05,.05);}
    }
  }
  // Round piers with crossheads: on the ramp, in the median between the two
  // mapped carriageways, and along the verge north of University Way.
  for(const [i,list] of [[0,[.62]],[1,[.02,.44,.97]],[2,[.32,.64]]]){
    const a=route[i],b=route[i+1];if(!b)continue;
    for(const t of list){
      const h=THREE.MathUtils.lerp(heights[i],heights[i+1],t)-deck-.72;if(h<.8)continue;
      const x=THREE.MathUtils.lerp(a.x,b.x,t),z=THREE.MathUtils.lerp(a.z,b.z,t),angle=Math.atan2(b.x-a.x,b.z-a.z);
      add('concrete',new THREE.CylinderGeometry(.44,.44,h-.5,20).translate(x,(h-.5)/2,z));box('concrete',[x,h-.27,z],[3.1,.54,.95],angle);box('slab',[x,.16,z],[1.5,.32,1.5],angle);
    }
  }
  // Two mapped stair routes connect the bridge level to the ground. Their
  // segments distribute steps by travel distance, avoiding a flat ribbon.
  for(const stair of [...r.stairs,...(end?[end]:[])]){
    let closest=0;for(let i=1;i<route.length;i++)if(len(stair[0],route[i])<len(stair[0],route[closest]))closest=i;
    const wide=stair===end?width-.3:2.05,top=heights[closest],total=stair.slice(1).reduce((a,b,i)=>a+len(stair[i],b),0);let travelled=0;
    for(let i=1;i<stair.length;i++){
      const a=stair[i-1],b=stair[i],l=len(a,b),steps=Math.max(2,Math.ceil(l/.30)),angle=Math.atan2(b.x-a.x,b.z-a.z);
      const h0=THREE.MathUtils.lerp(top,.20,travelled/total),h1=THREE.MathUtils.lerp(top,.20,(travelled+l)/total);
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,y=THREE.MathUtils.lerp(h0,h1,j/steps),x=THREE.MathUtils.lerp(a.x,b.x,t),z=THREE.MathUtils.lerp(a.z,b.z,t);
        box('slab',[x,y-.16,z],[wide,.32+Math.abs(h0-h1)/steps,l/steps+.025],angle);
      }
      const nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l;
      for(const side of [-1,1]){
        const p=new THREE.Vector3(a.x+nx*side*wide*.49,h0+.94,a.z+nz*side*wide*.49),q=new THREE.Vector3(b.x+nx*side*wide*.49,h1+.94,b.z+nz*side*wide*.49);
        beam('steel',p,q,.075,.075);
        for(let j=0;j<=Math.ceil(l/1.2);j++){
          const at=p.clone().lerp(q,j/Math.ceil(l/1.2));beam('steel',at.clone().add(new THREE.Vector3(0,-.94,0)),at,.055,.055);
        }
      }
      travelled+=l;
    }
  }
  return final(r.profile.id);
}
export function addEntrance(parent,resolved,surfaces){
  return resolved.profile.id==='main-gate'?gate(parent,resolved,surfaces):bridge(parent,resolved,surfaces);
}
