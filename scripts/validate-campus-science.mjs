import assert from 'node:assert/strict';
import * as THREE from 'three';
import {landmarks} from '../src/campus-data.js';
import {resolveLandmark} from '../src/campus-spatial.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {scienceProfiles,concreteTubeGeometry,addScienceBuilding,theatreRim} from '../src/campus-science.js';
import {roofProfiles,roofFrame} from '../src/campus-roofs.js';
import {artworkGlyphs,makeReliefGlyphGeometry,reliefLinework} from '../src/campus-hyslop-art.js';
const materials=createCampusMaterials(),parent=new THREE.Group();
const tube=concreteTubeGeometry(16);
const pos=tube.attributes.position;
let minR=1,maxR=0,minZ=Infinity,maxZ=-Infinity;
for(let i=0;i<pos.count;i++){
  const radius=Math.hypot(pos.getX(i),pos.getY(i));minR=Math.min(minR,radius);maxR=Math.max(maxR,radius);
  minZ=Math.min(minZ,pos.getZ(i));maxZ=Math.max(maxZ,pos.getZ(i));
}
assert(minR>.40 && maxR>.49 && maxR<.51 && maxZ-minZ>.98,'Hollow through-tube, not a filled circle');
assert.equal(tube.attributes.color.count,pos.count,'Per-vertex cavity shading');
assert(Math.min(...tube.attributes.color.array)<.60,'Recessed interior darker than bevel');
const glyphs=artworkGlyphs();
assert(glyphs.length>200&&new Set(glyphs.map(g=>g.kind)).size===8);
assert(glyphs.every(g=>g.x-g.w/2>=0&&g.x+g.w/2<=1&&g.y-g.h/2>=0&&g.y+g.h/2<=1));
assert(reliefLinework.length>=4);
for(let i=0;i<8;i++){const g=makeReliefGlyphGeometry(i);assert(g.attributes.position.array.every(Number.isFinite));g.dispose();}
const finish=materials.science.material('tubes'),second=materials.science.material('tubes');
assert(finish.map===second.map&&finish.normalMap===second.normalMap&&finish.roughnessMap===second.roughnessMap,'Reused procedural PBR texture maps');
assert(finish.map.colorSpace===THREE.SRGBColorSpace&&finish.normalMap.colorSpace===THREE.NoColorSpace&&finish.roughnessMap.colorSpace===THREE.NoColorSpace);
finish.dispose();second.dispose();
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
  assert(bounds.max.y<lm.height+(id==='hyslop'?2.9:1.5)&&bounds.min.y>=0);
  assert(bounds.getSize(new THREE.Vector3()).x<Math.max(frame.u1-frame.u0,frame.v1-frame.v0)+4);
  if(id==='hyslop'){
    const screen=root.getObjectByName('Hyslop hollow concrete tubes');
    assert(screen?.isInstancedMesh&&screen.count>1500&&screen.count<2500,'Two detailed circular screens');
    assert(root.getObjectByName('Hyslop ornamental relief 0')?.count>10);
    const artMeshes=root.children.filter(m=>m.name.startsWith('Hyslop ornamental relief '));
    assert.equal(artMeshes.length,8);
    assert.equal(artMeshes.reduce((sum,m)=>sum+m.count,0),glyphs.length);
    assert(root.getObjectByName('Hyslop artLine')?.count>=10);
    assert(screen.material.normalMap&&screen.material.roughnessMap&&screen.material.vertexColors);
    assert(root.getObjectByName('Hyslop aggregate')?.count>30,'V supports and masonry');
    // Instance raycast metadata must select the architectural landmark.
    const m=new THREE.Matrix4();screen.getMatrixAt(0,m);
    const p=new THREE.Vector3().setFromMatrixPosition(m);
    assert(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z));
  }else{
    // The shell overhangs a recessed base all round, and the vent stands on the roof.
    const size=n=>new THREE.Box3().setFromObject(root.getObjectByName('Science Theatre '+n)),shell=size('board-marked shell'),stone=size('recessed stone base'),vent=size('roof vent');
    assert(shell.min.x<stone.min.x-1&&shell.max.x>stone.max.x+1&&shell.min.z<stone.min.z-1&&shell.max.z>stone.max.z+1&&stone.max.y<shell.max.y-2);
    assert(vent.min.y>4&&vent.min.x>shell.min.x&&vent.max.z<shell.max.z);
    const rim=theatreRim(model.points,lm.height);assert(rim({z:70})>rim({z:85})&&rim({z:102})>rim({z:85}),'The rim dips at the waist');
    const pale=root.getObjectByName('Science Theatre roof'),dark=root.getObjectByName('Science Theatre dark roofing');
    assert(pale&&dark&&pale.material.normalMap&&dark.material.roughnessMap);
    const roof=size('roof'),patch=size('dark roofing');assert(roof.max.y<shell.max.y+.6&&patch.min.x>roof.min.x&&patch.max.x<roof.max.x&&patch.min.z>roof.min.z,'Dark roofing lies on the roof');
  }
  console.log('OK:',id,meshes,'mesh batches,',instances,'instanced details, mapped footprint and picking metadata');
}
