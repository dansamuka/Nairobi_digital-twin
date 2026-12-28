import assert from 'node:assert/strict';
import * as THREE from 'three';
import {landmarks,presets} from '../src/campus-data.js';
import {resolveLandmark,spatialSnapshot,projectPoint} from '../src/campus-spatial.js';
import {polygonAreaXZ} from '../src/geo.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {administrationLayout,administrationRoofGeometry,addAdministrationBuilding,administrationProfile} from '../src/campus-administration.js';
import {entranceProfiles,resolveEntrance,addEntrance,bridgeHeights,customBridgeWays} from '../src/campus-entrances.js';
const materials=createCampusMaterials(),group=new THREE.Group(),lm=landmarks.find(x=>x.id==='admin'),a=resolveLandmark(lm),court=resolveLandmark(landmarks.find(x=>x.id==='court'));
assert.equal(a.source.id,79622529);assert.equal(a.confidence,'inferred-identity');
const l=administrationLayout(a.points,lm.height),roof=administrationRoofGeometry(a.points,lm.height);
assert.equal(l.folds,7);
const face=l.frame.world((l.start+l.end)/2,l.faceV);
assert((court.center.x-face.x)*l.frame.vx*l.side+(court.center.z-face.z)*l.frame.vz*l.side>0,'Facade must face Great Court');
for(let i=0;i<l.folds;i++){
  const u=l.start+i*l.bay;
  assert(Math.abs(l.peakAt(u)-l.base)<1e-6);
  assert(l.peakAt(u+l.bay/2)-l.base>1.6);
}
function area(arr){let sum=0;for(let i=0;i<arr.length;i+=9){const [x,,z,X,,Z,U,,V]=arr.slice(i,i+9);sum+=Math.abs((X-x)*(V-z)-(Z-z)*(U-x))/2;}return sum;}
assert(Math.abs(area(roof.top)-polygonAreaXZ(a.points))<.02,'Folded roof must cover mapped outline exactly');
assert(Math.abs(area(roof.soffit)-area(roof.top))<.02);
assert.equal(roof.top.length,roof.soffit.length);
for(let i=0;i<roof.top.length;i+=9)assert((roof.top[i+3]-roof.top[i])*(roof.top[i+8]-roof.top[i+2])-(roof.top[i+5]-roof.top[i+2])*(roof.top[i+6]-roof.top[i])<1e-7,'Up-facing roof');
const admin=addAdministrationBuilding(group,a.points,lm,materials);
assert(admin.children.some(x=>x.name.includes('Seven footprint-clipped')));
assert(admin.children.some(x=>x.name==='Administration · aggregate'&&x.material.normalMap&&x.material.roughnessMap));
assert(admin.children.some(x=>x.name==='Administration · glass'&&x.geometry.getAttribute('color')));
assert(administrationProfile.visual&&administrationProfile.confidence.includes('interpreted'));
assert(admin.children.length<14);assert(admin.children.every(x=>x.userData.id==='admin'));
const gate=resolveEntrance('main-gate',spatialSnapshot.elements),bridge=resolveEntrance('university-bridge',spatialSnapshot.elements);
assert.equal(gate.source.id,1532515161);assert.equal(gate.confidence,'inferred-gateway');
assert.deepEqual(gate.center,projectPoint(...gate.source.geometry[1]));
assert.equal(bridge.source.id,582460174);assert.equal(bridge.confidence,'mapped-route');
assert(bridge.source.tags.bridge==='yes'&&bridge.source.tags.highway==='footway');
assert.deepEqual(bridge.route,bridge.source.geometry.map(([lon,lat])=>projectPoint(lon,lat)));
assert.equal(bridge.stairs.length,2);assert.equal(customBridgeWays.size,3);
for(const s of bridge.stairs)assert(bridge.route.some(p=>Math.hypot(s[0].x-p.x,s[0].z-p.z)<.02),'Stairs connect to mapped deck');
const h=bridgeHeights(bridge.route);assert.equal(h[0],.20);assert.equal(h.at(-1),.20);assert(h.slice(1,-1).every(x=>x>=5));
for(const r of [gate,bridge]){
  assert(r.profile.geometryLabel&&r.profile.confidence&&r.profile.heightLabel);
  const feature=addEntrance(group,r,materials);assert(feature.children.length>=3&&feature.children.length<=10);
  feature.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(feature);assert(bounds.max.y>4&&bounds.max.y<9);
  for(const m of feature.children){
    assert(m.userData.id===r.profile.id&&m.geometry.attributes.position.array.every(Number.isFinite));
    assert(m.castShadow&&m.receiveShadow);
  }
}
assert(presets.some(p=>p.name==='Administration · façade')&&presets.some(p=>p.name==='Administration · roof'));
for(const id of Object.keys(entranceProfiles))assert(presets.some(p=>p.target===id));
console.log('OK: Administration roof/soffit coverage, seven aligned folded bays, court-facing façade, aggregated meshes, inferred gate, exact bridge/stair routes and preset metadata');
