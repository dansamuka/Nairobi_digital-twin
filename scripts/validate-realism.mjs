import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildTrees,vehicleGeometry,tagBuilding,facadeMaterial,enhance,createLeafTexture} from '../src/realism.js';
import {trafficPlacements,parkingPlacements,insidePolygon,distanceToRoute,addCampusLife} from '../src/campus-life.js';
import {spatialSnapshot,projectPoint,isRing,ringPoints} from '../src/campus-spatial.js';
import {buildOsmLayers,buildFallbackContext} from '../src/osm.js';
import {createProjection} from '../src/geo.js';

// Kenya drives on the left: heading north (-Z), left is west (-X).
const road={route:[{x:0,z:0},{x:0,z:-400}],width:6.4,oneway:false};
for(const car of trafficPlacements([road])){
  const north=Math.cos(car.angle)<0;assert.equal(car.x<0,north,'Vehicle on the wrong side');assert(Math.abs(car.x)<3.2);
}
assert(trafficPlacements([{...road,oneway:true}]).every(c=>Math.cos(c.angle)<0),'One-way traffic must follow the mapped way');
const lot=[{x:0,z:0},{x:60,z:0},{x:60,z:40},{x:0,z:40}],block=[{x:20,z:10},{x:35,z:10},{x:35,z:30},{x:20,z:30}],aisle={route:[{x:0,z:20},{x:60,z:20}],width:4};
const parked=parkingPlacements([lot],[block],[aisle]);
assert(parked.length>10&&parked.every(p=>insidePolygon(p,lot)&&!insidePolygon(p,block)&&distanceToRoute(p,aisle.route)>4));
// Trees: one trunk per mapped point and nothing extra.
const points=spatialSnapshot.elements.filter(e=>e.type==='node'&&e.tags?.natural==='tree').map(e=>projectPoint(e.lon,e.lat)),group=new THREE.Group(),trees=buildTrees(group,points,{cards:40});
assert.equal(trees.leaf.count,points.length*40);
const m=new THREE.Matrix4(),p=new THREE.Vector3();
for(let i=0;i<trees.leaf.count;i++){trees.leaf.getMatrixAt(i,m);p.setFromMatrixPosition(m);const q=points[Math.floor(i/40)];assert(Math.hypot(p.x-q.x,p.z-q.z)<9,'Foliage detached from its mapped tree');}
const alpha=createLeafTexture().image.data.filter((_,i)=>i%4===3);assert(alpha.some(v=>v===255)&&alpha.some(v=>v===0));
for(const kind of ['car','matatu','boda']){
  const g=vehicleGeometry(kind);g.computeBoundingBox();const s=g.boundingBox.getSize(new THREE.Vector3());
  assert(s.z>s.x,kind+' must face +Z');assert(Math.abs(g.boundingBox.min.y)<.05,kind+' must stand on the ground');assert(s.z<5.2&&s.y<2.3,kind+' scale');
}
const life=new THREE.Group(),counts=addCampusLife(life,{roads:[road],paths:[aisle],parking:[lot],obstacles:[block]});assert(counts.vehicles>0&&life.children.length>0);
// Enhancing twice is a no-op, and an existing shader hook is preserved.
const mat=new THREE.MeshStandardMaterial();let called=0;mat.onBeforeCompile=()=>called++;enhance(mat);enhance(mat,'weather');assert.equal(mat.userData.realism,'plain');
const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>'};mat.onBeforeCompile(shader);assert.equal(called,1);assert(shader.vertexShader.includes('vRW'));
const tagged=tagBuilding(new THREE.BoxGeometry(1,1,1),42,9);assert.equal(tagged.attributes.aBld.getY(0),9);assert(facadeMaterial().defines.FACADE_ATTR==='');
// City layers: hero sites are not duplicated and roads carry lane coordinates.
const projection=createProjection({lat:-1.2797,lon:36.8165}),data={elements:spatialSnapshot.elements.map(e=>({...e,geometry:e.geometry?.map(([lon,lat])=>({lon,lat}))}))};
const all=buildOsmLayers(data,projection),ring=spatialSnapshot.elements.find(e=>e.id===79418528&&isRing(e)),pts=ringPoints(ring),inside=pts.flatMap((a,i)=>pts.slice(i+1).map(b=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2}))).find(q=>insidePolygon(q,pts));
assert.equal(buildOsmLayers(data,projection,[inside]).stats.buildingCount,all.stats.buildingCount-1);
const geo=all.roads.children[0].geometry;assert(geo.attributes.uv&&geo.attributes.aWidth&&geo.attributes.position.array.every(Number.isFinite));
assert(buildFallbackContext(projection).stats.buildingCount>50);
console.log(`OK: realism toolkit, left-hand traffic, parking, ${points.length} mapped trees, city facades and roads`);
