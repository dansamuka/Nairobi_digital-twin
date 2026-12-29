// Checks for the districts around the centre and the northern corridor: provenance, projection, outlines,
// landmark models, streets, traffic and people.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {districts,readDistrict} from '../src/district-data.js';
import {buildDistrict,districtLife} from '../src/districts.js';
import {districtLandmarks,districtPlaces} from '../src/district-landmarks.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {bounds,inside,project,contextBuildings,campusSolids,landmarks,resolveLandmark} from '../src/cbd-spatial.js';
import {mhcOffset,siteSolids,siteHeight,siteClear,insideHall,chapelViews,chapelService} from '../src/mhc-in-city.js';
import {mhcOrigin,presets} from '../src/mhc-data.js';
import {expressRoads} from '../src/cbd-streets.js';

const surfaces=createCampusMaterials(),all=[],cell=30,ids=new Set();
const signed=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a.x*b.z-b.x*a.z;},0)/2;
const rim=(p,r)=>r.reduce((n,a,i)=>{const b=r[(i+1)%r.length],x=b.x-a.x,z=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));return Math.min(n,Math.hypot(p.x-a.x-x*t,p.z-a.z-z*t));},1e9);
const data=[];
for(const info of districts){
  const raw=(await info.load()).default,d=readDistrict(info.id,raw),m=d.metadata;data.push({info,d});
  assert(m.license==='ODbL-1.0'&&/OpenStreetMap/.test(m.attribution)&&/^\d{4}-\d\d-\d\d$/.test(m.extracted));
  assert(d.buildings.length>1500,info.id+' has too few buildings');for(const b of d.buildings){assert(b.points.length>2&&b.height>b.base&&b.height<201&&Math.abs(signed(b.points))>1,b.id+' outline or height');assert(b.description.length>4);}
  assert(d.buildings.every(b=>b.height<70||b.by!=='estimate'),'An estimated building is taller than 70 m');
  assert.equal(d.landmarks.length,districtLandmarks[info.id].length,info.id+' landmarks without an outline: '+districtLandmarks[info.id].filter(l=>!d.landmarks.some(q=>q.id===l.id)).map(l=>l.id));
  all.push(...d.buildings.filter(b=>!b.roof).map(b=>({b,points:b.points,holes:b.holes,y0:b.base,y1:b.height,name:(b.name||'Building')+' '+b.id})));
}
assert(all.filter(s=>s.b.by==='infill').every(s=>s.b.id<0&&!s.b.name&&/invented/.test(s.b.description)),'Invented buildings are not marked');assert(data.every(q=>q.info.north||q.d.buildings.every(b=>b.by!=='infill')));
// The corridor holds both roads up to the bypass, and the chapel stands where its own tab puts it.
for(const [id,names] of [['gigiri',['Limuru Road','Kiambu Road']],['runda',['Northern Bypass','Runda Drive']],['ruaka',['Limuru Road','Northern Bypass']],['kiambu-road',['Kiambu Road','Northern Bypass']]]){const have=new Set(data.find(q=>q.info.id===id).d.roads.map(r=>r.name));for(const n of names)assert(have.has(n),id+' lacks '+n);}
{const p=project([mhcOrigin.lon,mhcOrigin.lat]);assert(Math.hypot(p.x-mhcOffset.x,p.z-mhcOffset.z)<1e-6);assert(siteHeight({x:p.x+900,z:p.z})===0);
  // Every viewpoint of the chapel tab is on offer here, and the indoor ones really are in the hall.
  assert(chapelViews.length===presets.length);chapelViews.forEach((v,i)=>{const q=v.pose();assert(q.inside===!!presets[i].inside&&insideHall(q.eye)===q.inside,v.name);});
  const s=chapelService(false);assert(s.counts.congregation>800&&Math.hypot(s.group.position.x-p.x,s.group.position.z-p.z)<1e-6);}
for(const p of districtPlaces){assert(!ids.has(p.id)&&!landmarks.some(l=>l.id===p.id),p.id+' is repeated');ids.add(p.id);}
// The Python builder and the viewer agree on where things are. Coordinates are from the map.
{const at=(id,lon,lat)=>{const p=project([lon,lat]),b=data.flatMap(q=>q.d.buildings).find(b=>b.id===id),n=Math.min(...b.points.map(q=>Math.hypot(q.x-p.x,q.z-p.z)));assert(n<.4,`${id} is ${n.toFixed(2)} m off`);};at(1189990505,36.808875,-1.293303);at(1189990505,36.808929,-1.292895);}
// No outline crosses another, within the districts or against the centre and the campus.
const solids=[...all,...siteSolids.map((points,i)=>({points,holes:[],y0:0,y1:9,name:'Chapel '+i,city:true})),...contextBuildings().filter(b=>!b.roof).map(b=>({points:b.points,holes:b.holes,y0:b.base,y1:b.height,name:'CBD '+b.id,city:true})),...landmarks.flatMap(l=>resolveLandmark(l).rings.map(points=>({points,holes:[],y0:0,y1:l.height,name:l.name,city:true}))),...campusSolids().filter(b=>!b.roof).map(b=>({points:b.points,holes:b.holes||[],y0:b.base,y1:b.height,name:'Campus '+b.id,city:true}))];
const grid=new Map(),clashes=new Set();for(const s of solids){const [a,b,c,d]=bounds(s.points);for(let i=Math.floor(a/cell);i<=Math.floor(b/cell);i++)for(let j=Math.floor(c/cell);j<=Math.floor(d/cell);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s);}}
const near=p=>grid.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))||[],deep=(p,s,by)=>inside(p,s.points)&&!s.holes.some(h=>inside(p,h)||rim(p,h)<by)&&rim(p,s.points)>by;let samples=0;
for(const s of solids)s.points.forEach((a,i)=>{const b=s.points[(i+1)%s.points.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)));for(let k=0;k<n;k++){const p={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n};samples++;for(const o of near(p))if(o!==s&&!(o.city&&s.city)&&s.y0<o.y1-.05&&o.y0<s.y1-.05&&deep(p,o,.2))clashes.add([s.name,o.name].sort().join(' | '));}});
assert.equal(clashes.size,0,'Overlapping outlines\n'+[...clashes].slice(0,12).join('\n'));

const published={britam_tower:200,uap_tower:163,prism_tower:133,upper_hill_chambers:104,gtc_office:184,gtc_hotel:143,sanlam_tower:88,rahimtulla_tower:80,le_mac:126};let models=0,vehicles=0,people=0,inWall=0,total=0;
for(const {info,d} of data){
  const layers=Object.fromEntries(['landscape','buildings','roads','express','foliage'].map(k=>[k,new THREE.Group()])),volumes=new Map(),entries=new Map(),labels=[];
  const built=await buildDistrict(d,{layers,surfaces,name:info.name,register:(id,p,a,b)=>{assert(b>a,id);volumes.set(id,(volumes.get(id)||0)+1);},entry:(e,c,h,id=e.id)=>entries.set(id,{c,h}),label:(...l)=>labels.push(l)});
  if(info.id==='ruaka')assert(d.buildings.every(b=>b.by!=='infill'||!siteClear(b.points[0])||!siteClear(b.points[2]))&&d.planted.every(p=>!siteClear(p)),'Invented buildings or trees beside the chapel');
  if(info.id==='ruaka')assert(volumes.has('mhc-auditorium')&&entries.has('mhc-auditorium')&&built.groups.buildings.children.some(o=>/compound/.test(o.name)));
  for(const lm of d.landmarks){
    assert(volumes.has(lm.id)&&entries.has(lm.id)&&lm.text&&lm.use,lm.id);const g=built.groups.buildings.children.find(o=>o.name.startsWith(lm.id));assert(g,lm.id+' has no model');g.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(g),own=bounds(lm.volumes.flatMap(v=>v.points));models++;
    const over=Math.max(own[0]-box.min.x,box.max.x-own[1],own[2]-box.min.z,box.max.z-own[3]);assert(over<3.5,`${lm.name} extends ${over.toFixed(1)} m past its outline`);
    const want=published[lm.id];if(want){const solid=new THREE.Box3();g.traverse(o=>{if(o.isMesh&&!/steel/.test(o.name))solid.expandByObject(o);});assert([box.max.y,solid.max.y].some(y=>y>want-1.5&&y<want+4.5),`${lm.name} stands ${box.max.y.toFixed(1)} m, published ${want}`);} // a mast may or may not count
    assert(Math.hypot(entries.get(lm.id).c.x-info.centre.x,entries.get(lm.id).c.z-info.centre.z)<info.radius+200,lm.name+' lies outside '+info.name);
  }
  let triangles=0;for(const g of Object.values(layers))g.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.array.length;i++)if(!Number.isFinite(p.array[i]))assert.fail(o.name+' has a broken vertex');triangles+=(o.geometry.index?.count||p.count)/3*(o.isInstancedMesh?o.count:1);});assert(triangles<3.2e6,`${info.name}: ${Math.round(triangles/1e3)}k triangles`);
  for(const r of [...d.roads.filter(r=>!r.raised),...d.paths])for(let i=1;i<r.route.length;i++){const a=r.route[i-1],b=r.route[i],L=Math.hypot(b.x-a.x,b.z-a.z)||1,n=Math.ceil(L/2);for(let k=0;k<=n;k++)for(const side of [-1,0,1]){const o=side*(r.width/2-.3),p={x:a.x+(b.x-a.x)*k/n+(b.z-a.z)/L*o,z:a.z+(b.z-a.z)*k/n-(b.x-a.x)/L*o};total++;if(near(p).some(s=>!s.city&&s.y0<4&&deep(p,s,.4)))inWall++;}}
  const [cars,crowd]=districtLife(d,built,.65,{});assert(cars.model.vehicles.length>60&&crowd.model.people.length>100,info.id+' life');vehicles+=cars.model.vehicles.length;people+=crowd.model.people.length;
  for(let i=0;i<240;i++){cars.update(1/20);crowd.update(1/20);}for(const v of cars.model.vehicles){const p=cars.model.pose(v);assert(Number.isFinite(p.x)&&Number.isFinite(p.z));}assert(cars.model.vehicles.some(v=>v.v>2),info.id+' traffic stands still');
  assert.equal(districtLife(d,built,0,{}).length,0);
  if(built.deck){assert.equal(built.deck.level({x:9e4,z:9e4},null),null);for(const r of expressRoads(d.raised))for(const p of r.route)assert(built.deck.level(p,null)<9.6);}
}
// The Eye of Kenya: published size, clear of buildings, one turn in seven minutes with upright cabins.
{const {createWheel,wheel,wheelBase,parkGround}=await import('../src/eye-of-kenya.js'),w=createWheel();w.group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(w.group);
  assert(Math.abs(box.max.y-wheel.height)<1.6&&box.min.y>2,`Wheel spans ${box.min.y.toFixed(1)} to ${box.max.y.toFixed(1)} m`);
  assert(wheelBase.every(p=>!near(p).some(s=>inside(p,s.points)))&&parkGround.length===2,'Wheel stands in a building');
  const cabins=w.group.children.filter(o=>o.isInstancedMesh);assert(cabins.every(o=>o.count===40));const a=w.angle,m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();for(let i=0;i<4200;i++)w.update(.1);
  assert(Math.abs(w.angle-a)<1e-6||Math.abs(Math.abs(w.angle-a)-Math.PI*2)<1e-6,'One turn in seven minutes');w.update(37);cabins[0].getMatrixAt(9,m);q.setFromRotationMatrix(m);e.setFromQuaternion(q);assert(Math.abs(e.x)+Math.abs(e.z)<1e-6,'Cabins hang level');w.dispose();}
assert(inWall/total<.002,`${inWall} of ${total} carriageway samples lie inside a building`);
console.log(`OK: ${all.length} district buildings without overlaps (${samples} samples, centre and campus included), ${models} landmark models on their outlines, published heights met, streets clear (${inWall}/${total}), ${vehicles} vehicles and ${people} people`);
