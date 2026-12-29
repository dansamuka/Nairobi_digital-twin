// Mamlaka Hill Chapel inside the city view: the same compound, grounds and planting as its
// own tab, moved to its place in Ruaka. The streets and buildings around it come from the
// Ruaka district and are laid over the chapel's rising ground.
import * as THREE from 'three';
import {polygon} from './view-geometry.js';
import {seededRandom} from './realism.js';
import {centroidXZ} from './geo.js';
import {project} from './cbd-spatial.js';
import {buildCompound,createMhcMaterials} from './mhc-buildings.js';
import {addSiteGrounds,addSitePlanting,addBays} from './mhc-site.js';
import {TERRACE,height,groundHeight,drape,drapeGeometry} from './mhc-terrain.js';
import {mhcOrigin,polygons,lines,rects,rectCorners,toWorld,landmarks} from './mhc-data.js';

export const mhcOffset=project([mhcOrigin.lon,mhcOrigin.lat]);
const local=p=>({x:p.x-mhcOffset.x,z:p.z-mhcOffset.z}),city=p=>({x:p.x+mhcOffset.x,z:p.z+mhcOffset.z});
/** Ground level above the flat city, in metres. */
export const siteHeight=p=>{const q=local(p);return height(q.x,q.z);};
export const siteSolids=Object.entries(rects).filter(([k])=>!['driveway','hallUpper'].includes(k)).map(([,r])=>rectCorners(r,.5).map(city));
const middle=toWorld(rects.portico,45,-40),REACH=272,heart=centroidXZ(polygons.court);
/** Inside the compound, which has its own planting. */
export const siteClear=p=>{const q=local(p);return Math.hypot(q.x-heart.x,q.z-heart.z)<105;};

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

export async function addMhc({groups,surfaces,register,entry,label,pause}){
  for(const k of ['landscape','roads','foliage']){drapeNear(groups[k]);await pause();}
  const part=(name,parent)=>{const g=new THREE.Group();g.name='Mamlaka Hill Chapel · '+name;g.position.set(mhcOffset.x,0,mhcOffset.z);parent.add(g);return g;};
  const ground=part('grounds',groups.landscape),compound=part('compound',groups.buildings),foliage=part('planting',groups.foliage);
  const layer=(mesh,order,y)=>{mesh.position.y=y;mesh.renderOrder=order;mesh.receiveShadow=true;mesh.material.depthWrite=order===-40;ground.add(mesh);return mesh;};
  // The rising ground itself writes depth, so that nothing behind the bank shows through.
  {const earth=new THREE.Mesh(new THREE.CircleGeometry(REACH-4,48).rotateX(-Math.PI/2).translate(middle.x,0,middle.z),surfaces.base('grass',{color:0xc9bb94}));layer(earth,-40,-.055);}
  const lawn=surfaces.base('grass'),lawnTop=surfaces.base('grass'),frontage=surfaces.base('asphalt');frontage.color.setRGB(2.5,2.35,2.1);
  addSiteGrounds(layer,surfaces,lawn);layer(new THREE.Mesh(polygon(polygons.frontage,0),frontage),-20,.14);
  for(const m of ground.children)if(m.position.y===.16){m.renderOrder=0;m.material=lawnTop;}
  addBays(ground);drape(ground);await pause();
  const body=new THREE.Group();body.position.y=TERRACE;compound.add(body);buildCompound(body,createMhcMaterials(),lines.wallNorth);await pause();
  addSitePlanting(foliage,seededRandom(2016));drape(foliage);await pause();
  const front={x:-rects.portico.ez,z:rects.portico.ex};
  for(const lm of landmarks){
    if(lm.way)continue;const ring=(lm.rect?rectCorners(rects[lm.rect]):polygons[lm.poly]).map(city),c=city(lm.rect?rects[lm.rect]:centroidXZ(polygons[lm.poly])),up=siteHeight(c),id='mhc-'+lm.id,main=lm.id==='auditorium',name=main?'Mamlaka Hill Chapel, Ruaka':'Mamlaka Hill Chapel · '+lm.name;
    register(id,ring,up,up+lm.h);
    entry({id,name,short:main?'Mamlaka Hill Chapel':lm.short,listed:main,side:[front.x,front.z],details:{name,rows:[['Area','Ruaka & Two Rivers'],['Part',lm.name],['Primary use',lm.use],['Position',lm.position],['Appearance',lm.photo],['Height',lm.h<2?'Ground level':`About ${Math.round(lm.h)} m · estimated`]],notes:lm.notes+(main?' The Mamlaka Hill Chapel tab shows the interior and a Sunday service.':''),links:[['Open the chapel tab','#mamlaka-ruaka'],...lm.refs]}},c,up+lm.h,id,main?52:26);
    label(main?'Mamlaka Hill Chapel':lm.short,c.x,up+lm.h+4,c.z,id,main?3600:170);
  }
}
