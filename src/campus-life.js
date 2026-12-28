// Illustrative occupancy for the campus: vehicles in mapped lanes and mapped
// parking areas, and turf blades on the Great Court. People: src/people.js.
// Positions along each mapped feature are generated, not observed counts.
import * as THREE from 'three';
import {enhance,seededRandom,vehicleGeometry,vehicleMaterial,vehicleColors} from './realism.js';

export function insidePolygon(p,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
  }
  return inside;
}
export function distanceToRoute(p,route){
  let best=Infinity;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,k=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(p.x-a.x-dx*k,p.z-a.z-dz*k));
  }
  return best;
}
/** Cars stand square to the mapped aisles; any space left over is filled in rows. */
export function parkingPlacements(areas,obstacles,routes,random=seededRandom(619)){
  const out=[];
  function add(p,angle,points){
    const c=Math.cos(angle),s=Math.sin(angle),corners=[[-1.1,-2.4],[1.1,-2.4],[1.1,2.4],[-1.1,2.4]].map(([a,b])=>({x:p.x+a*c+b*s,z:p.z-a*s+b*c}));
    if(!corners.every(q=>insidePolygon(q,points))||obstacles.some(o=>corners.some(q=>insidePolygon(q,o))))return;
    if(routes.some(r=>[p,...corners].some(q=>distanceToRoute(q,r.route)<r.width/2+.1)))return;
    if(out.some(o=>{const d=Math.hypot(o.x-p.x,o.z-p.z);return d<2.5||(d<5&&Math.abs(Math.sin(o.angle-angle))>.2);}))return;
    if(random()>.86)return;
    out.push({...p,angle:angle+(random()-.5)*.05+(random()<.5?Math.PI:0)});
  }
  for(const points of areas){
    for(const {route,width} of routes)for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<5)continue;const ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;
      for(const side of [-1,1])for(let t=1.4;t<l-1;t+=2.65)add({x:a.x+ux*t-uz*side*(width/2+2.75),z:a.z+uz*t+ux*side*(width/2+2.75)},Math.atan2(-uz*side,ux*side),points);
    }
    let best=0,angle=0;
    points.forEach((a,i)=>{const b=points[(i+1)%points.length],l=Math.hypot(b.x-a.x,b.z-a.z);if(l>best){best=l;angle=Math.atan2(b.z-a.z,b.x-a.x);}});
    const c=Math.cos(angle),s=Math.sin(angle),local=points.map(p=>[p.x*c+p.z*s,-p.x*s+p.z*c]);
    const u0=Math.min(...local.map(p=>p[0])),u1=Math.max(...local.map(p=>p[0])),v0=Math.min(...local.map(p=>p[1])),v1=Math.max(...local.map(p=>p[1]));
    for(let v=v0+3,row=0;v<v1-2.5;v+=row%2?5.1:11.2,row++)for(let u=u0+1.8;u<u1-1.5;u+=2.65)add({x:u*c-v*s,z:u*s+v*c},-angle,points);
  }
  return out;
}
function place(group,geometry,material,items,name){
  if(!items.length){geometry.dispose();return;}
  const mesh=new THREE.InstancedMesh(geometry,material,items.length),o=new THREE.Object3D(),c=new THREE.Color();
  items.forEach((it,i)=>{o.position.set(it.x,it.y,it.z);o.rotation.set(0,it.angle||0,0);o.scale.set(...(it.s||[1,1,1]));o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(it.c!==undefined)mesh.setColorAt(i,c.set(it.c));});
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
export function addCampusLife(group,{roads=[],service=[],paths,parking,obstacles,extra=[],parked:given,bays=[]}){
  const random=seededRandom(977),parked=given||[...parkingPlacements(parking,obstacles,[...roads,...service,...paths]),...extra];
  const vans=parked.filter((_,i)=>i%23===7),cars=parked.filter((_,i)=>i%23!==7);
  const colour=()=>vehicleColors[Math.floor(random()*vehicleColors.length)];
  const paint=vehicleMaterial();
  place(group,vehicleGeometry('car'),paint,cars.map(p=>({...p,y:.155,c:colour()})),'illustrative cars');
  place(group,vehicleGeometry('matatu'),paint,vans.map(p=>({...p,y:.155,c:random()<.72?0xecebe6:colour()})),'illustrative matatus');
  // Yellow bay lines beside the parked rows, as seen in the campus aerial.
  place(group,new THREE.BoxGeometry(.09,.012,4.7),enhance(new THREE.MeshStandardMaterial({color:0xd9ab2c,roughness:.9})),[...parked,...bays].map(p=>({x:p.x+Math.cos(p.angle)*1.32,y:.075,z:p.z-Math.sin(p.angle)*1.32,angle:p.angle})),'parking bay lines');
  return {parked:cars.length+vans.length};
}
export function addTurf(group,points,count=17000){
  const random=seededRandom(53),position=[],normal=[],colour=[];
  for(let i=0;i<7;i++){
    const a=random()*6.283,r=random()*.17,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.035+random()*.05,w=.007,b=random()*6.283,lean=.055;
    position.push(x-Math.cos(b)*w,0,z-Math.sin(b)*w,x+Math.cos(b)*w,0,z+Math.sin(b)*w,x+(random()-.5)*lean*2,h,z+(random()-.5)*lean*2);
    for(let k=0;k<3;k++){normal.push(0,1,0);const s=k===2?1.12:.92;colour.push(s,s,s);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),items=[];
  for(let i=0;i<count*2&&items.length<count;i++){
    const p={x:x0+random()*(x1-x0),z:z0+random()*(z1-z0)};if(!insidePolygon(p,points))continue;
    const s=.8+random()*.7;items.push({...p,y:.09,angle:random()*6.28,s:[s*1.4,s,s*1.4],c:new THREE.Color().setHSL(.20+random()*.07,.45+random()*.15,.19+random()*.08).getHex()});
  }
  const mesh=place(group,g,enhance(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1})),items,'turf blades');
  if(mesh)mesh.castShadow=false;return mesh;
}
