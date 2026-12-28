// Hand-modelled visual study of the 1962/63 Yajnik Memorial Fountain.
// Textures are original procedural stone and water; no photograph is embedded.
import * as THREE from 'three';

export const fountainReference={
  visual:'https://commons.wikimedia.org/wiki/File:Fountain_Knowledge_Univ_Nairobi_May19_R1600644.jpg',
  history:'https://sports.uonbi.ac.ke/index.php/latest-news/fountain-knowledge-icon-behold',
  confidence:'Photo-referenced sculptural silhouette; location, dimensions and reverse surfaces approximate'
};
function add(group,geometry,mat,pos,rotation=0){
  const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(...pos);mesh.rotation.y=rotation;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function shapeStone(group,shape,depth,position,materials,rotation=0){
  const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:4,steps:1,curveSegments:20,bevelSize:.085,bevelThickness:.085});
  // Original sculptural mesh receives fine, deterministic surface irregularity.
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=Math.sin(x*29+y*23+z*31)*Math.cos(y*19-z*17)*.026;
    p.setZ(i,depth*.5+(z-depth*.5)*(1+.15*Math.sin(x*1.3+y*.65)+.06*Math.cos(y*2.7))+n);
  }
  geo.computeVertexNormals();
  return add(group,geo,materials,position,rotation);
}
function tallShape(){
  // Warm red/brown rising stone mass with asymmetric crescent and pierced wall.
  const s=new THREE.Shape();s.moveTo(-1.10,0);s.bezierCurveTo(-1.35,1.1,-1.47,2.7,-1.32,3.72);
  s.lineTo(-.41,4.36);s.bezierCurveTo(.64,4.12,1.55,3.81,2.03,3.64);
  s.bezierCurveTo(.76,3.45,.31,2.9,.43,2.32);s.bezierCurveTo(.57,1.49,1.53,.90,1.42,.16);
  s.bezierCurveTo(.96,-.13,-.68,-.10,-1.10,0);
  const hole=new THREE.Path();hole.moveTo(-.80,2.50);hole.bezierCurveTo(-1.08,2.80,-1.04,3.37,-.79,3.31);hole.bezierCurveTo(-.55,3.08,-.66,2.69,-.80,2.50);s.holes.push(hole);
  const small=new THREE.Path();small.moveTo(-.45,2.16);small.bezierCurveTo(-.72,2.42,-.62,2.83,-.42,2.73);small.bezierCurveTo(-.24,2.50,-.25,2.29,-.45,2.16);s.holes.push(small);
  return s;
}
function birdShape(){
  // The low dark-gray zoomorphic form has two openings and swept sides,
  // with a curved raised neck and flat overhanging head.
  const s=new THREE.Shape();s.moveTo(-.64,0);s.bezierCurveTo(-1.2,.27,-1.40,.77,-1.43,.98);
  s.bezierCurveTo(-1.73,.82,-1.98,.32,-2.06,.42);s.bezierCurveTo(-2.24,1.28,-1.50,2.06,-.69,2.14);
  s.bezierCurveTo(-.86,2.55,-.62,3.10,.03,3.36);s.lineTo(-.40,3.53);
  s.bezierCurveTo(.10,3.70,1.00,3.52,1.26,3.26);s.bezierCurveTo(.26,3.22,.00,2.58,.55,2.20);
  s.bezierCurveTo(1.63,2.15,2.05,1.46,1.92,.64);s.bezierCurveTo(1.83,.48,1.56,1.02,1.31,1.13);
  s.bezierCurveTo(1.33,.65,1.05,.19,.70,0);s.lineTo(-.64,0);
  const hole=new THREE.Path();hole.absellipse(.01,1.34,.70,.54,0,Math.PI*2,true);s.holes.push(hole);
  const hole2=new THREE.Path();hole2.absellipse(.02,.39,.50,.24,0,Math.PI*2,true);s.holes.push(hole2);
  return s;
}
function basin(group,cx,cz,rx,rz,y,surfaces){
  // Low rounded rubble-stone coping with individual irregular blocks.
  const wall=new THREE.MeshStandardMaterial({map:surfaces.maps.stone,color:0xe1d4bd,roughness:.93,bumpMap:surfaces.maps.wetstone,bumpScale:.13});
  const rockGeo=new THREE.IcosahedronGeometry(1,1);
  const n=Math.ceil(Math.PI*(rx+rz)/.38),mesh=new THREE.InstancedMesh(rockGeo,wall,n),dummy=new THREE.Object3D();
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,wobble=1+.035*Math.sin(a*7);
    dummy.position.set(cx+rx*Math.cos(a)*wobble,y+.10,cz+rz*Math.sin(a)*wobble);
    dummy.rotation.set(.16*Math.sin(i*1.7),-a,.12*Math.cos(i*2.1));dummy.scale.set(.29+.05*Math.sin(i),.19+.05*Math.cos(i),.36);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new THREE.Color().setHSL(.10+.018*Math.sin(i*2.9),.11,.79+.15*Math.cos(i*3.9)));
  }
  mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  const geometry=new THREE.CircleGeometry(1,96);geometry.rotateX(-Math.PI/2);geometry.scale(rx*.97,1,rz*.97);
  const water=new THREE.MeshPhysicalMaterial({color:0x1d2b22,metalness:.05,roughness:.09,clearcoat:.3,clearcoatRoughness:.08,envMapIntensity:.42});
  water.onBeforeCompile=shader=>{
    // Gentle static ripple normals; no animation or additional render loop.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       normal=normalize(normal+vec3(.085*sin(vViewPosition.x*39.+vViewPosition.z*17.),.05*cos(vViewPosition.z*45.+vViewPosition.y*11.),0.));
    `);
  };
  add(group,geometry,water,[cx,y+.11,cz]);
}
function stream(group,start,end){
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...start),new THREE.Vector3(start[0]+.1,(start[1]+end[1])*.50,start[2]+.29),new THREE.Vector3(...end));
  const mat=new THREE.MeshPhysicalMaterial({color:0xd1e6e9,transparent:true,opacity:.39,roughness:.14,metalness:.15,clearcoat:1,depthWrite:false});
  const m=add(group,new THREE.TubeGeometry(curve,18,.012,5,false),mat,[0,0,0]);m.castShadow=false;
}
export function addFountain(group,center,surfaces){
  const obj=new THREE.Group();obj.position.set(center.x,.11,center.z);obj.rotation.y=-.13;group.add(obj);
  // Two contiguous shallow pools, on a landscaped forecourt; photo-inferred plan.
  basin(obj,-2.18,0,3.65,2.75,.15,surfaces);basin(obj,3.38,.40,2.54,2.22,.0,surfaces);
  const sc=surfaces.base('sculpture',{roughness:.89,bumpMap:surfaces.maps.sculpture,bumpScale:.13});
  const grey=surfaces.base('wetstone',{color:0xd4d2c8,roughness:.92,bumpMap:surfaces.maps.wetstone,bumpScale:.16});
  shapeStone(obj,tallShape(),.60,[-2.58,.31,-.22],sc,-.10);
  shapeStone(obj,birdShape(),.56,[2.16,.22,-.03],grey,.07);
  // Low-relief stone insets evoke the monument's weathered animal mosaic.
  // Locations are interpreted from the front view, not a traced engraving.
  const chips=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0xb89572,roughness:.98}),54);
  const dummy=new THREE.Object3D();
  for(let i=0;i<54;i++){
    const row=Math.floor(i/6),col=i%6,yy=.50+row*.115,xx=-2.87+col*.095+.025*Math.sin(i*3.2);
    dummy.position.set(xx,yy,.46+.018*Math.sin(i*1.7));dummy.scale.set(.045+.012*Math.sin(i),.052,.028);dummy.rotation.set(0,0,i*1.73);dummy.updateMatrix();
    chips.setMatrixAt(i,dummy.matrix);chips.setColorAt(i,new THREE.Color().setHSL(.09,.20,.63+.14*Math.sin(i*2.9)));
  }
  obj.add(chips);
  // Stone plinths remain partially submerged.
  add(obj,new THREE.BoxGeometry(2.55,.19,.85),surfaces.base('wetstone'),[-2.40,.24,.18]);
  add(obj,new THREE.BoxGeometry(2.42,.15,.69),surfaces.base('wetstone'),[2.16,.15,.31]);
  // A small brass-coloured plaque, intentionally with no invented inscription.
  add(obj,new THREE.BoxGeometry(.34,.21,.025),new THREE.MeshStandardMaterial({color:0xae8648,metalness:.65,roughness:.49}),[-1.53,1.26,.40]);
  for(let i=0;i<17;i++)stream(obj,[-1.22+i*.052,3.91-i*.021,.48+.016*Math.sin(i)],[-1.20+i*.065,.28,.90+.11*Math.sin(i*2.2)]);
  for(let i=0;i<4;i++)stream(obj,[.76+i*.10,.50,.24],[.88+i*.10,.12,.75]);
  obj.traverse(o=>{if(o.isMesh)o.userData.id='fountain';});
  return obj;
}
