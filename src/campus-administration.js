// Former library / Administration Block at the Great Court. The OSM perimeter
// is preserved; the seven repeated bays and all vertical dimensions are inferred
// from the university aerial and ground-level photographs, not surveyed.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {roofFrame} from './campus-roofs.js';
import {enhance} from './realism.js';

export const administrationProfile={
  architecture:'Folded plate roof · branching giraffe-like rubble-faced piers · deep glazed gables · shaded ground-floor colonnade',
  confidence:'Photo-referenced Great Court façade; seven bays estimated, rear elevation and all dimensions interpreted',
  visual:'https://administration.uonbi.ac.ke/slideshow-entry/administration-department-central',
  detail:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/08110ce3-2e25-49b8-a1e6-13c85d166618/content#page=2',
  view:{offset:[-35,9,68],y:5.8}
};
const BAY_COUNT=7, RISE=1.75, THICK=.22, BASE=.20;
function clip(poly,axis,limit,above){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=a[axis]-limit,db=b[axis]-limit,aa=above?da>=-1e-8:da<=1e-8,bb=above?db>=-1e-8:db<=1e-8;
    if(aa)out.push(a);
    if(aa!==bb){const t=da/(da-db);out.push({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t});}
  }
  return out;
}
export function administrationLayout(points,height){
  const frame=roofFrame(points);if(!frame)return null;
  const {local,world,u0,u1,v0,v1}=frame;
  // The front is the south-facing long edge bordering the Great Court.
  const side=world((u0+u1)/2,v0).z>world((u0+u1)/2,v1).z?-1:1,edge=side<0?v0:v1;
  let best;
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length],len=Math.abs(b.u-a.u);
    if(Math.abs(a.v-edge)<.6&&Math.abs(b.v-edge)<.6&&(!best||len>best.len))best={a,b,len};
  }
  if(!best)return null;
  const start=Math.min(best.a.u,best.b.u),end=Math.max(best.a.u,best.b.u),bay=(end-start)/BAY_COUNT;
  const faceV=(best.a.v+best.b.v)/2,base=height+BASE;
  const peakAt=u=>{const t=THREE.MathUtils.clamp((u-start)/bay,0,BAY_COUNT);return base+RISE*(1-Math.abs((t%1)*2-1));};
  const cuts=[u0,...Array.from({length:BAY_COUNT*2+1},(_,i)=>start+bay*i/2),u1].sort((a,b)=>a-b).filter((u,i,a)=>i===0||u-a[i-1]>.00001);
  return {frame,side,start,end,bay,faceV,base,peakAt,cuts,folds:BAY_COUNT};
}
export function administrationRoofGeometry(points,height){
  const l=administrationLayout(points,height);if(!l)return null;
  const {frame,peakAt,cuts}=l,{local,world}=frame;
  const data={layout:l,top:[],soffit:[],fascia:[]};for(const k of ['top','soffit','fascia'])data[k+'UV']=[];
  function push(k,p,y){const w=world(p.u,p.v);data[k].push(w.x,y,w.z);data[k+'UV'].push(p.u,p.v);}
  function tri(k,a,b,c,ha,hb,hc,normal=0){
    const cross=(b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);
    if(normal&&Math.abs(cross)<1e-9)return;
    if(normal&&cross*normal>0){[b,c]=[c,b];[hb,hc]=[hc,hb];}
    push(k,a,ha);push(k,b,hb);push(k,c,hc);
  }
  // Clip every triangular fragment at every fold. No rectangular roof spills
  // across the mapped recesses on the east and west elevations.
  const tris=THREE.ShapeUtils.triangulateShape(local.map(p=>new THREE.Vector2(p.u,p.v)),[]);
  for(const indices of tris){
    const poly=indices.map(i=>local[i]);
    for(let k=1;k<cuts.length;k++){
      const q=clip(clip(poly,'u',cuts[k-1],true),'u',cuts[k],false);
      for(let i=1;i+1<q.length;i++){
        const [a,b,c]=[q[0],q[i],q[i+1]],ys=[peakAt(a.u),peakAt(b.u),peakAt(c.u)];
        tri('top',a,b,c,...ys,1);tri('soffit',a,b,c,...ys.map(y=>y-THICK),-1);
      }
    }
  }
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length],d=b.u-a.u,t=[0,1];
    if(Math.abs(d)>1e-7)for(const cut of cuts){const q=(cut-a.u)/d;if(q>1e-6&&q<1-1e-6)t.push(q);}
    t.sort((a,b)=>a-b);
    const at=t=>({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t});
    for(let j=1;j<t.length;j++){
      const p=at(t[j-1]),q=at(t[j]),hp=peakAt(p.u),hq=peakAt(q.u);
      tri('fascia',p,q,q,hp,hq,hq-THICK);tri('fascia',p,q,p,hp,hq-THICK,hp-THICK);
    }
  }
  return data;
}
function meshFrom(data,key,material,name,group){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(data[key],3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(data[key+'UV'],2));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
}
function solid(poly,depth,z,frame){
  const shape=new THREE.Shape(poly.map(([x,y])=>new THREE.Vector2(x,y)));
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1}).translate(0,0,z).rotateY(frame.angle);
}
function footprintMass(points,frame,h,y){
  const p=points.map(({u,v})=>frame.world(u,v));
  const shape=new THREE.Shape(p.map(x=>new THREE.Vector2(x.x,-x.z)));
  return new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:1}).rotateX(-Math.PI/2).translate(0,y,0);
}
export function addAdministrationBuilding(parent,points,lm,surfaces){
  const roof=administrationRoofGeometry(points,lm.height);if(!roof)return null;
  const group=new THREE.Group();group.name='Main Administration Block · photo-referenced';group.userData.id=lm.id;parent.add(group);
  const {frame,side,start,end,bay,faceV,peakAt,base,folds}=roof.layout,local=frame.local;
  const finish=(key,extra={})=>surfaces.science.material(key,{side:THREE.DoubleSide,...extra});
  const materials={
    aggregate:finish('aggregate',{color:new THREE.Color().setRGB(1.22,1.18,1.12)}),core:finish('aggregate',{color:0xc0b29a}),fascia:finish('fascia',{color:0xf2f1de}),
    soffit:new THREE.MeshStandardMaterial({color:0x313735,roughness:.84,side:THREE.DoubleSide}),
    trim:new THREE.MeshStandardMaterial({color:0x77716a,roughness:.55,metalness:.23}),
    dark:new THREE.MeshStandardMaterial({color:0x332d28,roughness:.85}),
    roof:finish('roofPale',{color:0xe4e1d8,roughness:.85}),
    glass:new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.24,metalness:.27,envMapIntensity:1.05,side:THREE.DoubleSide}),
  };
  for(const [k,m] of Object.entries(materials))enhance(m,['aggregate','core','fascia','roof'].includes(k)?'weather':'plain',{amount:.45});
  meshFrom(roof,'top',materials.roof,'Seven footprint-clipped pitched roof folds',group);
  meshFrom(roof,'soffit',materials.soffit,'Deep dark folded soffit',group);
  meshFrom(roof,'fascia',materials.fascia,'Continuous pale zigzag roof edge',group);
  const parts={};
  function add(k,g,tint){
    if(g.index){const prev=g;g=g.toNonIndexed();prev.dispose();}
    if(k==='glass'){const c=new THREE.Color(tint),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);g.setAttribute('color',new THREE.BufferAttribute(a,3));}
    (parts[k]??=[]).push(g);
  }
  const depthV=d=>faceV-side*d;
  function panel(k,poly,near,far,tint){const a=depthV(near),b=depthV(far);add(k,solid(poly,Math.abs(a-b),Math.min(a,b),frame),tint);}
  function box(k,x,y,w,h,near,far,tint){if(w<=0||h<=0)return;panel(k,[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],near,far,tint);}
  // Recess the occupied walls, leaving a true open covered ground-floor arcade
  // and a narrow upper lightwell between the sculptural screen and glazing.
  const clipAt=d=>clip(local,'v',depthV(d),side<0);
  add('core',footprintMass(clipAt(1.74),frame,base-.64,BASE));
  const arcade=2.70,webY=3.27;
  // Outer angular web, high vertical stems, and branch-like widened feet. The
  // folded roof valleys coincide with the eight boundary piers of seven bays.
  for(let j=0;j<=folds;j++){
    const x=start+j*bay,lo=Math.max(start+.035,x-1.22),hi=Math.min(end-.035,x+1.22),lhi=Math.max(start+.035,x-.63),rhi=Math.min(end-.035,x+.63);
    const neckL=Math.max(start+.035,x-.82),neckR=Math.min(end-.035,x+.82);
    panel('aggregate',[[lo,webY-.1],[hi,webY-.1],[neckR,4.75],[rhi,base-.14],[lhi,base-.14],[neckL,4.75]],.10,.78);
    box('aggregate',Math.max(start+.37,Math.min(end-.37,x)),1.42,.70,2.45,.27,.93);
  }
  // A continuous angular spandrel flows between the piers with glazing just
  // below each peaked opening, mirroring the photographed giraffe motif.
  for(let j=0;j<folds;j++){
    const a=start+j*bay,b=a+bay,c=(a+b)/2;
    panel('aggregate',[[a,3.78],[c,2.83],[b,3.78],[b,4.60],[c,3.59],[a,4.60]],.11,.84);
    // Ground glazing is set well back behind the arcade; the ground columns
    // and the long thin canopy cast actual shadows.
    const count=5,pitch=bay/count;
    for(let n=0;n<count;n++){
      const x=a+(n+.5)*pitch,shade=(j*17+n*7)%11,glass=new THREE.Color().setRGB(.075+shade*.006,.105+shade*.005,.11+shade*.007);
      box('glass',x,1.50,pitch-.075,2.14,1.66,1.71,glass);
      box('trim',x-pitch/2,1.50,.055,2.35,1.61,1.68);
      // Tall multipane gable glazing rises to meet the folded roof.
      const left=x-pitch*.47,right=x+pitch*.47,topL=peakAt(left)-THICK-.12,topR=peakAt(right)-THICK-.12;
      for(const [bottom,top] of [[3.15,5.35],[5.43,7.15]]){
        box('glass',x,(bottom+top)/2,pitch-.075,top-bottom,1.16,1.24,glass);
        box('trim',x,(bottom+top)/2,pitch,.055,1.07,1.17);
      }
      panel('glass',[[left,7.23],[right,7.23],[right,topR],[left,topL]],1.16,1.24,glass);
      box('trim',left,(3.13+topL)/2,.065,topL-3.13,1.065,1.21);
      if(n===count-1)box('trim',right,(3.13+topR)/2,.065,topR-3.13,1.065,1.21);
      box('trim',x,5.39,pitch,.08,1.04,1.18);
      box('trim',x,7.19,pitch,.09,1.04,1.18);
    }
    // Thin alternating projecting sun shades, pale leading edges with dark undersides.
    if(j%2===0){
      box('soffit',c,5.75,bay*.89,.20,.02,1.45);
      box('fascia',c,5.87,bay*.89,.10,.02,1.45);
    }
  }
  box('soffit',(start+end)/2,arcade,end-start,.20,.015,1.75);
  box('fascia',(start+end)/2,arcade+.14,end-start,.13,.015,1.75);
  // Rear and short elevations are deliberately a restrained interpretation:
  // masonry bays and transom glazing sit within the mapped edge, not a clone
  // of the front. Dark gables close the space below the folded plate.
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length],du=b.u-a.u,dv=b.v-a.v,len=Math.hypot(du,dv);
    if(len<2.15||Math.abs(a.v-faceV)<.5&&Math.abs(b.v-faceV)<.5)continue;
    const w=frame.world((a.u+b.u)/2,(a.v+b.v)/2),rot=frame.angle-Math.atan2(dv,du);
    const count=Math.max(1,Math.round(len/2.35)),p=len/count;
    for(let n=0;n<count;n++){
      const t=(n+.5)/count,u=a.u+du*t,v=a.v+dv*t,wp=frame.world(u,v);
      for(let level=0;level<2;level++){
        const g=new THREE.BoxGeometry(p*.74,1.72,.12).rotateY(rot).translate(wp.x,4.16+level*2.75,wp.z);
        add('glass',g,new THREE.Color(0x414e50));
      }
      const top=peakAt(u)-THICK;
      if(top>base-.27)add('core',new THREE.BoxGeometry(p,.16+top-(base-.42),.14).rotateY(rot).translate(wp.x,(top+base-.42)/2,wp.z));
    }
  }
  for(const [key,list] of Object.entries(parts)){
    const merged=mergeGeometries(list);list.forEach(x=>x.dispose());
    if(!merged)throw new Error('Invalid Administration mesh batch '+key);
    const mesh=new THREE.Mesh(merged,materials[key]);mesh.name='Administration · '+key;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  group.traverse(o=>{if(o.isMesh)o.userData.id=lm.id;});
  return group;
}
