// Ground, road and disposal helpers shared by the lazy-loaded site views.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function polygon(points,height){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  return (height?new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1}):new THREE.ShapeGeometry(shape)).rotateX(-Math.PI/2);
}
// Aggregate road segments by material to keep the complete mapped network
// affordable on a mobile GPU. Each source carriageway is rendered separately.
export function ribbonGeometries(points,width,y=.14){
  const geometries=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.1)continue;
    const geometry=new THREE.BoxGeometry(width,.075,len+.09),uv=geometry.attributes.uv;
    for(let k=8;k<16;k++)uv.setXY(k,uv.getX(k)*width,uv.getY(k)*len);
    geometry.rotateY(Math.atan2(dx,dz));geometry.translate((a.x+b.x)/2,y,(a.z+b.z)/2);geometries.push(geometry);
    // Round the outside of each bend so consecutive segments leave no notch.
    if(i<points.length-1){
      const joint=new THREE.CylinderGeometry(width/2,width/2,.073,14),juv=joint.attributes.uv,p=joint.attributes.position;
      for(let k=0;k<juv.count;k++)juv.setXY(k,p.getX(k),p.getZ(k));
      joint.translate(b.x,y,b.z);geometries.push(joint);
    }
  }
  return geometries;
}
export function addMergedRoads(group,geometries,mat){
  if(!geometries.length){mat.dispose();return;}
  const mesh=new THREE.Mesh(mergeGeometries(geometries),mat);mesh.receiveShadow=true;group.add(mesh);
  geometries.forEach(g=>g.dispose());
}
export function clearGroup(group){
  const geometries=new Set(),materials=new Set();
  group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
