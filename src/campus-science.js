// Photo-referenced models for the historic science precinct. Plan geometry is
// the audited OSM footprint. All facade dimensions and elevations are estimates.
import * as THREE from 'three';
import { roofFrame, addCampusRoof } from './campus-roofs.js';
import {artworkGlyphs,makeReliefGlyphGeometry,reliefLinework} from './campus-hyslop-art.js';

export const scienceProfiles={
  hyslop:{
    architecture:'Weathered hollow concrete sun-screen · recessed glazing · V-shaped piers · raised end-wall artwork',
    artwork:'Grouped abstract glyph-like relief and irregular pale angular lines; interpretive, not a transcription',
    artworkReference:'https://archidatum.com/gallery?id=3456&node=3446',
    confidence:'Photo-referenced screen and end-wall art composition; motifs, reverse elevation and dimensions interpreted',
    visual:'https://ipmo.uonbi.ac.ke/node/259',
    detail:'https://archidatum.com/gallery?id=3455&node=3446',
    view:{offset:[23,19,68],y:7.6},
  },
  'science-theatre':{
    architecture:'Waisted auditorium shell in board-marked concrete · overhanging a recessed stone base · pale coping · mushroom roof vent',
    confidence:'Photo-referenced shell, base, coping, vent and dark roofing; levels and door positions estimated',
    visual:'https://humanresource.uonbi.ac.ke/',
    detail:'https://procurement.uonbi.ac.ke/sites/procurement.uonbi.ac.ke/files/2024-02/TENDER%20FOR%20CLEANING%20AND%20GROUNDS.pdf#page=80',
    view:{offset:[25,38,28],y:5.2},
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
  // Bevelled cast-concrete rims; a real open bore with a baked cavity
  // tint supplies contact depth even with the campus-wide shadow atlas.
  const profile=[[.41,-.44],[.43,-.5],[.5,-.46],[.5,.46],[.43,.5],[.41,.44],[.41,-.44]].map(([r,y])=>new THREE.Vector2(r,y));
  const geo=new THREE.LatheGeometry(profile,segments).rotateX(Math.PI/2);
  const p=geo.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getY(i)),shade=r<.422?.52:r<.446?.91:.98;
    colors.push(shade,shade*.985,shade*.96);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return geo;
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
  const concrete=surfaces.science.material('concrete');
  return {
    concrete, pale:surfaces.science.material('fascia'),
    aggregate:surfaces.science.material('aggregate'),
    plinth:surfaces.science.material('aggregate',{color:0x95816b}),
    seam:new THREE.MeshStandardMaterial({color:0x75776e,roughness:.95}),
    blue:new THREE.MeshStandardMaterial({color:0x286d8b,roughness:.63,metalness:.19}),
    glass:new THREE.MeshStandardMaterial({color:0x274657,roughness:.24,metalness:.36,envMapIntensity:1.1}),
    groundglass:new THREE.MeshStandardMaterial({color:0x252e30,roughness:.38,metalness:.25}),
    relief:surfaces.science.material('art'),
    artStroke:surfaces.science.material('fascia',{color:0xd8d6d0}),
    artLine:new THREE.MeshStandardMaterial({color:0xe2e2d5,roughness:.83}),
    // Instance colors tint real procedural concrete, rather than baking dots.
    tubes:surfaces.science.material('tubes',{vertexColors:true,side:THREE.DoubleSide}),
    door:new THREE.MeshStandardMaterial({color:0x49443b,roughness:.86}),
  };
}
function buildHyslop(group,points,lm,surfaces){
  const frame=roofFrame(points);if(!frame)return;
  const {u0,u1,v0,v1,world,angle}=frame,U=u1-u0,V=v1-v0,h=lm.height;
  const mats=palette(surfaces),items={},rings=[],motifs=Array.from({length:8},()=>[]);
  const w=(u,y,v)=>{const p=world(u,v);return [p.x,y,p.z];};
  function box(k,u,y,v,du,dy,dv,rotation=angle,color){if(du<=0||dy<=0||dv<=0)return;(items[k]??=[]).push({p:w(u,y,v),s:[du,dy,dv],angle:rotation,color});}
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
    const face=edge-side*.27,back=edge-side*.68,basev=edge-side*.55;
    const tier=(screenTop-screenBottom)/4,cols=Math.max(10,Math.round((U-1.0)/.86)),pitch=(U-1.0)/cols;
    const row=tier/4,diam=Math.min(pitch*.94,row*.94);
    for(let floor=0;floor<4;floor++){
      const lo=screenBottom+tier*floor;
      // Recessed multi-pane glazing glimpsed through the concrete tube bores.
      // Small material variation breaks the uniform blue slab appearance.
      const bays=Math.ceil(cols/3),bw=(U-.80)/bays;
      for(let bay=0;bay<bays;bay++){
        const shade=.65+.28*((bay*29+floor*19+(side+1)*7)%13)/12;
        box('glass',u0+.4+bw*(bay+.5),lo+tier*.5,back,bw-.065,tier-.18,.12,angle,new THREE.Color().setRGB(shade,shade*.98,shade*.93));
        box('blue',u0+.4+bw*bay,lo+tier*.5,back+side*.07,.055,tier-.15,.10);
      }
      box('blue',uc,lo+.055,face,U-.28,.15,.34);
      for(let c=0;c<cols;c++){
        const u=u0+.5+pitch*(c+.5);
        if(c%3===0)box('blue',u-pitch*.46,lo+tier*.5,back,.065,tier-.12,.08);
        for(let j=0;j<4;j++){
          const y=lo+row*(j+.5),shade=.83+.12*((c*79+j*43+floor*61+(side+1)*17)%19)/18;
          rings.push({p:w(u,y,face),s:[diam,diam,.49],angle,color:new THREE.Color().setRGB(shade,shade*.99,shade*.96)});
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
      beam('aggregate',a,b,.62,.77);beam('aggregate',a,c,.62,.77);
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
      const pw=V*.42,pu=u+end*.22,artBottom=2.48,artTop=h+.48,ph=artTop-artBottom;
      // Tall darker panel projects from the ribbed end, with narrow pale edge
      // strips. All glyphs are actual relief strokes, not a flat decal.
      box('relief',pu,(artBottom+artTop)*.5,vc,.36,ph,pw);
      box('pale',pu+end*.20,(artBottom+artTop)*.5,vc-pw*.5,.14,ph+.16,.12);
      box('pale',pu+end*.20,(artBottom+artTop)*.5,vc+pw*.5,.14,ph+.16,.12);
      const artV=x=>vc+(end===1?1:-1)*(x-.5)*pw,artY=y=>artBottom+y*ph;
      const artU=pu+end*.197;
      for(const glyph of artworkGlyphs()){
        motifs[glyph.kind].push({p:w(artU,artY(glyph.y),artV(glyph.x)),s:[glyph.w*pw,glyph.h*ph,.50],
          angle:angle+end*Math.PI/2,color:new THREE.Color().setRGB(glyph.tint,glyph.tint*.99,glyph.tint*.93)});
      }
      for(const path of reliefLinework)for(let i=1;i<path.length;i++){
        const [x1,y1]=path[i-1],[x2,y2]=path[i];
        beam('artLine',[pu+end*.25,artY(y1),artV(x1)],[pu+end*.25,artY(y2),artV(x2)],.085,.095);
      }
    }
  }
  for(const [name,list] of Object.entries(items))makeBatch(group,new THREE.BoxGeometry(1,1,1),mats[name].clone(),list,'Hyslop '+name);
  makeBatch(group,concreteTubeGeometry(16),mats.tubes.clone(),rings,'Hyslop hollow concrete tubes');
  for(let i=0;i<motifs.length;i++)makeBatch(group,makeReliefGlyphGeometry(i),mats.artStroke.clone(),motifs[i],'Hyslop ornamental relief '+i);
  Object.values(mats).forEach(m=>m.dispose());
}
/** Height of the shell rim: high at the flared north end, dipping at the waist. */
export function theatreRim(points,h){
  const z0=Math.min(...points.map(p=>p.z)),z1=Math.max(...points.map(p=>p.z));
  return p=>{const t=(p.z-z0)/(z1-z0),dip=Math.exp(-(((t-.47)/.20)**2));return h+(1-t)*.75-dip*.62;};
}
function buildTheatre(group,points,lm,surfaces){
  const mats=palette(surfaces),h=lm.height,n=points.length,rim=theatreRim(points,h+BASE);
  let signed=0;points.forEach((a,i)=>{const b=points[(i+1)%n];signed+=a.x*b.z-b.x*a.z;});const sign=signed>=0?1:-1;
  const normals=points.map((p,i)=>{const a=points[(i+n-1)%n],b=points[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return {x:sign*dz/l,z:-sign*dx/l};});
  const ring=o=>points.map((p,i)=>({x:p.x+normals[i].x*o,z:p.z+normals[i].z*o}));
  // Loose surfaces with uv in metres; the shell leans out over a stone base.
  function surface(name,material,build){
    const v=[],uv=[],quad=(a,b,c,d,u0,u1,w0,w1)=>{for(const [q,s,t] of [[a,u0,w0],[b,u1,w0],[c,u1,w1],[a,u0,w0],[c,u1,w1],[d,u0,w1]]){v.push(...q);uv.push(s,t);}};
    build(quad,(pts,y)=>{for(const f of THREE.ShapeUtils.triangulateShape(points.map(p=>new THREE.Vector2(p.x,p.z)),[]))for(const i of f){v.push(pts[i].x,typeof y==='function'?y(points[i]):y,pts[i].z);uv.push(pts[i].x,pts[i].z);}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    material.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  const band=(quad,A,B,ya,yb)=>{let s=0;A.forEach((a,i)=>{const j=(i+1)%n,b=A[j],l=Math.hypot(b.x-a.x,b.z-a.z),f=(y,k)=>typeof y==='function'?y(points[k]):y;
    quad([a.x,f(ya,i),a.z],[b.x,f(ya,j),b.z],[B[j].x,f(yb,j),B[j].z],[B[i].x,f(yb,i),B[i].z],s,s+l,0,1);s+=l;});};
  const base=ring(-1.45),lower=ring(-.28),edge=ring(0),lip=ring(.16),inner=ring(-.55),low=2.45;
  surface('Science Theatre recessed stone base',mats.plinth.clone(),q=>band(q,base,base,BASE,low+.1));
  surface('Science Theatre board-marked shell',mats.concrete.clone(),(q,cap)=>{band(q,lower,edge,low,rim);cap(lower,low);});
  surface('Science Theatre pale coping',mats.pale.clone(),q=>{const top=p=>rim(p)+.16,under=p=>rim(p)-.36;band(q,lip,lip,under,top);band(q,lip,inner,top,top);band(q,inner,inner,p=>rim(p)-.5,top);band(q,edge,lip,under,under);});
  surface('Science Theatre roof',surfaces.science.material('roofPale',{color:0xc9c0b6}),(q,cap)=>cap(inner,p=>rim(p)-.34));
  // Vertical board joints around the overhanging shell.
  const joints=[];
  points.forEach((p,i)=>{const j=(i+1)%n,r=points[j],l=Math.hypot(r.x-p.x,r.z-p.z),k=Math.max(1,Math.round(l/.42));
    for(let c=0;c<k;c++){const t=c/k,x=p.x+(r.x-p.x)*t,z=p.z+(r.z-p.z)*t,top=rim({x,z})-.36,nx=normals[i].x*(1-t)+normals[j].x*t,nz=normals[i].z*(1-t)+normals[j].z*t;
      joints.push({p:[x-nx*.12,(low+top)/2,z-nz*.12],s:[.03,top-low,.06],angle:Math.atan2(nx,nz)});}});
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.seam.clone(),joints,'Science Theatre board joints');
  // Weathered darker roofing over the flared end, then the mushroom vent.
  const vent={x:-15.7,z:86.4},vy=rim(vent)-.36;
  const patch=new THREE.Shape([[-18.6,78.6],[-17.4,72.9],[-16,71.6],[-6.3,75.2],[-5.6,76.4],[-9.3,82]].map(([x,z])=>new THREE.Vector2(x,-z))),pg=new THREE.ShapeGeometry(patch,1).rotateX(-Math.PI/2),pp=pg.attributes.position;
  for(let i=0;i<pp.count;i++)pp.setY(i,rim({x:pp.getX(i),z:pp.getZ(i)})-.24);pg.computeVertexNormals();const dark=new THREE.Mesh(pg,surfaces.science.material('roofPale',{color:0x8d7d72}));dark.receiveShadow=true;dark.name='Science Theatre dark roofing';group.add(dark);
  const cowl=new THREE.Mesh(new THREE.LatheGeometry([[1.45,0],[1.25,.28],[.72,.82],[.62,.95],[.62,1.12],[.86,1.16],[.80,1.34],[.35,1.46],[0,1.48]].map(q=>new THREE.Vector2(...q)),28),mats.pale.clone());
  cowl.material.side=THREE.DoubleSide;cowl.position.set(vent.x,vy,vent.z);cowl.castShadow=cowl.receiveShadow=true;cowl.name='Science Theatre roof vent';group.add(cowl);
  // Doors on the car-park side below the overhang.
  const doors=[];for(const i of [18,19]){const a=base[i],r=base[i+1],x=(a.x+r.x)/2,z=(a.z+r.z)/2;doors.push({p:[x,1.35,z],s:[2.0,2.3,.16],angle:-Math.atan2(r.z-a.z,r.x-a.x)});}
  makeBatch(group,new THREE.BoxGeometry(1,1,1),mats.door.clone(),doors,'Science Theatre doors');
  Object.values(mats).forEach(m=>m.dispose());
}
export function addScienceBuilding(parent,points,lm,surfaces){
  if(!scienceProfiles[lm.id])return null;
  const group=new THREE.Group();group.name=lm.name+' architectural model';
  if(lm.id==='hyslop')buildHyslop(group,points,lm,surfaces);
  else buildTheatre(group,points,lm,surfaces);
  if(lm.id==='hyslop')addCampusRoof(group,points,lm,surfaces);
  group.traverse(o=>{o.userData.id=lm.id;});
  parent.add(group);return group;
}
