import assert from 'node:assert/strict';
import * as THREE from 'three';
import {architecture,contextArchitecture,addArchitecture} from '../src/campus-architecture.js';
import {landmarks} from '../src/campus-data.js';
import {spatialSnapshot,ringPoints,sourceHeight} from '../src/campus-spatial.js';
import {createCampusMaterials} from '../src/campus-visuals.js';

const surfaces=createCampusMaterials(),find=id=>spatialSnapshot.elements.find(e=>e.id===id);
const jobs=[...landmarks.filter(l=>architecture[l.id]).map(l=>({id:l.id,model:l.id,height:l.height,points:ringPoints(find(l.ways[0]))})),
  ...Object.entries(contextArchitecture).map(([way,model])=>{const e=find(Number(way));assert(e,'Missing outline '+way);return {id:'osm-'+way,model,height:sourceHeight(e).height,points:ringPoints(e)};})];
assert.equal(jobs.length,10);
for(const job of jobs){
  // Passing the landmark's own `kind` must never change which model is built.
  const group=addArchitecture(new THREE.Group(),job.points,{...job,kind:'tower'},surfaces);assert(group,'No model for '+job.id);
  assert(architecture[job.model].summary&&architecture[job.model].confidence);
  let details=0,draws=0;
  group.traverse(o=>{assert.equal(o.userData.id,job.id);if(!o.isMesh)return;draws++;assert(o.geometry.attributes.position.array.every(Number.isFinite),job.id);if(o.isInstancedMesh){details+=o.count;assert(o.instanceMatrix.array.every(Number.isFinite));}});
  assert(details>(job.model==='stone'?0:30),job.id+' lacks detail');assert(draws<30,job.id+' uses too many draw calls');
  const box=new THREE.Box3().setFromObject(group),xs=job.points.map(p=>p.x),zs=job.points.map(p=>p.z),margin=5.5; // canopies and roof overhangs oversail the walls
  assert(box.min.x>Math.min(...xs)-margin&&box.max.x<Math.max(...xs)+margin&&box.min.z>Math.min(...zs)-margin&&box.max.z<Math.max(...zs)+margin,job.id+' leaves its mapped outline');
  assert(box.max.y>job.height&&box.max.y<job.height+7,job.id+' height');assert(box.min.y>-.1);
}
const make=id=>{const j=jobs.find(j=>j.id===id);return addArchitecture(new THREE.Group(),j.points,j,surfaces);},part=(g,name)=>g.children.find(c=>c.name===name);
// Education faces the Great Court: its projecting fins must be on the east side.
const fins=part(make('education'),'white'),m=new THREE.Matrix4(),p=new THREE.Vector3();let louvres=0;
const e=jobs.find(j=>j.id==='education').points,inside=q=>{let y=false;for(let i=0,j=e.length-1;i<e.length;j=i++){const a=e[i],b=e[j];if((a.z>q.z)!==(b.z>q.z)&&q.x<(b.x-a.x)*(q.z-a.z)/(b.z-a.z)+a.x)y=!y;}return y;};
const inst=make('education').children.filter(c=>c.isInstancedMesh&&c.name==='white')[0];
for(let i=0;i<inst.count;i++){inst.getMatrixAt(i,m);p.setFromMatrixPosition(m);if(!inside(p))louvres++;}
assert(fins&&louvres>200,'Louvres must stand outside the wall');
assert(part(make('admin'),'pebble')&&part(make('gandhi'),'terracotta')&&part(make('gandhi'),'ochre')&&part(make('library'),'roofWhite')&&part(make('towers'),'blueGlass'));
console.log('OK: '+jobs.length+' photo-referenced building models within their mapped outlines');
