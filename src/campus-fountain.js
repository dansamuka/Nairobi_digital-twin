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
// Tall leaning slab that curls over into a thin horizontal beak. The banded
// stone is generated per vertex; the outline follows campus gallery photographs.
function tallSlab(){
  const keys=[[.95,0,2.35,.86],[.62,1.25,2.20,.80],[.78,2.6,2.10,.74],[1.15,3.85,1.95,.66],[1.12,4.95,1.45,.56],[.30,5.72,.86,.46],[-.95,5.80,.42,.38],[-2.15,5.42,.10,.26]];
  const path=new THREE.CatmullRomCurve3(keys.map(k=>new THREE.Vector3(k[0],k[1],0))),steps=72,p=[],c=[],index=[],colour=new THREE.Color();
  const at=(i,n)=>{const t=i/steps*(keys.length-1),j=Math.min(keys.length-2,Math.floor(t)),f=t-j,s=f*f*(3-2*f);return keys[j][n]+(keys[j+1][n]-keys[j][n])*s;};
  const bands=[0xb08c6c,0xc4ab88,0x9d7159,0xb89878,0x94765f,0xcab596,0xa37a60],ring=[[-1,-.72],[-.82,-1],[-.3,-1],[.3,-1],[.82,-1],[1,-.72],[1,.72],[.82,1],[.3,1],[-.3,1],[-.82,1],[-1,.72]];
  for(let i=0;i<=steps;i++){
    const u=i/steps,o=path.getPoint(u),t=path.getTangent(u),nx=t.y,ny=-t.x,w=at(i,2)/2,d=at(i,3)/2;
    for(const [a,b] of ring){
      const x=o.x+nx*a*w,y=o.y+ny*a*w,z=b*d,n=Math.sin(x*3.1+y*.8)*.16+Math.sin(x*7.3-z*4)*.05,level=Math.max(0,(y+n+.4)*1.9),k=Math.floor(level),f=THREE.MathUtils.smoothstep(level-k,.72,1);
      p.push(x,y,z+Math.sin(x*21+y*17)*.012);colour.set(bands[k%7]).lerp(new THREE.Color(bands[(k+1)%7]),f).multiplyScalar(1+.10*Math.sin(x*13+y*29));c.push(colour.r,colour.g,colour.b);
    }
    if(i<steps)for(let j=0;j<12;j++){const q=i*12+j,r=i*12+(j+1)%12;index.push(q,q+12,r,r,q+12,r+12);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(index);g.computeVertexNormals();return g;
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
  const grey=surfaces.base('wetstone',{color:0xd4d2c8,roughness:.92,bumpMap:surfaces.maps.wetstone,bumpScale:.16});
  add(obj,tallSlab(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),[2.55,.2,-.25],-.06);
  shapeStone(obj,birdShape(),.56,[-2.35,.22,.05],grey,.07);
  // Stone plinths remain partially submerged.
  add(obj,new THREE.BoxGeometry(2.55,.19,.85),surfaces.base('wetstone'),[-2.30,.24,.18]);
  add(obj,new THREE.BoxGeometry(2.42,.15,.69),surfaces.base('wetstone'),[3.4,.15,.05]);
  // A small brass-coloured plaque, intentionally with no invented inscription.
  add(obj,new THREE.BoxGeometry(.34,.21,.025),new THREE.MeshStandardMaterial({color:0xae8648,metalness:.65,roughness:.49}),[3.2,1.1,.42]);
  for(let i=0;i<4;i++)stream(obj,[-1.9+i*.10,.62,.30],[-1.8+i*.10,.30,.85]);
  obj.traverse(o=>{if(o.isMesh)o.userData.id='fountain';});
  return obj;
}
