import assert from 'node:assert/strict';
import * as THREE from 'three';
import {landmarks} from '../src/campus-data.js';
import {resolveLandmark} from '../src/campus-spatial.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {scienceProfiles,concreteTubeGeometry,addScienceBuilding} from '../src/campus-science.js';
import {roofProfiles,roofFrame} from '../src/campus-roofs.js';
const materials=createCampusMaterials(),parent=new THREE.Group();
const tube=concreteTubeGeometry(16);
const pos=tube.attributes.position;
let minR=1,maxR=0,minZ=Infinity,maxZ=-Infinity;
for(let i=0;i<pos.count;i++){
  const radius=Math.hypot(pos.getX(i),pos.getY(i));minR=Math.min(minR,radius);maxR=Math.max(maxR,radius);
  minZ=Math.min(minZ,pos.getZ(i));maxZ=Math.max(maxZ,pos.getZ(i));
}
assert(minR>.40 && maxR>.49 && maxR<.51 && maxZ-minZ>.98,'Hollow through-tube, not a filled circle');
tube.dispose();
for(const id of Object.keys(scienceProfiles)){
  const lm=landmarks.find(l=>l.id===id),model=resolveLandmark(lm);
  assert(model?.points&&model.confidence==='mapped');
  assert(roofProfiles[id].source&&scienceProfiles[id].visual&&scienceProfiles[id].confidence);
  const root=addScienceBuilding(parent,model.points,lm,materials);
  let meshes=0,instances=0,drawCalls=0;
  root.traverse(obj=>{
    if(obj.isMesh){
      assert.equal(obj.userData.id,id);assert(obj.geometry.attributes.position.array.every(Number.isFinite));
      meshes++;drawCalls++;if(obj.isInstancedMesh)instances+=obj.count;
    }
  });
  assert(meshes>=6&&drawCalls<120,id+' has missing features or excessive draw calls');
  const frame=roofFrame(model.points),center=new THREE.Vector3(model.center.x,lm.height*.5,model.center.z);
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(root);
  assert(bounds.containsPoint(center));
  assert(bounds.max.y<lm.height+1.5&&bounds.min.y>=0);
  assert(bounds.getSize(new THREE.Vector3()).x<Math.max(frame.u1-frame.u0,frame.v1-frame.v0)+4);
  if(id==='hyslop'){
    const screen=root.getObjectByName('Hyslop hollow concrete tubes');
    assert(screen?.isInstancedMesh&&screen.count>1500&&screen.count<2500,'Two detailed circular screens');
    assert(root.getObjectByName('Hyslop ornamental relief')?.count>75);
    assert(root.getObjectByName('Hyslop aggregate')?.count>30,'V supports and masonry');
    // Instance raycast metadata must select the architectural landmark.
    const m=new THREE.Matrix4();screen.getMatrixAt(0,m);
    const p=new THREE.Vector3().setFromMatrixPosition(m);
    assert(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z));
  }else{
    assert(root.getObjectByName('Science Theatre pale curved fascia').count===model.points.length);
    assert(root.getObjectByName('Science Theatre rounded mass'));
  }
  console.log('OK:',id,meshes,'mesh batches,',instances,'instanced details, mapped footprint and picking metadata');
}
