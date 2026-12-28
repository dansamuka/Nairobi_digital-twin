// Architectural context uses source footprints, mapped roof/colour/height tags,
// and three explicitly photo-referenced neighbouring landmarks. No textures
// or unverifiable as-built floor layouts are copied.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {facadeMaterial,tagBuilding,buildingSeed,wallColor,enhance} from './realism.js';
import {pointInPolygon,polygonCentroid} from './campus-spatial.js';

export const contextReferences={
  245262295:{summary:'Historic low-rise red-brick hotel, terracotta tiled roof and light entrance trim from the Fairmont brochure. Main wing association based on the mapped premises; exact multi-wing roof structure is unverified.',source:'https://pub-mediabox-storage.rxweb-prd.com/exhibitor/products/exh-9c34157f-95b6-4b5c-9ffd-3300afde54fc/product-documents/pro-0dae4fba-a0f0-401e-869c-b7bd243908d1/21e67cae-d939-4faa-ab63-cf753ed95c95.pdf#page=1',detail:'https://www.openstreetmap.org/way/83245285'},
  1558267697:{summary:'Blue reflective glazing, pale vertical structural ribs and stepped twin tower crown; owner and university reference photographs.',source:'https://www.kenyare.co.ke/about-us/property-investments/anniversary-towers-nairobi',detail:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/d9f0f6ab-18ae-4ddd-95b9-a47ba06f6d03/content#page=48'},
  79689255:{summary:'Circular chapel footprint and steep radiating roof with pale structural ribs; roof form interpreted from chapel photograph.',source:'https://stpaulshg.org/shared-files/3403/?Strategic+plan+2017-2020.pdf=#page=24'},
  123713852:{summary:'Theatre complex, with low terraced mass and red entrance marquee documented in recent exterior photography; fine details remain approximate.',source:'https://www.bignewsnetwork.com/news/278859018/kenya-nairobi-chinese-new-year-celebrations'}
};
export function contextColor(e){
  const raw=e.tags['building:colour'];
  if(raw&&(/^#[\da-f]{6}$/i.test(raw)||Object.hasOwn(THREE.Color.NAMES,raw.toLowerCase())))return new THREE.Color(raw);
  return e.id===245262295?new THREE.Color(0xaa745c):wallColor(buildingSeed(e.id));
}
export function contextRoofColor(e){
  const raw=e.tags['roof:colour'];
  if(raw&&(/^#[\da-f]{6}$/i.test(raw)||Object.hasOwn(THREE.Color.NAMES,raw.toLowerCase())))return new THREE.Color(raw);
  if(e.id===245262295)return new THREE.Color(0xa45339);
  return new THREE.Color(e.tags['roof:shape']==='gabled'||e.tags['roof:shape']==='hipped'?0xa15f48:0x99958d);
}
function surface(group,g,material,name){
  const m=new THREE.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;group.add(m);return m;
}
function polygonGeometry(points,h=0,holes=[]){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  for(const hole of holes)shape.holes.push(new THREE.Path(hole.map(p=>new THREE.Vector2(p.x,-p.z))));
  return (h?new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}):new THREE.ShapeGeometry(shape)).rotateX(-Math.PI/2);
}
export {polygonGeometry};
function edgeGeos(points,h){
  let a=points[0],b=points[1],max=0;
  for(let i=0;i<points.length;i++){
    const c=points[i],d=points[(i+1)%points.length],l=Math.hypot(d.x-c.x,d.z-c.z);
    if(l>max){max=l;a=c;b=d;}
  }
  const ux=(b.x-a.x)/max,uz=(b.z-a.z)/max,c=polygonCentroid(points),us=points.map(p=>(p.x-c.x)*ux+(p.z-c.z)*uz),vs=points.map(p=>(p.x-c.x)*-uz+(p.z-c.z)*ux);
  return {c,ux,uz,u0:Math.min(...us),u1:Math.max(...us),v0:Math.min(...vs),v1:Math.max(...vs)};
}
// Triangulate the true perimeter; introduce a ridge through triangle centroids
// for irregular roofs, without expanding beyond the mapped plan. Ridge shape
// is schematic; the wall/eaves height is kept separate from the mapped total.
export function mappedRoofGeometry(points,style,top,rise,holes=[]){
  const flat=polygonGeometry(points,0,holes),pos=flat.attributes.position,idx=flat.index,frame=edgeGeos(points),{c,ux,uz,u0,u1,v0,v1}=frame;
  const height=p=>{
    const u=(p.x-c.x)*ux+(p.z-c.z)*uz,v=(p.x-c.x)*-uz+(p.z-c.z)*ux;
    const f=Math.max(0,1-Math.abs((v-(v0+v1)/2)/Math.max(.1,(v1-v0)/2)));
    const g=Math.max(0,1-Math.abs((u-(u0+u1)/2)/Math.max(.1,(u1-u0)/2)));
    return top+rise*(style==='pyramidal'?Math.min(f,g):style==='hipped'?Math.min(f,Math.min(1,g*2)):f);
  };
  // Subdivide the triangulation so ridge interpolation applies inside faces,
  // including large rectangular roof outlines whose corners are at the eaves.
  const out=[],uv=[];
  const p=i=>({x:pos.getX(i),z:pos.getZ(i)}),n=idx?idx.count:pos.count;
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const add=(a,b,c)=>{for(const p of [a,b,c]){out.push(p.x,height(p),p.z);uv.push(p.x,p.z);}};
  for(let i=0;i<n;i+=3){
    const a=p(idx?idx.getX(i):i),b=p(idx?idx.getX(i+1):i+1),c=p(idx?idx.getX(i+2):i+2);
    const N=6,at=(j,k)=>({x:a.x+(b.x-a.x)*j/N+(c.x-a.x)*k/N,z:a.z+(b.z-a.z)*j/N+(c.z-a.z)*k/N});
    for(let j=0;j<N;j++)for(let k=0;k<N-j;k++){
      const x=at(j,k),y=at(j+1,k),z=at(j,k+1);add(x,y,z);
      if(j+k<N-1)add(y,at(j+1,k+1),z);
    }
  }
  for(const ring of [points,...holes])for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    // Close the inferred gable/hip return against the mapped eave perimeter.
    const count=6;
    for(let j=0;j<count;j++){
      const x=mix(a,b,j/count),y=mix(a,b,(j+1)/count);
      for(const [p,h] of [[x,top],[y,top],[y,height(y)],[x,top],[y,height(y)],[x,height(x)]]){out.push(p.x,h,p.z);uv.push(p.x,p.z);}
    }
  }
  flat.dispose();
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(out,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo;
}
export function contextStyle(e,height){
  const tags=e.tags,style=tags['roof:shape']||(e.id===245262295?'hipped':null),pitched=['gabled','hipped','pyramidal'].includes(style);
  const rise=pitched?Math.min(height*.28,Math.max(.75,Number(tags['roof:height'])||height*.18)):0;
  const min=Math.max(0,e.minHeight||Number(tags.min_height)||0);
  return {min,rise,style:style||'unverified',eaves:Math.max(min+.4,height-rise)};
}
// Chapel: the map fixes the perimeter; the photo establishes conical mass
// and radial ribs. The apex, ribs and windows are not survey measurements.
export function addChapel(group,pts,h){
  const c=polygonCentroid(pts),eaves=3.8,apex=12.5,roof=[],uv=[];
  const mat=enhance(new THREE.MeshStandardMaterial({color:0x515a57,roughness:.86,side:THREE.DoubleSide}),'weather');
  const wall=polygonGeometry(pts,eaves);tagBuilding(wall,79689255,eaves,new THREE.Color(0xbcbaa3),.91);wall.translate(0,.20,0);
  surface(group,wall,facadeMaterial(),'Chapel low masonry and glazed walls');
  const ribs=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length];
    roof.push(a.x,eaves+.2,a.z,b.x,eaves+.2,b.z,c.x,apex,c.z);uv.push(0,0,1,0,.5,1);
    if(i%2===0){
      const v=new THREE.Vector3(c.x-a.x,apex-eaves,c.z-a.z);
      const g=new THREE.BoxGeometry(.38,v.length(),.31);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));g.translate((c.x+a.x)/2,(apex+eaves)/2,(c.z+a.z)/2);ribs.push(g);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(roof,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();surface(group,g,mat,'Photo-referenced steep radial chapel roof');
  surface(group,mergeGeometries(ribs),new THREE.MeshStandardMaterial({color:0xe2dfd3,roughness:.8}),'Photo-referenced chapel structural ribs');ribs.forEach(g=>g.dispose());
}
export function addContextRoof(group,e,pts,height,surfaces){
  const st=contextStyle(e,height);
  if(st.rise){
    const geo=mappedRoofGeometry(pts,st.style,st.eaves+.20,st.rise,e.holes);
    surface(group,geo,surfaces.base(e.id===245262295?'terracotta':'roofMetal',{color:contextRoofColor(e),side:THREE.DoubleSide}),(e.tags['roof:shape']?'OSM roof form':'Photo-referenced roof interpretation')+' · '+st.style);
  }else if(e.tags['roof:colour']){
    const g=polygonGeometry(pts,0,e.holes);g.translate(0,height+.208,0);surface(group,g,surfaces.base('roof',{color:contextRoofColor(e),side:THREE.DoubleSide}),'OSM roof colour');
  }
}

function clipU(points,frame,bound,keepLess){
  const u=p=>(p.x-frame.c.x)*frame.ux+(p.z-frame.c.z)*frame.uz;
  const inside=p=>keepLess?u(p)<=bound:u(p)>=bound,out=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],aa=inside(a),bb=inside(b);
    if(aa)out.push(a);
    if(aa!==bb){const t=(bound-u(a))/(u(b)-u(a));out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
  }
  return out;
}
export function addAnniversary(group,points,height,surfaces){
  const frame=edgeGeos(points),mid=(frame.u0+frame.u1)/2,base=9;
  // Twin tower arrangement inferred from the published elevations within the
  // actual mapped perimeter; no invented footprint extensions.
  const podium=polygonGeometry(points,base);tagBuilding(podium,1558267697,base,new THREE.Color(0xd1d2cb),.91);podium.translate(0,.2,0);
  surface(group,podium,facadeMaterial(),'Anniversary Towers podium');
  const ribs=[];
  for(const [less,top,cut] of [[true,height-4,mid-.7],[false,height,mid+.7]]){
    const wing=clipU(points,frame,cut,less);if(wing.length<3)continue;
    const g=polygonGeometry(wing,top-base);tagBuilding(g,1558267697,top,new THREE.Color(0xb9c9d1),.96);g.translate(0,base+.2,0);
    surface(group,g,facadeMaterial(),'Photo-referenced blue-glass tower wing');
    const roof=polygonGeometry(wing);roof.translate(0,top+.22,0);surface(group,roof,surfaces.base('roof',{color:0x91b0bc}),'Mapped blue roof colour');
    for(let i=0;i<wing.length;i++){
      const a=wing[i],b=wing[(i+1)%wing.length],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<2.5)continue;
      for(let t=.4;t<d;t+=4.1){
        const bar=new THREE.BoxGeometry(.37,top-base,.37);bar.translate(a.x+dx*t/d,(top+base)/2+.2,a.z+dz*t/d);ribs.push(bar);
      }
    }
  }
  if(ribs.length){surface(group,mergeGeometries(ribs),new THREE.MeshStandardMaterial({color:0xd9d8cf,roughness:.74}),'Photo-referenced pale vertical piers');ribs.forEach(g=>g.dispose());}
}
export function addTheatreMarquee(group,points,accessPoint,surfaces){
  if(!accessPoint)return;
  let chosen=null;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],d=Math.hypot(b.x-a.x,b.z-a.z);if(d<5)continue;
    const p={x:(a.x+b.x)/2,z:(a.z+b.z)/2},distance=Math.hypot(p.x-accessPoint.x,p.z-accessPoint.z);
    if(!chosen||distance<chosen.distance)chosen={a,b,d,p,distance};
  }
  if(!chosen)return;
  const {a,b,d,p}=chosen,angle=Math.atan2(b.x-a.x,b.z-a.z),w=Math.min(d*.9,17);
  const g=new THREE.BoxGeometry(.65,1.05,w);g.rotateY(angle);g.translate(p.x,3.7,p.z);
  surface(group,g,surfaces.base('render',{color:0xa62925}),'Photo-referenced red theatre marquee');
}
