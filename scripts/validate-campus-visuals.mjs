import assert from 'node:assert/strict';
import * as THREE from 'three';
import {landmarks} from '../src/campus-data.js';
import {roofProfiles,foldedRoofGeometry,addCampusRoof} from '../src/campus-roofs.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {addFountain} from '../src/campus-fountain.js';
const square=[{x:0,z:0},{x:30,z:0},{x:30,z:20},{x:0,z:20}];
const concave=[...square.slice(0,2),{x:30,z:8},{x:12,z:8},{x:12,z:20},{x:0,z:20}];
const materials=createCampusMaterials();
for(const pts of [square,concave]){
  const r=foldedRoofGeometry(pts,'u',4,2,10);
  assert(r.roof.length>0&&r.side.length>0);
  assert(r.roof.every(Number.isFinite));
  const expected=pts===square?600:384;
  let area=0;
  for(let i=0;i<r.roof.length;i+=9){
    const [x,,z,a,,b,c,,d]=r.roof.slice(i,i+9);
    area+=Math.abs((a-x)*(d-z)-(b-z)*(c-x))/2;
  }
  assert(Math.abs(area-expected)<1e-5,`Roof clipping: ${area} vs ${expected}`);
  for(const lm of landmarks.filter(l=>l.height)){
    assert(roofProfiles[lm.id]?.source&&roofProfiles[lm.id].confidence);
    if(lm.id==='science-theatre')continue; // Its roof is part of the theatre model; see validate-campus-science.mjs.
    const g=new THREE.Group();addCampusRoof(g,pts,lm,materials);assert(g.children.length>0,lm.id);
    g.traverse(o=>{if(o.isMesh)assert(o.geometry.attributes.position.array.every(Number.isFinite),lm.id);});
  }
}
const g=new THREE.Group();const fountain=addFountain(g,{x:1,z:2},materials);
assert(fountain.children.length>10);
fountain.traverse(o=>{if(o.isMesh){assert.equal(o.userData.id,'fountain');assert(o.geometry.attributes.position.array.every(Number.isFinite));}});
console.log('OK: '+Object.keys(roofProfiles).length+' roof profiles, concave polygon clipping, fountain mesh and picking metadata');
