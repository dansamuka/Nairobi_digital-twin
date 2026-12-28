// Photo-referenced models for the historic science precinct. Plan geometry is
// the audited OSM footprint. All facade dimensions and elevations are estimates.
import * as THREE from 'three';
import { roofFrame, addCampusRoof } from './campus-roofs.js';

export const scienceProfiles={
  hyslop:{
    architecture:'Hollow concrete sun-screen · blue steel bands · V-shaped supports · ornamental end wall',
    confidence:'Photo-referenced main elevation and roofline; reverse elevation and relief simplified',
    visual:'https://ipmo.uonbi.ac.ke/node/259',
    detail:'https://archidatum.com/gallery?id=3455&node=3446',
    view:{offset:[45,19,60],y:7.6},
  },
  'science-theatre':{
    architecture:'Low, rounded twin-lobed auditorium mass · two roof surfaces · curved concrete fascia',
    confidence:'Aerial-photo interpretation; wall openings, roof levels and precise materials estimated',
    visual:'https://humanresource.uonbi.ac.ke/',
    detail:'https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=80',
    view:{offset:[48,53,50],y:3.2},
  }
};

const BASE=.20;
function extrude(points,height){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  return new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1}).rotateX(-Math.PI/2);
}
// A tube has inner and outer walls and two annular end faces, not a solid
// disk or a decal. One reusable mesh is instanced across the facade.
export function concreteTubeGeometry(segments=16){
  const profile=[[.42,-.5],[.5,-.5],[.5,.5],[.42,.5],[.42,-.5]].map(([r,y])=>new THREE.Vector2(r,y));
  return new THREE.LatheGeometry(profile,segments).rotateX(Math.PI/2);
}
function makeBatch(group,geo,material,items,name){
  if(!items.length){geo.dispose();material.dispose();return;}
  const mesh=new THREE.InstancedMesh(geo,material,items.length),obj=new THREE.Object3D();
  mesh.name=name;
  for(let i=0;i<items.length;i++){
    const {p,s,angle=0,q,color}=items[i];obj.position.set(...p);obj.scale.set(...s);
    if(q)obj.quaternion.copy(q);else obj.rotation.set(0,angle,0);
    obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    if(color!==undefined)mesh.setColorAt(i,new THREE.Color(color));
  }
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
function mass(group,points,height,y,material,name){
  const mesh=new THREE.Mesh(extrude(points,height),material);mesh.name=name;mesh.position.y=y;
  mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function palette(surfaces){
  const concrete=surfaces.base('ivory',{color:0xdedbd1,roughness:.94});
  return {
    concrete, pale:surfaces.base('ivory',{color:0xf3f2ed,roughness:.89}),
    aggregate:surfaces.base('stone',{color:0xbdb1a0,roughness:1}),
    plinth:surfaces.base('stone',{color:0x8f7d71,roughness:.99}),
    seam:new THREE.MeshStandardMaterial({color:0x777972,roughness:.95}),
    blue:new THREE.MeshStandardMaterial({color:0x317b9b,roughness:.55,metalness:.19}),
    glass:new THREE.MeshStandardMaterial({color:0x153b50,roughness:.23,metalness:.4,envMapIntensity:1.2}),
    groundglass:new THREE.MeshStandardMaterial({color:0x252e30,roughness:.38,metalness:.25}),
    relief:surfaces.base('stone',{color:0xa5a096,roughness:.99}),
    // Instance colors tint real procedural concrete, rather than baking dots.
    tubes:surfaces.base('ivory',{color:0xffffff,roughness:.94,side:THREE.DoubleSide}),
    door:new THREE.MeshStandardMaterial({color:0x49443b,roughness:.86}),
  };
}
function buildHyslop(group,points,lm,surfaces){
  const frame=roofFrame(points);if(!frame)return;
  const {u0,u1,v0,v1,world,angle}=frame,U=u1-u0,V=v1-v0,h=lm.height;
  const mats=palette(surfaces),items={},rings=[],motifs=[];
  const w=(u,y,v)=>{const p=world(u,v);return [p.x,y,p.z];};
  function box(k,u,y,v,du,dy,dv,rotation=angle){if(du<=0||dy<=0||dv<=0)return;(items[k]??=[]).push({p:w(u,y,v),s:[du,dy,dv],angle:rotation});}
  function beam(k,a,b,width,depth){
    const p=new THREE.Vector3(...w(...a)),q=new THREE.Vector3(...w(...b)),delta=q.clone().sub(p);
    (items[k]??=[]).push({p:p.add(q).multiplyScalar(.5).toArray(),s:[width,delta.length(),depth],q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize())});
  }
  const rect=(a,b,c,d)=>[world(a,c),world(b,c),world(b,d),world(a,d)];
  const uc=(u0+u1)/2,vc=(v0+v1)/2,screenBottom=3.35,screenTop=h-.15;
  // Recessed podium and upper core are inside the mapped facade line.
  mass(group,rect(u0+.30,u1-.30,v0+1.30,v1-1.30),screenBottom-BASE,BASE,mats.groundglass.clone(),'Recessed ground floor');
  mass(group,rect(u0+.14,u1-.14,v0+.67,v1-.67),h-screenBottom+.20,screenBottom,mats.concrete.clone(),'Inset concrete upper structure');

  for(const side of [-1,1]){
    const edge=side<0?v0:v1;
    // The outermost ring front is aligned to the OSM perimeter. Deep openings
    // show the recessed glazing behind them and cast genuine shadows.
    const face=edge-side*.26,back=edge-side*.64,basev=edge-side*.55;
    const tier=(screenTop-screenBottom)/4,cols=Math.max(10,Math.round((U-1.0)/.86)),pitch=(U-1.0)/cols;
    const row=tier/4,diam=Math.min(pitch*.94,row*.94);
    for(let floor=0;floor<4;floor++){
      const lo=screenBottom+tier*floor;
      box('glass',uc,lo+tier*.5,back,U-.80,tier-.18,.12);
      box('blue',uc,lo+.055,face,U-.28,.15,.34);
      for(let c=0;c<cols;c++){
        const u=u0+.5+pitch*(c+.5);
        if(c%3===0)box('blue',u-pitch*.46,lo+tier*.5,back,.065,tier-.12,.08);
        for(let j=0;j<4;j++){
          const y=lo+row*(j+.5),shade=.83+.12*((c*79+j*43+floor*61+(side+1)*17)%19)/18;
          rings.push({p:w(u,y,face),s:[diam,diam,.42],angle,color:new THREE.Color().setRGB(shade,shade*.99,shade*.96)});
        }
      }
    }
    box('blue',uc,screenTop,face,U-.30,.12,.24);
    box('concrete',uc,screenBottom-.16,edge-side*.28,U-.1,.36,.68);

    // V-shaped exposed-aggregate piers support the raised screen; the
    // shadowed ground-floor windows/doors are set behind these piers.
    const n=Math.max(4,Math.round((U-2)/4.9)),span=(U-2.0)/n;
    for(let i=0;i<n;i++){
      const u=u0+1+span*(i+.5);
      const a=[u,BASE+.35,basev],b=[u-span*.43,screenBottom-.13,basev],c=[u+span*.43,screenBottom-.13,basev];
      beam('aggregate',a,b,.48,.65);beam('aggregate',a,c,.48,.65);
      box('groundglass',u,1.72,edge-side*1.24,span*.73,2.55,.13);
      box('blue',u,2.98,edge-side*1.13,span*.80,.10,.14);
    }
    // Ribbed brown masonry base and continuous shallow entrance steps.
    for(let step=0;step<3;step++){
      const width=.37*(3-step);
      box('plinth',uc,BASE+.09+step*.16,edge+side*(width/2-.25),U-.45,.18,width);
    }
    for(const u of [u0+1.35,u1-1.35]){
      box('plinth',u,1.58,edge-side*.55,2.15,2.8,1.55);
      for(let j=0;j<8;j++)box('aggregate',u,.45+j*.32,edge+side*.24,2.2,.13,.13);
    }
  }

  // The short ends are solid, vertically scored concrete. Only the southern
  // end has the documented ornamental relief; individual glyphs are abstract
  // interpretations of the photographed texture, not transcribed inscriptions.
  const southAtU1=world(u1,vc).z>world(u0,vc).z;
  for(const end of [-1,1]){
    const u=end<0?u0:u1,ornament=(end===1)===southAtU1;
    box('concrete',u-end*.11,(screenBottom+h)*.5,vc,.34,h-screenBottom,V-.05);
    box('plinth',u-end*.11,1.67,vc,.40,2.95,V-.32);
    for(let j=0;j<9;j++)box('aggregate',u+end*.12,.37+j*.30,vc,.16,.15,V-.20);
    for(let v=v0+.26;v<v1-.1;v+=.53)box('seam',u+end*.08,(screenBottom+h)*.5,v,.035,h-screenBottom-.14,.030);
    if(ornament){
      const pw=V*.36,pu=u+end*.20;
      box('relief',pu,(screenBottom+h)*.5,vc,.29,h-screenBottom+.33,pw);
      box('pale',pu+end*.15,(screenBottom+h)*.5,vc-pw/2,.11,h-screenBottom+.43,.13);
      box('pale',pu+end*.15,(screenBottom+h)*.5,vc+pw/2,.11,h-screenBottom+.43,.13);
      for(let r=0;r<18;r++)for(let c=0;c<9;c++){
        if((r>5&&r<8)||(r>12&&r<15)||((r*3+c*7)%13===0))continue;
        const v=vc-pw*.39+c*pw*.78/8,y=screenBottom+.55+r*(h-screenBottom-1.05)/17;
        motifs.push({p:w(pu+end*.164,y,v),s:[.17,.24,.05],angle:angle+Math.PI/2,color:0x9c998e});
      }
      // Large pale angular linework suggested by the documented end wall.
      for(let r=0;r<3;r++){
        const y=screenBottom+1.8+r*(h-screenBottom-3.2)/3.2;
        beam('pale',[pu+end*.19,y,vc-pw*.39],[pu+end*.19,y+2.1,vc+pw*.37],.075,.075);
        beam('pale',[pu+end*.19,y+2.1,vc-pw*.39],[pu+end*.19,y,vc+pw*.37],.075,.075);
      }
    }
  }
  for(const [name,list] of Object.entries(items))makeBatch(group,new THREE.BoxGeometry(1,1,1),mats[name].clone(),list,'Hyslop '+name);
  makeBatch(group,concreteTubeGeometry(16),mats.tubes.clone(),rings,'Hyslop hollow concrete tubes');
  makeBatch(group,concreteTubeGeometry(8),mats.relief.clone(),motifs,'Hyslop ornamental relief');
  Object.values(mats).forEach(m=>m.dispose());
}
function buildTheatre(group,points,lm,surfaces){
  const mats=palette(surfaces),frame=roofFrame(points);if(!frame)return;
  const h=lm.height;
  mass(group,points,h+.20-BASE-.52,BASE+.52,mats.concrete.clone(),'Science Theatre rounded mass');
  mass(group,points,.52,BASE,mats.plinth.clone(),'Science Theatre masonry plinth');
  // Preserve every curved/angled OSM perimeter segment rather than replacing
  // the two halls with boxes. Real fascia follows these edges.
  let signed=0;
  points.forEach((a,i)=>{const b=points[(i+1)%points.length];signed+=a.x*b.z-b.x*a.z;});
  const sign=signed>=0?1:-1,fascia=[],belt=[],wall=[],panels=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.08)continue;
    const nx=sign*dz/len,nz=-sign*dx/len,angle=-Math.atan2(dz,dx);
    const p=(y,offset)=>[(a.x+b.x)/2+nx*offset,y,(a.z+b.z)/2+nz*offset];
    fascia.push({p:p(h-.18,.10),s:[len+.09,.43,.30],angle});
    belt.push({p:p(h-.66,.07),s:[len+.02,.13,.16],angle});
    wall.push({p:p(.47,.03),s:[len+.05,.70,.12],angle});
    // Restrained side panels are illustrative, not a claim about actual
    // window or entrance count; the rounded ends remain largely opaque.
    if(len>4.4){
      const n=Math.max(1,Math.floor(len/2.6));
      for(let j=0;j<n;j++){
        const t=(j+.5)*len/n;
        panels.push({p:[a.x+dx*t/len+nx*.065,h*.54,a.z+dz*t/len+nz*.065],s:[len/n*.65,.58,.12],angle});
      }
    }
  }
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.pale.clone(),fascia,'Science Theatre pale curved fascia');
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.seam.clone(),belt,'Science Theatre fascia reveal');
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.plinth.clone(),wall,'Science Theatre perimeter base');
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.groundglass.clone(),panels,'Science Theatre illustrative clerestories');
  Object.values(mats).forEach(m=>m.dispose());
}
export function addScienceBuilding(parent,points,lm,surfaces){
  if(!scienceProfiles[lm.id])return null;
  const group=new THREE.Group();group.name=lm.name+' architectural model';
  if(lm.id==='hyslop')buildHyslop(group,points,lm,surfaces);
  else buildTheatre(group,points,lm,surfaces);
  addCampusRoof(group,points,lm,surfaces);
  group.traverse(o=>{o.userData.id=lm.id;});
  parent.add(group);return group;
}
