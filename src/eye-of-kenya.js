// The Eye of Kenya wheel and the rides around it. Published: 60 m high, 55 m across, 40 cabins
// for six, two turns in a 14-minute ride. Its place and direction are solved from an aerial
// photograph against the mapped roads and buildings, then settled on the mapped path that rings
// its boarding deck, 6 m away; good to about 10 m.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CityModel,kit} from './cbd-landmarks.js';
import {enhance,vehicleGeometry,vehicleMaterial,vehicleColors} from './realism.js';
import {polygon} from './view-geometry.js';
import {ribbon} from './ribbon.js';
import {spot,roofCars} from './two-rivers.js';
const {P,circle,frustum,hip,v3,railing}=kit;

export const wheel={centre:spot(178.5,-272),turn:-22.5*Math.PI/180,height:60,diameter:55,cabins:40,period:420};
const HUB=wheel.height-wheel.diameter/2,CABIN=26.1,RIM=24.4,INNER=21.6,HALF=1.7;
/** Ground kept free of planted trees: the ride park and the kart track. */
export const parkGround=[[[92,-186],[150,-294],[176,-311],[208,-312],[230,-286],[197,-226],[160,-168],[126,-178]],[[208,-62],[252,-46],[252,22],[227,13],[208,-6]]].map(r=>r.map(([x,z])=>spot(x,z)));
/** The boarding deck, for people to keep clear of. */
export const wheelBase=(()=>{const c=Math.cos(wheel.turn),s=Math.sin(wheel.turn);return [[-8,-4.2],[8,-4.2],[8,4.2],[-8,4.2]].map(([u,w])=>P(wheel.centre.x+u*c+w*s,wheel.centre.z-u*s+w*c));})();

const up=new THREE.Vector3(0,1,0);
/** A straight round bar between two points. */
function bar(a,b,r,sides=5){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,d.length(),sides,1,true);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());return g;}
const flat=list=>mergeGeometries(list.map(g=>{const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');return q;}));

/** The turning part: rims, spokes, hub and upright cabins. Drawn with the traffic, so it stops with it. */
export function createWheel(){
  const group=new THREE.Group(),turning=new THREE.Group(),N=wheel.cabins,parts=[],lights=[];group.name='Eye of Kenya';
  const on=(r,a,z)=>[Math.cos(a)*r,Math.sin(a)*r,z];
  for(const z of [-HALF,HALF]){for(const [r,t] of [[RIM,.2],[INNER,.13]]){const g=new THREE.TorusGeometry(r,t,5,N*2);g.translate(0,0,z);parts.push(g);}
    const glow=new THREE.TorusGeometry(RIM+.05,.17,4,N*2);glow.translate(0,0,z*1.17);lights.push(glow);}
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2,b=(i+1)/N*Math.PI*2,mid=(a+b)/2;
    for(const z of [-HALF,HALF]){parts.push(bar(on(INNER,a,z),on(RIM,mid,z),.07,4),bar(on(RIM,mid,z),on(INNER,b,z),.07,4));if(i%2===0)parts.push(bar(on(1.6,a,z*1.5),on(RIM,a,z),.11));}
    if(i%2===0)for(const z of [-HALF,HALF])lights.push(bar(on(3,a,z*1.6),on(RIM,a,z*1.12),.09,4));
    parts.push(bar(on(RIM,a,-HALF),on(RIM,a,HALF),.1,4),bar(on(INNER,a,-HALF),on(INNER,a,HALF),.07,4));}
  const drum=new THREE.CylinderGeometry(1.7,1.7,HALF*3.4,20);drum.rotateX(Math.PI/2);parts.push(drum);
  const paint=enhance(new THREE.MeshStandardMaterial({color:0xf1f2f0,roughness:.5,metalness:.15}),'plain'),lamp=new THREE.MeshStandardMaterial({color:0xf6f7ff,emissive:0x6fb7ff,emissiveIntensity:0,roughness:.4});
  turning.add(new THREE.Mesh(flat(parts),paint),new THREE.Mesh(flat(lights),lamp));turning.position.y=HUB;group.add(turning);
  // A cabin hangs level from its pivot whatever the wheel does.
  const shell=new THREE.CylinderGeometry(1.05,1.05,.42,12),floor=shell.clone().translate(0,-1.12,0),lid=shell.clone().translate(0,.92,0),cap=new THREE.SphereGeometry(1.05,12,4,0,Math.PI*2,0,Math.PI/2).scale(1,.34,1).translate(0,1.1,0),posts=[0,1,2,3].map(k=>new THREE.BoxGeometry(.1,1.9,.1).translate(Math.cos(k*Math.PI/2+.78)*.98,-.1,Math.sin(k*Math.PI/2+.78)*.98));
  const body=new THREE.InstancedMesh(flat([floor,lid,cap,...posts]),enhance(new THREE.MeshStandardMaterial({color:0x79a9ad,roughness:.45}),'plain'),N),glass=new THREE.InstancedMesh(new THREE.CylinderGeometry(.97,.97,1.7,12,1,true).translate(0,-.1,0),enhance(new THREE.MeshStandardMaterial({color:0x27414a,roughness:.08,metalness:.4,envMapIntensity:1.3,side:THREE.DoubleSide}),'plain'),N);
  const o=new THREE.Object3D();for(const m of [body,glass]){m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(m);}
  let angle=.02;
  function pose(){turning.rotation.z=angle;for(let i=0;i<N;i++){const a=angle+(i+.5)/N*Math.PI*2;o.position.set(Math.cos(a)*CABIN,HUB+Math.sin(a)*CABIN,0);o.updateMatrix();body.setMatrixAt(i,o.matrix);glass.setMatrixAt(i,o.matrix);}body.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=true;}
  pose();group.position.set(wheel.centre.x,.2,wheel.centre.z);group.rotation.y=wheel.turn;
  return {group,get angle(){return angle;},
    update(dt){angle=(angle-dt*Math.PI*2/wheel.period)%(Math.PI*2);pose();},
    /** The rim is lit after dark. */
    setNight(k){lamp.emissiveIntensity=k*3;},
    dispose(){group.traverse(m=>{m.geometry?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose();});}};
}

/** Everything that stands still: legs, boarding deck, gate, small rides and the kart track. */
export function addRidePark({groups,surfaces,register,entry,label}){
  const c=wheel.centre,cs=Math.cos(wheel.turn),sn=Math.sin(wheel.turn),at=(u,w)=>P(c.x+u*cs+w*sn,c.z-u*sn+w*cs),m=new CityModel(wheelBase,60,surfaces,4711,[]);
  // Paving, laid like the car parks.
  const ground=(points,key,options,y,order)=>{const mat=surfaces.base(key,options);mat.depthWrite=false;const g=new THREE.Mesh(polygon(points,0),mat);g.position.y=y;g.renderOrder=order;g.receiveShadow=true;groups.landscape.add(g);};
  ground(parkGround[0],'render',{color:0xb9b0a4},.041,-19);ground([[-24,-15],[24,-15],[24,15],[-24,15]].map(([u,w])=>at(u,w)),'render',{color:0xb8655c},.046,-18.9);ground(parkGround[1],'render',{color:0x6f7274},.041,-19);
  // Red legs: a pair either side of the wheel, joined above the ground.
  const legs=[],foot=(u,w)=>{const p=at(u,w);return [p.x,.2,p.z];},hub=w=>{const p=at(0,w);return [p.x,HUB+.2,p.z];},part=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  for(const s of [-1,1]){const h=hub(s*3.4),l=foot(-16.5,s*7.6),r=foot(16.5,s*7.6);legs.push(bar(l,h,.62,10),bar(r,h,.62,10),bar(part(l,h,.42),part(r,h,.42),.3,8),bar(foot(0,s*14),h,.4,8));}
  legs.push(bar(hub(-4),hub(4),.75,14));
  const steel=new THREE.Mesh(flat(legs),enhance(new THREE.MeshStandardMaterial({color:0xc4242c,roughness:.5}),'plain'));steel.castShadow=steel.receiveShadow=true;steel.name='Eye of Kenya legs';steel.userData.id='eye_of_kenya';groups.buildings.add(steel);
  // The turning part is drawn apart from the still city; this unseen ring casts its shadow there.
  const veil=new THREE.Mesh(flat([new THREE.TorusGeometry(RIM,.45,4,48),new THREE.TorusGeometry(CABIN,.5,4,48),...Array.from({length:10},(_,i)=>{const a=i/10*Math.PI*2;return bar([0,0,0],[Math.cos(a)*RIM,Math.sin(a)*RIM,0],.14,4);})]),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  veil.position.set(c.x,HUB+.2,c.z);veil.rotation.y=wheel.turn;veil.castShadow=true;veil.name='Eye of Kenya shadow';veil.userData.id='eye_of_kenya';groups.buildings.add(veil);
  // Boarding deck with a rail, steps and a ticket booth.
  const deck=wheelBase;m.prism('greyWall',deck,0,1.5,{top:'timber'});railing(m,deck,1.5);for(let i=0;i<5;i++){const p=at(8.3+i*.5,0);m.box('greyWall',[p.x,(1.3-i*.27)/2,p.z],[.5,1.3-i*.27,5],wheel.turn);}
  const tent=(p,s,key)=>{const q=circle(p,s*.72,4,Math.PI/4+wheel.turn);frustum(m,key,q,2.6,circle(p,.12,4,Math.PI/4),4.6);for(const e of q)m.column('steel',e.x,e.z,0,2.6,.07);};
  for(let i=0;i<4;i++)tent(at(-21+i*5.4,13),4.6,'pinkWall');
  // Drop tower, a small round ride, slides and their pool.
  const drop=spot(162,-243);m.column('red',drop.x,drop.z,0,20,.55);m.prism('white',circle(drop,2.1,12),6,7.2);m.prism('mustard',circle(drop,3.2,16),0,.6);
  const cup=spot(176.5,-214);m.prism('blueRib',circle(cup,5.2,20),0,.7);frustum(m,'red',circle(cup,5.4,12),4.2,circle(cup,.3,12),6.6);m.column('white',cup.x,cup.z,.7,4.4,.35);for(const p of circle(cup,3.8,8))m.box('white',[p.x,1.3,p.z],[1.1,1.1,1.1],0,[0xe8b526,0x2f62b5,0xc8323a][Math.round(p.x*7)%3]);
  const slide=(x,z,h,turns,color)=>{const p=spot(x,z),pts=[];for(let i=0;i<=turns*10;i++){const t=i/(turns*10),a=t*turns*Math.PI*2;pts.push(new THREE.Vector3(p.x+Math.cos(a)*3.4,.9+h*(1-t),p.z+Math.sin(a)*3.4));}const g=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),turns*18,.62,8),enhance(new THREE.MeshStandardMaterial({color,roughness:.35}),'plain'));g.castShadow=true;g.userData.id='eye_of_kenya';groups.buildings.add(g);m.column('steel',p.x,p.z,0,h+2.4,.22);m.prism('timber',circle(p,1.9,8),h+.4,h+.6);};
  slide(121,-193,8,2,0x2468c4);slide(112,-201,6.4,1.5,0xe2b02c);
  // The gatehouse across Two Rivers Road.
  {const g=spot(131,-285),turn=-Math.atan2(.47,.88),p=(u,w)=>P(g.x+.88*u-.47*w,g.z+.47*u+.88*w);const slab=(u0,u1,w0,w1)=>[p(u0,w0),p(u1,w0),p(u1,w1),p(u0,w1)];
    m.prism('greyWall',slab(-23,23,-4.6,4.6),6.2,7,{top:'greyRoof'});frustum(m,'greyRoof',slab(-23,23,-4.6,4.6),7,slab(-22,22,-1,1),8.3);for(const u of [-22,-.2,22])for(const w of [-3.6,3.6]){const q=p(u,w);m.box('pure',[q.x,3.1,q.z],[1.1,6.2,1.1],turn);}const q=p(0,0);m.box('pure',[q.x,8.6,q.z],[4,3.6,5],turn);m.box('nightGlass',[q.x,9,q.z],[4.1,1.4,4],turn);}
  // Kart track behind the mapped shed east of the lake: one winding lane.
  {const line=[[213,-54],[232,-49],[246,-41],[246,-30],[232,-33],[219,-40],[214,-33],[222,-24],[240,-20],[247,-10],[244,4],[232,5],[228,-6],[216,-12],[213,-28]].map(([x,z])=>{const p=spot(x,z);return new THREE.Vector3(p.x,0,p.z);}),route=new THREE.CatmullRomCurve3(line,true,'catmullrom',.4).getPoints(140).map(p=>P(p.x,p.z));
    const lane=surfaces.base('render',{color:0xf2f1ec});lane.depthWrite=false;const t=new THREE.Mesh(ribbon(route,5,0,0),lane);t.position.y=.045;t.renderOrder=-18.8;t.receiveShadow=true;groups.landscape.add(t);}
  groups.buildings.add(m.finish('eye_of_kenya'));
  // Cars on the mall's roof deck.
  {const o=new THREE.Object3D(),cars=new THREE.InstancedMesh(vehicleGeometry('car'),vehicleMaterial(),roofCars.length),paint=new THREE.Color();roofCars.forEach((q,i)=>{o.position.set(q.x,q.y,q.z);o.rotation.y=q.angle;o.updateMatrix();cars.setMatrixAt(i,o.matrix);cars.setColorAt(i,paint.set(vehicleColors[Math.floor(q.pick*vehicleColors.length)]));});cars.name='Cars on the mall roof';cars.userData.id='two_rivers';cars.castShadow=cars.receiveShadow=true;groups.buildings.add(cars);}
  const plate=[at(-27.5,-3),at(27.5,-3),at(27.5,3),at(-27.5,3)];register('eye_of_kenya',plate,3,60);
  entry({id:'eye_of_kenya',name:'Eye of Kenya Ferris wheel',short:'Eye of Kenya',listed:true,details:{name:'Eye of Kenya Ferris wheel',rows:[['Area','Ruaka & Two Rivers'],['Primary use','Observation wheel, opened 2019'],['Height','60 m · published'],['Diameter','55 m · published'],['Cabins','40, for six people each · published'],['Turning','One turn in about 7 minutes, the published ride speed'],['Position','Solved from an aerial photograph; good to about 10 m']],notes:'White rim and spokes on red legs with blue-green cabins, read from photographs. The rides, gate and kart track around it are simplified.',links:[['Ride record','https://coasterpedia.net/wiki/Eye_of_Kenya']]}},{x:c.x,z:c.z},60,'eye_of_kenya',55);
  label('Eye of Kenya',c.x,65,c.z,'eye_of_kenya',2200);
}
