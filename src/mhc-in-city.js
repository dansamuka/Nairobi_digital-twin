// Mamlaka Hill Chapel inside the city view: the same compound, grounds and planting as its
// own tab, moved to its place in Ruaka. The streets and buildings around it come from the
// Ruaka district and are laid over the chapel's rising ground.
import * as THREE from 'three';
import {polygon} from './view-geometry.js';
import {seededRandom} from './realism.js';
import {centroidXZ,polygonAreaXZ} from './geo.js';
import {project} from './cbd-spatial.js';
import {buildCompound,createMhcMaterials} from './mhc-buildings.js';
import {addSiteGrounds,addSiteLand,addSitePlanting,addSiteWoods,addBays,siteStrolls,siteGatherings,siteParking,presetPose,focusPose,inHall} from './mhc-site.js';
import {createService} from './mhc-people.js';
import {createPeople} from './people.js';
import {addCampusLife,insidePolygon} from './campus-life.js';
import {TERRACE,height,walkHeight,groundHeight,drape,drapeGeometry} from './mhc-terrain.js';
import {osmSnapshot,mhcOrigin,polygons,lines,rects,rectCorners,toWorld,landmarks,presets,near,contextHeight,roadSpec,wayPoints,isRing} from './mhc-data.js';

export const mhcOffset=project([mhcOrigin.lon,mhcOrigin.lat]);
const local=p=>({x:p.x-mhcOffset.x,z:p.z-mhcOffset.z}),city=p=>({x:p.x+mhcOffset.x,z:p.z+mhcOffset.z});
/** Ground level above the flat city, in metres. */
export const siteHeight=p=>{const q=local(p);return height(q.x,q.z);};
export const siteSolids=Object.entries(rects).filter(([k])=>!['driveway','hallUpper'].includes(k)).map(([,r])=>rectCorners(r,.5).map(city));
const middle=toWorld(rects.portico,45,-40),REACH=272;
/** Where the chapel tab's own surroundings take over from the district's. */
export const siteClear=p=>near(local(p));
export const siteWalk=p=>{const q=local(p);return walkHeight(q.x,q.z);};
export const insideHall=p=>inHall({...local(p),y:p.y});
/** Viewpoints of the chapel tab, in city coordinates. */
const shift=q=>{for(const v of [q.eye,q.target]){v.x+=mhcOffset.x;v.z+=mhcOffset.z;}return q;};
export const chapelViews=presets.map(p=>({name:p.name,pose:()=>shift(presetPose(p))}));
export const chapelService=few=>createService({few,at:mhcOffset});
/** People strolling and talking in the compound. */
export const chapelPeople=(limit,camera)=>createPeople(siteStrolls().map(r=>({...r,route:r.route.map(p=>({...p,...city(p)}))})),{limit,camera,y:.17,level:(x,z)=>siteWalk({x,z}),gatherings:siteGatherings().map(p=>({...p,...city(p)})),blocked:p=>siteSolids.some(r=>insidePolygon(p,r)),onRoad:()=>false});

/** Give the district the tab's own building heights and road widths near the chapel, and no invented buildings or trees. */
export function adoptSite(d){
  const ways=new Map(osmSnapshot.elements.filter(e=>e.type==='way').map(e=>[e.id,e])),drop=new Set();
  for(const b of d.buildings){if(!near(local(centroidXZ(b.points))))continue;if(b.by==='infill'){drop.add(b);continue;}const e=ways.get(b.id);if(!e||b.base||b.roof)continue;const h=contextHeight(e,polygonAreaXZ(b.points));b.height=h.height;b.description=`About ${Math.round(h.height)} m · ${h.source}`;}
  for(const k of ['buildings','context'])d[k]=d[k].filter(b=>!drop.has(b));
  for(const r of d.roads){const e=ways.get(r.e.id);if(e&&(r.bare||e.id===914893329)&&r.route.some(p=>near(local(p))))r.width=roadSpec(e).width;}
  d.planted=d.planted.filter(p=>!siteClear(p));
}
let parking=null;
/** Parked vehicles round the chapel, drawn into `group`. */
export function parkChapel(group){
  const g=new THREE.Group();g.name='Mamlaka Hill Chapel · parked vehicles';g.position.set(mhcOffset.x,0,mhcOffset.z);
  if(!parking){const ways=osmSnapshot.elements.filter(e=>e.type==='way'),routes=ways.filter(e=>e.tags?.highway&&e.geometry.length>1&&e.tags.tunnel!=='yes').map(e=>({route:wayPoints(e),width:roadSpec(e).width})).filter(r=>r.route.some(near));
    parking={routes,obstacles:[...siteSolids.map(r=>r.map(local)),polygons.pool,polygons.splash,polygons.canopy,...ways.filter(e=>e.tags?.building&&isRing(e)).map(e=>wayPoints(e).slice(0,-1))]};}
  addCampusLife(g,{roads:parking.routes,service:[],paths:siteStrolls(),parking:siteParking(),obstacles:parking.obstacles});drape(g,walkHeight);group.add(g);
}

/** Lay the part of a group that lies near the chapel over its ground. */
function drapeNear(group){
  const m=new THREE.Matrix4(),shift=mhcOffset;
  for(const o of [...group.children]){
    if(o.isInstancedMesh){let any=false;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);const e=m.elements,y=height(e[12]-shift.x,e[14]-shift.z);if(y>.002){e[13]+=y;o.setMatrixAt(i,m);any=true;}}if(any){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();}continue;}
    if(!o.isMesh)continue;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,p=g.attributes.position,near=[],far=[];
    for(let i=0;i<p.count;i+=3){const x=[0,1,2].map(k=>p.getX(i+k)-shift.x),z=[0,1,2].map(k=>p.getZ(i+k)-shift.z),dx=Math.max(Math.min(...x)-middle.x,0,middle.x-Math.max(...x)),dz=Math.max(Math.min(...z)-middle.z,0,middle.z-Math.max(...z));(dx*dx+dz*dz<REACH*REACH?near:far).push(i);}
    if(!near.length)continue;
    const pick=list=>{const r=new THREE.BufferGeometry();for(const [name,a] of Object.entries(g.attributes)){const s=a.itemSize*3,out=new Float32Array(list.length*s);list.forEach((i,k)=>out.set(a.array.subarray(i*a.itemSize,i*a.itemSize+s),k*s));r.setAttribute(name,new THREE.BufferAttribute(out,a.itemSize));}return r;};
    const bent=drapeGeometry(pick(near).translate(-shift.x,0,-shift.z),groundHeight).translate(shift.x,0,shift.z),mesh=new THREE.Mesh(bent,o.material);
    mesh.name=o.name+' beside the chapel';mesh.position.copy(o.position);mesh.renderOrder=o.renderOrder;mesh.receiveShadow=o.receiveShadow;mesh.castShadow=o.castShadow;group.add(mesh);
    o.geometry.dispose();o.geometry=pick(far);o.geometry.computeBoundingSphere();if(!far.length)group.remove(o);
  }
}

export async function addMhc({groups,surfaces,register,entry,label,pause,blocked}){
  for(const k of ['landscape','roads','foliage']){drapeNear(groups[k]);await pause();}
  const part=(name,parent)=>{const g=new THREE.Group();g.name='Mamlaka Hill Chapel · '+name;g.position.set(mhcOffset.x,0,mhcOffset.z);parent.add(g);return g;};
  const ground=part('grounds',groups.landscape),compound=part('compound',groups.buildings),foliage=part('planting',groups.foliage);
  const layer=(mesh,order,y)=>{mesh.position.y=y;mesh.renderOrder=order<-27&&order>-40?-26.8+(order+40)*.02:order;mesh.receiveShadow=true;mesh.material.depthWrite=order===-40;ground.add(mesh);return mesh;};
  // The rising ground itself writes depth, so that nothing behind the bank shows through.
  {const earth=new THREE.Mesh(new THREE.CircleGeometry(REACH-4,48).rotateX(-Math.PI/2).translate(middle.x,0,middle.z),surfaces.base('grass',{color:0xc9bb94}));layer(earth,-40,-.055);}
  const lawn=surfaces.base('grass'),lawnTop=surfaces.base('grass'),frontage=surfaces.base('asphalt');frontage.color.setRGB(2.5,2.35,2.1);
  addSiteGrounds(layer,surfaces,lawn);layer(new THREE.Mesh(polygon(polygons.frontage,0),frontage),-20,.14);
  addSiteLand(layer,surfaces,[]);
  for(const m of ground.children)if(m.position.y===.16){m.renderOrder=0;m.material=lawnTop;}
  addBays(ground);drape(ground);await pause();
  const body=new THREE.Group();body.position.y=TERRACE;compound.add(body);buildCompound(body,createMhcMaterials(),lines.wallNorth);await pause();
  {const random=seededRandom(2016);addSitePlanting(foliage,random);addSiteWoods(foliage,random,p=>!blocked(city(p)));}drape(foliage);await pause();
  for(const lm of landmarks){
    if(lm.way)continue;const ring=(lm.rect?rectCorners(rects[lm.rect]):polygons[lm.poly]).map(city),c=city(lm.rect?rects[lm.rect]:centroidXZ(polygons[lm.poly])),up=siteHeight(c),id='mhc-'+lm.id,main=lm.id==='auditorium',at=lm.rect?rects[lm.rect]:centroidXZ(polygons[lm.poly]),name=main?'Mamlaka Hill Chapel, Ruaka':'Chapel · '+lm.name;
    register(id,ring,up,up+lm.h);
    entry({id,name,short:main?'Mamlaka Hill Chapel':lm.short,listed:true,hall:main||lm.id==='entrance',pose:()=>shift(focusPose(lm,at)),details:{name,rows:[['Area','Ruaka & Two Rivers'],['Part',lm.name],['Primary use',lm.use],['Position',lm.position],['Appearance',lm.photo],['Height',lm.h<2?'Ground level':`About ${Math.round(lm.h)} m · estimated`]],notes:lm.notes,links:[['Open the chapel tab','#mamlaka-ruaka'],...lm.refs]}},c,up+lm.h,id,main?52:26);
    label(main?'Mamlaka Hill Chapel':lm.short,c.x,up+lm.h+(lm.h>2?4:2),c.z,id,main?3600:300);
  }
}
