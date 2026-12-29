// Interactive view of Nairobi's central business district, built on the same map
// pipeline, renderer and controls as the UoN Main Campus view.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EarthControls} from './earth-controls.js';
import {createEarthHud,createPanels,layoutLabels} from './earth-hud.js';
import {createCampusMaterials} from './campus-visuals.js';
import {createSkyKit,enhance,enhanceTree,facadeMaterial,tagBuilding,wallColor,buildingSeed,buildTrees} from './realism.js';
import {createProgressiveRenderer} from './campus-render.js';
import {createTrafficLayer} from './campus-traffic.js';
import {guardContext} from './context-guard.js';
import {addCampusLife,parkingPlacements} from './campus-life.js';
import {inTheWay} from './parking.js';
import {createInteriorView} from './campus-interior-view.js';
import {cbdInteriors,cbdInteriorSources} from './cbd-interior-data.js';
import {buildKiccFloor} from './cbd-interior-kicc.js';
import {solarPosition} from './solar.js';
import {districts,readDistrict} from './district-data.js';
import {buildDistrict,districtLife} from './districts.js';
import {addUpperHill} from './upper-hill.js';
import {addLandmark,profiles} from './cbd-landmarks.js';
import {addCampus,campusLife,footbridgeOutline,footbridgeRoute,treeClear} from './campus-in-cbd.js';
import {describeCampusBuilding} from './campus-buildings.js';
import {campusInteriors,interiorSources} from './campus-interior-data.js';
import {buildInteriorFloor} from './campus-interior-mesh.js';
import {createObstacles,streetPlan,addGround,addStreets,addElevated,addRailway,addLamps,addFrontages,serviceDrives,parkTrees,trafficRoads,expressRoads,place} from './cbd-streets.js';
import {cbdSnapshot,cbdPlan,contextBuildings,campusSolids,landmarks,resolveLandmark,neighbourRings,heightLabel,streets,nodes,bounds,centroid,inside,sourceUrl,project,unproject} from './cbd-spatial.js';
import {districtPlaces} from './district-landmarks.js';
import manifest from '../data/source_manifest.json' with {type:'json'};
import cameras from '../data/camera_presets.json' with {type:'json'};
import './campus-interiors.css';

const HIGH={dpr:1.5,limit:72,shadow:2048},qualities={low:{dpr:1,limit:18,shadow:1024},medium:{dpr:1.25,limit:36,shadow:2048},high:HIGH,ultra:{dpr:2,limit:96,shadow:4096}};
const districtOf=new Map(districtPlaces.map(p=>[p.id,p.district]));
const clamp=THREE.MathUtils.clamp,smooth=THREE.MathUtils.smoothstep,mixNumber=THREE.MathUtils.lerp;
const uses={commercial:'Commercial building',office:'Office building',hotel:'Hotel',church:'Church',cathedral:'Cathedral',mosque:'Mosque',government:'Government building',government_office:'Government building',public:'Public building',retail:'Shops',apartments:'Apartments',residential:'Residential building',industrial:'Industrial building',warehouse:'Warehouse',school:'School',university:'University building',hospital:'Hospital',parking:'Parking structure',roof:'Open-sided roof',train_station:'Railway station',kiosk:'Kiosk'};
const mapColour=raw=>raw&&(/^#[\da-f]{6}$/i.test(raw)||Object.hasOwn(THREE.Color.NAMES,raw.toLowerCase()))?new THREE.Color(raw):null;

export function createCbd(host){
  host.innerHTML=`<div class="app-shell campus-shell cbd-shell">
    <div class="viewport campus-viewport" aria-label="Interactive 3D model of central Nairobi"></div>
    <header class="topbar"><h1>Nairobi CBD</h1><div class="top-actions"><button type="button" class="primary-button cbd-tour" aria-pressed="false">Tour</button><button type="button" class="primary-button clean-toggle" aria-pressed="false">Hide panels</button></div></header>
    <aside class="phase-panel glass-panel campus-landmarks"><div class="panel-title">Places</div><div class="camera-list campus-list"></div><div class="separator"></div><div class="panel-title">Districts</div><div class="camera-list cbd-districts"></div><div class="separator"></div><div class="panel-title">Viewpoints</div><div class="camera-list campus-presets"></div></aside>
    <aside class="control-panel glass-panel campus-controls"><div class="panel-title">Layers</div>
      <label class="toggle-row"><input type="checkbox" data-layer="labels" checked> Labels</label>
      <label class="toggle-row"><input type="checkbox" data-layer="roads" checked> Roads &amp; paths</label>
      <label class="toggle-row"><input type="checkbox" data-layer="express" checked> Expressway &amp; footbridges</label>
      <label class="toggle-row"><input type="checkbox" data-layer="underground"> Below-grade paths <span class="muted-note">map overlay</span></label>
      <label class="toggle-row"><input type="checkbox" data-layer="foliage" checked> Trees &amp; planting</label>
      <label class="toggle-row"><input type="checkbox" data-layer="life" checked> Vehicles &amp; people <span class="muted-note">illustrative</span></label>
      <label class="toggle-row"><input type="checkbox" class="campus-traffic" checked> Movement <span class="muted-note">cars drive, people walk</span></label>
      <label class="toggle-row"><input type="checkbox" data-layer="skyline" checked> Outer districts</label>
      <div class="separator"></div><div class="panel-title">Lighting</div>
      <label class="control-row"><span>Time of day <strong class="campus-time">09:30</strong></span><input aria-label="Time of day" type="range" min="0" max="24" step="0.25" value="9.5" class="campus-light"></label>
      <label class="control-row"><span>Weather</span><select class="cbd-weather" aria-label="Weather"><option value="clear">Clear</option><option value="haze">Haze</option><option value="rain">Rain</option></select></label>
      <label class="control-row"><span>Traffic and people <strong class="cbd-density">65%</strong></span><input aria-label="Traffic and people" type="range" min="0" max="100" step="5" value="65" class="cbd-activity"></label>
      <label class="control-row"><span>Picture quality</span><select class="cbd-quality" aria-label="Picture quality"><option value="low">Low</option><option value="medium">Medium</option><option value="high" selected>High</option><option value="ultra">Ultra</option></select></label>
      <div class="separator"></div><details><summary>About this model</summary><span class="pill campus-source" role="status">OSM map snapshot · loading</span><div class="campus-note campus-confidence">Loading reviewed OpenStreetMap geometry.</div><p class="campus-note">Outlines keep their OpenStreetMap IDs and stay offline. Heights show how each was obtained. <a href="https://www.openstreetmap.org/#map=16/-1.2872/36.8215" target="_blank" rel="noopener noreferrer">Compare on OpenStreetMap</a>.</p></details>
    </aside>
    <section class="inspector glass-panel hidden campus-inspector" aria-live="polite"><button class="inspector-close" aria-label="Close building details">×</button><div class="eyebrow">BUILDING INSPECTOR</div><h2></h2><button type="button" class="primary-button interior-enter" hidden>Explore interior</button><div class="inspector-grid"></div><p></p><div class="campus-links"></div></section>
    <aside class="campus-interior glass-panel" aria-label="Interior explorer" hidden>
      <button class="interior-back camera-button" type="button">Back to the city</button>
      <div class="control-row"><span><label for="cbd-interior-building">Building</label></span><select id="cbd-interior-building" name="interior-building"></select></div>
      <div class="control-row"><span><label for="cbd-interior-floor">Space</label></span><select id="cbd-interior-floor" name="interior-floor"></select></div>
      <div class="control-row"><span><label for="cbd-interior-view">View</label></span><select id="cbd-interior-view" name="interior-view"></select></div>
      <details class="interior-sources"><summary>Model accuracy and sources</summary><p class="campus-note interior-detail" aria-live="polite"></p><p class="campus-note">Room dimensions, partitions and furniture placement are approximate.</p><div class="campus-links"></div></details>
    </aside>
    <footer class="footer-note">© OpenStreetMap contributors (ODbL 1.0) · Visual model, not a survey</footer>
  </div>`;
  const $=q=>host.querySelector(q),viewport=$('.campus-viewport'),shell=host.firstElementChild;
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,HIGH.dpr));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.append(renderer.domElement);
  let active=false,pending=false,selected=null,hovered=null,labelVisible=true,touring=0;
  const scene=new THREE.Scene(),surfaces=createCampusMaterials(),skyKit=createSkyKit(renderer,scene,{scale:16000});scene.fog=new THREE.FogExp2(0xc9d4d6,.00022);
  const camera=new THREE.PerspectiveCamera(48,1,2,24000);
  const controls=new EarthControls(camera,viewport,{bounds:{x:-900,z:-4200,radius:7200},isActive:()=>active,ground:(x,z)=>chapel?chapel.siteHeight({x,z}):0,surface:ray=>inChapel()?null:solid(ray.ray)?.point});controls.maxDistance=11000;controls.minDistance=6;controls.maxPolarAngle=Math.PI*.6;
  // Mamlaka Hill Chapel arrives with the Ruaka district: its hall can be entered and holds a service.
  let chapel=null,service=null,wheel=null;const inChapel=()=>!!chapel&&chapel.insideHall(camera.position);
  function enterHall(on){const mode=on?'orbit':'earth';if(controls.mode!==mode)controls.setMode(mode);controls.maxDistance=on?26:11000;controls.minDistance=on?4:6;}
  const ambient=new THREE.HemisphereLight(0xd8eaff,0xa59b79,1),sun=new THREE.DirectionalLight(0xfff4df,3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.16;sun.shadow.radius=1.5;scene.add(ambient,sun,sun.target);
  // Worn paving and bare earth rather than campus lawns between the buildings.
  const base=new THREE.Mesh(new THREE.PlaneGeometry(48000,48000),enhance(new THREE.MeshStandardMaterial({map:surfaces.maps.surround,color:0xd9d2c6,roughness:.96}),'ground',{amount:1.25}));{const uv=base.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*48000,uv.getY(i)*48000);}base.rotation.x=-Math.PI/2;base.position.set(0,-.06,-4000);base.receiveShadow=true;base.renderOrder=-30;scene.add(base);
  const layers=Object.fromEntries(['landscape','buildings','roads','express','foliage','life','underground','skyline'].map(k=>[k,new THREE.Group()]));layers.underground.visible=false;scene.add(...Object.values(layers));
  const traffic=createTrafficLayer({isActive:()=>active&&!interior.active});
  const view=createProgressiveRenderer({renderer,scene,camera,sun,controls,onPresent:placeLabels,maxShadow:1000,overlay:traffic.scene});traffic.attach(view);
  const interior=createInteriorView(host,camera,controls,renderer,{interiors:{...cbdInteriors,...campusInteriors},sources:{...cbdInteriorSources,...interiorSources},buildFloor:(id,...rest)=>id==='kicc'?buildKiccFloor(id,...rest):buildInteriorFloor(id,...rest),
    onEnter(){stopTour();controls.setMode('orbit');view.setEnabled(false);},onExit(){controls.setMode('earth');view.setEnabled(active);view.invalidate();requestDraw();traffic.run();},redraw:requestDraw});
  const labelPane=document.createElement('div');labelPane.className='campus-labels';viewport.append(labelPane);
  const labels=[],standLabels=[],entries=new Map(),volumes=[],listButtons=new Map();

  function addLabel(name,x,y,z,click,{near=Infinity,road=false,...extra}={}){const el=document.createElement(click?'button':'span');el.className='campus-label'+(click?'':' road-label');el.textContent=name;el.hidden=true;if(click)el.onclick=click;labelPane.append(el);const l={el,x,y,z,near,road,...extra};labels.push(l);return l;}
  function draw(){pending=false;if(!active)return;skyKit.sky.position.set(camera.position.x,0,camera.position.z);if(chapel&&!interior.active){const p=camera.position,low=chapel.siteWalk(p)+.7;if(chapel.siteClear(p)&&p.y<low){p.y=low;camera.lookAt(controls.target);}service.watch(camera);if(!Number($('.cbd-activity').value))service.group.visible=false;}if(rain.group.visible)rain.group.position.set(camera.position.x,Math.max(0,camera.position.y-34),camera.position.z);if(interior.active)interior.draw();else view.draw();}
  function requestDraw(){if(active&&!pending){pending=true;requestAnimationFrame(draw);}}
  function placeLabels(){
    for(const l of labels)l.show=(!l.road||layers.roads.visible)&&(!l.district||layers.skyline.visible)&&!l.gone&&(l.near===Infinity||Math.hypot(l.x-camera.position.x,l.y-camera.position.y,l.z-camera.position.z)<l.near);
    layoutLabels(labels,{camera,viewport,shell,visible:labelVisible&&!interior.active&&!inChapel()&&!host.classList.contains('clean-view')});
  }
  function resize(){if(!active)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(24))*Math.max(1,1.45/camera.aspect)));camera.updateProjectionMatrix();renderer.setSize(w,h,false);view.setSize(w,h);requestDraw();}
  window.addEventListener('resize',resize);
  controls.addEventListener('change',()=>{const by=chapel&&Math.hypot(camera.position.x-chapel.mhcOffset.x,camera.position.z-chapel.mhcOffset.z)<260,near=camera.position.y<40?by?.3:.7:2;view.setMinShadow(by?62:150);if(!interior.active&&camera.near!==near){camera.near=near;camera.updateProjectionMatrix();}if(interior.active&&camera.position.y<.45){camera.position.y=.45;camera.lookAt(controls.target);}requestDraw();});

  // ------------------------------------------------------- picking
  // Every volume is an upright prism, so a ray is tested against outlines directly.
  function hitVolume(v,o,d,best){
    const [x0,x1,z0,z1]=v.box;let lo=0,hi=best;
    for(const [p,q,a,b] of [[o.x,d.x,x0,x1],[o.y,d.y,v.y0,v.y1],[o.z,d.z,z0,z1]]){if(Math.abs(q)<1e-9){if(p<a||p>b)return null;continue;}let s=(a-p)/q,t=(b-p)/q;if(s>t)[s,t]=[t,s];lo=Math.max(lo,s);hi=Math.min(hi,t);if(lo>hi)return null;}
    let near=null;const roof=(v.y1-o.y)/d.y;if(d.y<0&&roof>0&&roof<best&&inside({x:o.x+d.x*roof,z:o.z+d.z*roof},v.points))near=roof;
    v.points.forEach((a,i)=>{const b=v.points[(i+1)%v.points.length],ex=b.x-a.x,ez=b.z-a.z,k=d.x*ez-d.z*ex;if(Math.abs(k)<1e-9)return;const t=((a.x-o.x)*ez-(a.z-o.z)*ex)/k,s=((a.x-o.x)*d.z-(a.z-o.z)*d.x)/k,y=o.y+d.y*t;if(t>0&&s>=0&&s<=1&&y>=v.y0&&y<=v.y1&&(near===null||t<near))near=t;});
    return near!==null&&near<best?near:null;
  }
  function solid({origin:o,direction:d}){
    let best=6000,hit=null;for(const v of volumes){if((v.skyline||v.district)&&!layers.skyline.visible)continue;const t=hitVolume(v,o,d,best);if(t!==null){best=t;hit=v;}}
    if(!hit)return null;const ground=d.y<0?-o.y/d.y:Infinity;return ground<best?null:{volume:hit,point:new THREE.Vector3().copy(o).addScaledVector(d,best)};
  }
  const outlineMaterial=new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.9}),outlines={selected:null,hovered:null};
  function outlineOf(id){
    const out=[];for(const v of volumes)if(v.id===id){const n=v.points.length,step=n>14?Math.ceil(n/6):1;v.points.forEach((a,i)=>{const b=v.points[(i+1)%n];out.push(a.x,v.y0+.25,a.z,b.x,v.y0+.25,b.z,a.x,v.y1+.25,a.z,b.x,v.y1+.25,b.z);if(i%step===0)out.push(a.x,v.y0+.25,a.z,a.x,v.y1+.25,a.z);});}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));const l=new THREE.LineSegments(g,outlineMaterial);l.renderOrder=20;return l;
  }
  function paint(){
    for(const [slot,id] of [['selected',selected],['hovered',hovered===selected?null:hovered]]){const old=outlines[slot];if(old?.userData.id===id)continue;if(old){traffic.scene.remove(old);old.geometry.dispose();outlines[slot]=null;}if(id){const l=outlineOf(id);l.userData.id=id;traffic.scene.add(l);outlines[slot]=l;}}
    for(const [id,b] of listButtons)b.classList.toggle('active',id===selected);requestDraw();
  }
  const inspector=$('.campus-inspector'),enter=$('.interior-enter');
  function rows(list){const grid=inspector.querySelector('.inspector-grid');grid.replaceChildren(...list.flatMap(([k,v])=>{const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;return [a,b];}));}
  function links(list){inspector.querySelector('.campus-links').replaceChildren(...list.map(([text,url])=>{const a=document.createElement('a');a.textContent=text;a.href=url;if(!url.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer';}return a;}));}
  const commons=file=>'https://commons.wikimedia.org/wiki/'+encodeURIComponent(file.replace(/ /g,'_')).replace(/%3A/g,':');
  function describe(v){ // an unlisted mapped building
    const t=v.b.e.tags,b=v.b;const extract=v.district?v.district.metadata.extracted:cbdSnapshot.metadata.extracted;if(b.by==='infill')return {name:'Illustrative building',rows:[['Location','Not mapped · placed to show that this street is built up'],['Height',b.description]],notes:'OpenStreetMap has streets but few buildings here. Satellite imagery shows the area is built up, so invented buildings fill it.',links:[]};return {name:b.name||'Unnamed building',rows:[['Use',uses[t.amenity]||uses[t.building]||'Mapped building'],['Location','Mapped outline'],['Map source',(b.id>0?'way '+b.id:'extract without an ID')+' · snapshot '+extract],['Height',b.description||heightLabel(b.by,b.height,b.e)],...(b.base?[['Base','Starts '+Math.round(b.base)+' m up']]:[]),...(b.note?[['Audit',b.note]]:[]),...(b.built||t.start_date?[['Built',(b.built||t.start_date)+' · OSM reported']]:[])],
      notes:'Drawn from its mapped outline. Windows, colours, shopfronts and roof details are illustrative unless tagged in the source.',links:[['Source geometry',sourceUrl(b.e)]]};
  }
  function inspect(id){
    selected=id;paint();inspector.classList.toggle('hidden',!id);if(!id)return;
    const e=entries.get(id),v=volumes.find(v=>v.id===id),d=e?.details||describe(v);
    inspector.querySelector('h2').textContent=d.name;rows(d.rows);inspector.querySelector('p').textContent=d.notes;links(d.links);
    const inside={'osm-1408833838':'towers','osm-125224209':'civil','osm-248966938':'civil'}[id]||id;
    enter.hidden=!cbdInteriors[inside]&&!campusInteriors[inside]&&!e?.hall;enter.onclick=enter.hidden?null:e?.hall?()=>chapelView(chapel.chapelViews.find(v=>v.name==='Sunday worship')):()=>interior.open(inside,enter,id==='osm-248966938'?'LAB':undefined);
  }
  inspector.querySelector('button').onclick=()=>inspect(null);

  // ------------------------------------------------------ building the city
  function register(id,points,y0,y1,b,extra={}){volumes.push({id,points,y0,y1,box:bounds(points),b,...extra});}
  const context=contextBuildings(),campus=campusSolids(),records=new Map(manifest.landmarks.map(l=>[l.id,l]));
  function buildBuildings(){
    for(const lm of landmarks){
      const r=resolveLandmark(lm);addLandmark(layers.buildings,lm,r,neighbourRings(lm,context),surfaces);
      const tops={kicc:[105,27,15],city_hall:[14,50.3],holy_family:[23.6,61,8]}[lm.id]||[lm.height];
      if(lm.id==='im_bank_tower'){register(lm.id,r.rings[0],0,20);register(lm.id,r.parts[1410721844],20,82);}
      else if(lm.id==='teleposta'){register(lm.id,r.parts[1189974689],0,19);register(lm.id,r.parts[1189974690],0,25.5);register(lm.id,r.parts[1189974687],4,120);}
      else if(lm.id==='hilton'){register(lm.id,r.rings[0],0,16);register(lm.id,r.parts[239055333],16,80);}
      else if(lm.id==='kicc'){register(lm.id,r.rings[0],0,7);register(lm.id,r.parts[123414928],7,105);register(lm.id,r.rings[1],0,27);register(lm.id,r.rings[2],0,15);}
      else r.rings.forEach((ring,i)=>register(lm.id,ring,0,tops[i]||lm.height));
      const p=profiles[lm.id],m=records.get(lm.id),top={kicc:112,parliament:54,city_hall:56,holy_family:66,teleposta:168}[lm.id]||lm.height+6;
      const at=lm.id==='kicc'?centroid(r.parts[123414928]):r.center;
      entries.set(lm.id,{id:lm.id,name:lm.name,short:lm.short,center:at,height:lm.height,details:{name:lm.name,rows:[['Primary use',lm.use],['Era / context',lm.era],['Location',lm.ways.length>1?lm.ways.length+' mapped outlines':'Mapped outline'],['Map source','way '+lm.ways.join(', ')+' · snapshot '+cbdSnapshot.metadata.extracted],['Height',lm.heightNote||heightLabel(lm.basis,lm.height,r.source)],...(lm.faces?[['Main front',lm.faces]]:[]),['Architecture',p.summary],['Model confidence',p.confidence]],
        notes:m?.notes||'',links:[...(lm.photo?[['Reference photograph',commons(lm.photo)]]:[]),['Source geometry',sourceUrl(r.source)],...(m?.sources||[]).filter(s=>/^https:/.test(s)&&!s.endsWith('openstreetmap.org/')).slice(0,2).map((s,i)=>[i?'Second reference':'Landmark reference',s])]}});
      addLabel(lm.short,at.x,top,at.z,()=>inspect(lm.id));
    }
    // One merged façade mesh carries every other building.
    const shells=[],roofs=[],named=new Map();
    for(const b of context){
      const id='osm-'+(b.parent||b.id),h=b.roof?.3:Math.max(.5,b.height-b.base),shape=new THREE.Shape(b.points.map(p=>new THREE.Vector2(p.x,-p.z)));for(const q of b.holes)shape.holes.push(new THREE.Path(q.map(p=>new THREE.Vector2(p.x,-p.z))));
      const g=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2);
      if(b.roof){g.translate(0,b.height,0);roofs.push(g);register(id,b.points,b.height-.3,b.height+.3,b);if(b.points.length<9)b.posts=b.points;continue;}
      const t=b.e.tags,seed=buildingSeed(b.id),glassy=t['building:material']==='glass'||b.height>58&&seed>.55;
      tagBuilding(g,b.id,b.height,mapColour(t['building:colour'])||wallColor(seed),glassy?.93:Math.min(seed,b.height>24?.99:.85));g.translate(0,b.base+(b.base?0:.1),0);shells.push(g);register(id,b.points,b.base,b.height,b);
      if(b.name&&!named.has(b.name))named.set(b.name,b);
    }
    const city=new THREE.Mesh(mergeGeometries(shells),facadeMaterial());city.castShadow=city.receiveShadow=true;city.name='Mapped buildings';layers.buildings.add(city);shells.forEach(g=>g.dispose());
    const canopy=new THREE.Mesh(mergeGeometries(roofs),surfaces.base('roofMetal',{color:0xa9604c,side:THREE.DoubleSide}));canopy.castShadow=canopy.receiveShadow=true;canopy.name='Mapped open roofs';layers.buildings.add(canopy);roofs.forEach(g=>g.dispose());
    place(layers.buildings,new THREE.CylinderGeometry(.12,.12,1,8),enhance(new THREE.MeshStandardMaterial({color:0x8d8f8c})),context.filter(b=>b.posts).flatMap(b=>b.posts.map(p=>({x:p.x,y:b.height/2,z:p.z,s:[1,b.height,1]}))),'Illustrative canopy posts');
    for(const b of [...named.values()].sort((a,c)=>c.height-a.height)){const id='osm-'+(b.parent||b.id);if(entries.has(id))continue;const c=centroid(b.points);entries.set(id,{id,name:b.name,short:b.name,center:c,height:b.height,context:true});addLabel(b.name,c.x,b.height+3,c.z,()=>inspect(id),{near:b.height>45?900:420});}
    addStandIns();
  }
  function addStandIns(){
    for(const s of addUpperHill(layers.skyline,manifest.landmarks)){
      const l=s.lm,b=s.box;register(l.id,[{x:l.local_x_m-18,z:l.local_z_m-18},{x:l.local_x_m+18,z:l.local_z_m-18},{x:l.local_x_m+18,z:l.local_z_m+18},{x:l.local_x_m-18,z:l.local_z_m+18}],0,b.max.y,null,{skyline:true});
      entries.set(l.id,{id:l.id,name:l.canonical_name,short:l.canonical_name,center:{x:l.local_x_m,z:l.local_z_m},height:b.max.y,skyline:true,details:{name:l.canonical_name,rows:[['Area','Upper Hill, outside the mapped extract'],['Location','Recorded point only · '+l.location_confidence+' confidence'],['Geometry','Simple illustrative shape without a mapped outline']],notes:l.notes||'',links:(l.sources||[]).filter(u=>/^https:/.test(u)).map(u=>['Reference',u])}});
      if(['britam_tower','uap_tower'].includes(l.id))standLabels.push(addLabel(l.canonical_name,l.local_x_m,b.max.y+8,l.local_z_m,()=>inspect(l.id)));
    }
  }
  // The campus arrives as its own detailed models; outlines serve picking and collision.
  let campusEntries=null;
  // ------------------------------------------------ the districts around it
  // Each district loads by itself: one after another on a computer, and only when asked
  // for or approached on a phone. Until Upper Hill arrives, simple shapes mark its towers.
  const loaded=new Map(),loading=new Map(),homeOf=new Map(districtOf);let queue=Promise.resolve();
  // A phone keeps this many districts at once; the farthest makes way for the next one.
  const ROOM=globalThis.__twinRoom||(traffic.coarse?4:Infinity);
  const districtLayers={};for(const k of ['landscape','buildings','roads','express','foliage']){const g=districtLayers[k]=new THREE.Group();g.name='Districts · '+k;layers[k].add(g);}
  const outer=new Map();
  const seenDistricts=()=>layers.skyline.visible;
  function clearStandIns(){
    dropLabels(l=>standLabels.includes(l));standLabels.length=0;for(let i=volumes.length;i--;)if(volumes[i].skyline)volumes.splice(i,1);
    for(const [id,e] of entries)if(e.skyline)entries.delete(id);
    release(layers.skyline);layers.skyline.clear();if(selected&&!entries.has(selected))inspect(null);
  }
  function dropLabels(test){for(let i=labels.length;i--;)if(test(labels[i])){labels[i].el.remove();labels.splice(i,1);}}
  /** Free the graphics memory of everything in a group. Shared parts are uploaded again when next drawn; `own` also frees textures made for this group alone. */
  function release(group,own=false){
    const shared=new Set(Object.values(surfaces.maps));
    group.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();for(const m of [o.material].flat())if(m){if(own)for(const t of Object.values(m))if(t?.isTexture&&!shared.has(t))t.dispose();m.dispose();}});
  }
  /** Take a district out of the scene, the lists and memory. Its place buttons stay and load it again. */
  function removeDistrict(id){
    const {d,built}=outer.get(id);outer.delete(id);loaded.delete(id);loading.delete(id);traffic.setFleet(id,[]);
    const gone=new Set();for(let i=volumes.length;i--;)if(volumes[i].district===d){gone.add(volumes[i].id);volumes.splice(i,1);}
    for(const [key,e] of entries)if(e.home===id){gone.add(key);entries.delete(key);}
    dropLabels(l=>l.home===id);if(gone.has(hovered))hovered=null;if(gone.has(selected))inspect(null);else paint();
    if(built.site){traffic.setFleet('chapel',[]);traffic.setFleet('wheel',[]);wheel=null;release(service.group,true);chapel=service=null;for(const g of layers.life.children.filter(g=>/^Mamlaka Hill Chapel/.test(g.name))){release(g,true);g.removeFromParent();}for(const b of host.querySelectorAll('[data-chapel]'))b.remove();}
    for(const g of Object.values(built.groups)){release(g,!!built.site);g.removeFromParent();}
    if(id==='upper-hill'){addStandIns();enhanceTree(layers.skyline);}
    liveExpress();view.invalidate();requestDraw();
  }
  /** Before a district is built, let go of those farthest from it, or from the viewer when it was merely approached. */
  function makeRoom(info,nearby){
    while(outer.size>=ROOM){
      const away=o=>nearby?reach(o.info):Math.hypot(o.info.centre.x-info.centre.x,o.info.centre.z-info.centre.z),far=[...outer.values()].filter(o=>!(o.built.site&&inChapel())).sort((a,b)=>away(b)-away(a))[0];
      if(!far)return;removeDistrict(far.info.id);
    }
  }
  async function addDistrict(info,nearby){
    makeRoom(info,nearby);
    const d=readDistrict(info.id,(await info.load()).default),date=d.metadata.extracted;if(info.id==='upper-hill')clearStandIns();
    const built=await buildDistrict(d,{layers:districtLayers,surfaces,name:info.name,
      register:(id,points,y0,y1,b)=>register(id,points,y0,y1,b,{district:d}),
      label:(name,x,y,z,id,near)=>addLabel(name,x,y,z,()=>inspect(id),{near,district:true,home:info.id}),
      entry(item,center,height,id=item.id,span=0){
        if(entries.has(id))return;if(item.details){entries.set(id,{...item,center,height,span,area:info.name,home:info.id});if(item.listed)addPlace(id,info.id);return;}const lm=!!item.ways;
        entries.set(id,{id,name:item.name,short:item.short||item.name,center,height,span,context:!lm,area:info.name,home:info.id,...(lm?{details:{name:item.name,rows:[['Area',info.name],['Primary use',item.use],['Location',item.volumes.length>1?item.volumes.length+' mapped outlines and parts':'Mapped outline'],['Map source','way '+item.ways.join(', ')+' · snapshot '+date],['Height',item.note||item.volumes.reduce((a,b)=>b.height>a.height?b:a).description],...(item.identity?[['Identity',item.identity]]:[]),['Architecture',item.text],['Model confidence',item.seen?'Outline mapped; façade read from the reference photograph, unseen sides assumed':'Outline mapped; façade illustrative']],notes:'',links:[...(item.photo?[['Reference photograph',commons(item.photo)]]:[]),['Source geometry','https://www.openstreetmap.org/way/'+item.ways[0]]]}}:{})});
        if(lm)addPlace(id,info.id);
      }});
    if(built.park){wheel=built.park.createWheel();traffic.setFleet('wheel',[wheel],seenDistricts);}
    if(built.site){chapel=built.site;service=chapel.chapelService(traffic.coarse);traffic.setFleet('chapel',[service],()=>seenDistricts()&&service.group.visible);chapel.parkChapel(layers.life);const list=$('.cbd-districts [data-places="'+info.id+'"]'),title=document.createElement('div');title.className='panel-title';title.textContent='Chapel viewpoints';title.dataset.chapel='';list.append(title,...chapel.chapelViews.map(v=>{const b=document.createElement('button');b.className='camera-button';b.dataset.chapel='';b.textContent=v.name;b.onclick=()=>chapelView(v);return b;}));}
    outer.set(info.id,{info,d,built});for(const [name,{mid,big}] of built.names)addLabel(name,mid.x,3,mid.z,null,{near:big?(info.north?1500:900):300,road:true,district:true,home:info.id});
    for(const [name,kind,x,z] of d.places)addLabel(name,x,14,z,null,{near:['town','suburb'].includes(kind)?3600:1300,road:true,district:true,home:info.id});
    {const parks=new Map();for(const g of d.greens){if(!g.name)continue;const [a,b,c,e]=bounds(g.points),size=(b-a)*(e-c);if(size>9e4&&size>(parks.get(g.name)?.size||0))parks.set(g.name,{size,c:centroid(g.points)});}for(const [name,{c}] of parks)addLabel(name,c.x,16,c.z,null,{near:3600,road:true,district:true,home:info.id});}
    enhanceTree(scene);loaded.set(info.id,true);detail(true);liveDistrict(info.id);liveExpress();lighting();
  }
  function loadDistrict(id,nearby=false){
    if(!loading.has(id)){const info=districts.find(d=>d.id===id),b=$('.cbd-districts [data-district="'+id+'"]');b?.setAttribute('aria-busy','true');
      const job=queue.then(()=>addDistrict(info,nearby)).then(()=>{b?.removeAttribute('aria-busy');});queue=job.catch(e=>{console.error(e);loading.delete(id);b?.removeAttribute('aria-busy');});loading.set(id,job);}
    return loading.get(id);
  }
  function reach(info){const p=controls.target,q=camera.position;return Math.min(Math.hypot(p.x-info.centre.x,p.z-info.centre.z),Math.hypot(q.x-info.centre.x,q.y,q.z-info.centre.z))-info.radius;}
  /** Leave out small street details and planting of districts that are far away. */
  function detail(force=false){
    let changed=force;for(const {info,built} of outer.values()){const far=reach(info),{groups}=built;for(const [list,limit] of [[groups.roads.children.filter(m=>!/carriageways/.test(m.name)),1100],[[groups.foliage],2600]])for(const m of list){const on=far<limit;if(m.visible!==on){m.visible=on;changed=true;}}}
    if(changed)view.invalidate();
  }
  function approach(){
    if(!plan||interior.active||!active)return;detail();
    for(const info of districts.filter(i=>!loading.has(i.id)&&reach(i)<(i.north?600:250)).sort((a,b)=>reach(a)-reach(b))){
      // With no room left, change places only for a district that is clearly nearer, one at a time.
      if(loading.size>=ROOM&&(loading.size>loaded.size||![...outer.values()].some(o=>reach(o.info)>reach(info)+400)))return;
      loadDistrict(info.id,true).then(()=>{if(ROOM<districts.length)approach();}).catch(()=>{});
    }
  }
  function liveDistrict(id){
    const {info,d,built}=outer.get(id),share=Number($('.cbd-activity').value)/100;
    traffic.setFleet(id,districtLife(d,built,share,{camera,coarse:traffic.coarse}),()=>seenDistricts()&&reach(info)<500);
  }
  function liveExpress(){
    const share=Number($('.cbd-activity').value)/100,rest=[...outer.values()],decks=rest.map(o=>o.built.deck).filter(Boolean);
    traffic.setFlyover(share?expressRoads([...mapped.raised,...rest.flatMap(o=>o.d.raised)]):[],Math.round((150+60*decks.length)*share),p=>{for(const k of [deck,...decks]){const y=k.level(p,null);if(y!==null)return y;}return 9.2;});
  }
  function chapelView(v,fly=true){stopTour();inspect(null);const q=v.pose();enterHall(q.inside);controls.flyTo(q.eye,q.target,fly?{}:{duration:0});requestDraw();}
  async function visitDistrict(id){stopTour();enterHall(false);inspect(null);const {view:v}=districts.find(d=>d.id===id);controls.flyTo(new THREE.Vector3(...v.eye),new THREE.Vector3(...v.at),{});requestDraw();await loadDistrict(id);}
  function addPlace(id,district){
    if(district)homeOf.set(id,district);if(listButtons.has(id))return;const e=entries.get(id),b=document.createElement('button');b.className='camera-button';b.textContent=e.name;b.onclick=()=>{stopTour();goTo(id);};
    if(district)$('.cbd-districts [data-places="'+district+'"]').append(b);else $('.campus-list').append(b);listButtons.set(id,b);
  }
  function buildCampus(){
    const built=addCampus(layers,surfaces);campusEntries=built.entries;
    for(const b of campus)register(b.id,b.points,b.base,b.height,{...b,id:b.e.id});
    for(const [id,e] of built.entries){
      if(id==='university-bridge')register(id,footbridgeOutline,5.6,7.6);
      const d=describeCampusBuilding(id,e);entries.set(id,{id,name:e.lm.name,short:e.lm.short,center:e.center,height:e.lm.height||(id==='university-bridge'?16:6),context:e.confidence==='context',campus:true,details:d});
    }
    for(const l of built.labels){const e=entries.get(l.id);addLabel(l.name,l.x,l.y,l.z,()=>inspect(l.id),{near:e.context?420:e.height>40?Infinity:1500});}
  }
  let obstacleRings=[],mapped=null,plan=null,parkingSpots=null,parkingDrives=null,obstacles=null,lamps=null,roadMesh=null,pools=null,ground=null,deck=null;
  function buildStreets(){
    mapped=streets();const rings=obstacleRings=[...context.filter(b=>!b.roof&&b.base<4).map(b=>b.points),...landmarks.flatMap(l=>resolveLandmark(l).rings),...campus.filter(b=>!b.roof&&b.base<4).map(b=>b.points)];obstacles=createObstacles(rings);plan=streetPlan(mapped,obstacles);
    ground=addGround(layers.landscape,surfaces);roadMesh=addStreets(layers.roads,plan,surfaces).road;deck=addElevated(layers.express,mapped.raised,mapped.roads,obstacles,surfaces);addRailway(layers.landscape,surfaces);lamps=addLamps(layers.roads,plan,obstacles);addFrontages(layers.buildings,context,plan);
    // Warm pools under the lamps, only drawn after dark.
    {const heads=[];layers.roads.traverse(o=>{if(o.name==='Lamp heads'){const m=new THREE.Matrix4(),p=new THREE.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);p.setFromMatrixPosition(m);heads.push({x:p.x,y:.3,z:p.z,s:[9,1,9]});}}});
      pools=place(layers.roads,new THREE.CircleGeometry(1,24).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{k:{value:0}},vertexShader:'varying vec2 q; void main(){ q=position.xz; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',fragmentShader:'varying vec2 q; uniform float k; void main(){ float d=1.-min(1.,length(q)); gl_FragColor=vec4(vec3(1.,.68,.36)*d*d*k,1.); }'}),heads,'Lamplight',false);if(pools){pools.castShadow=pools.receiveShadow=false;pools.visible=false;}}
    for(const r of mapped.below){const g=new THREE.BufferGeometry().setFromPoints(r.route.map(p=>new THREE.Vector3(p.x,.5,p.z))),l=new THREE.Line(g,new THREE.LineDashedMaterial({color:0xe9bb61,dashSize:2.7,gapSize:1.8,transparent:true,opacity:.85,depthTest:false}));l.computeLineDistances();l.renderOrder=20;layers.underground.add(l);}
    // Mapped trees, then spaced planting inside mapped parks and woods.
    const routes=[...mapped.roads,...mapped.paths],trees=nodes.filter(n=>n.tags.natural==='tree').map(n=>({x:n.x,z:n.z})).filter(p=>!obstacles.hit(p)&&treeClear(p)),spaced=parkTrees(ground,routes,obstacles);
    buildTrees(layers.foliage,trees,{seed:427,cards:150});if(spaced.length)buildTrees(layers.foliage,spaced,{seed:91,cards:80});
    const named=new Map();for(const r of mapped.roads){if(!r.name)continue;const L=r.route.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-r.route[i].x,p.z-r.route[i].z),0),o=named.get(r.name);if(!o||o.L<L)named.set(r.name,{L,mid:r.route[Math.floor(r.route.length/2)],big:['trunk','secondary'].includes(r.e.tags.highway)});}
    for(const [name,{mid,big}] of named)addLabel(name,mid.x,3,mid.z,null,{near:big?1100:330,road:true});for(const p of ground.parks)if(p.name){const c=centroid(p.pts);addLabel(p.name,c.x,9,c.z,null,{near:1500});}
    populate();enhanceTree(scene);
    const s=cbdPlan.summary,by=s.heights;$('.campus-source').textContent='OSM snapshot · '+cbdSnapshot.metadata.extracted;$('.campus-source').dataset.mode='snapshot';
    $('.campus-confidence').textContent=`${landmarks.length} landmarks on mapped outlines and ${context.length} surrounding buildings and parts, ${context.filter(b=>b.name).length} of them named. Heights: ${by.osm} reported, ${by.levels} from storeys, ${by.photo} from photographs, ${by.estimate} estimated from plot size and neighbours. The outline audit cleared ${s.overlappingPairsBefore} overlapping pairs. ${mapped.roads.length} street and lane sections, ${mapped.paths.length} paths and ${trees.length} mapped trees; ${spaced.length} more trees are spaced within mapped parks. Kerbs, street footways, ${lamps.count} lamps, shopfronts, vehicles and people are illustrative. The UoN Main Campus section uses the campus tab’s own models (${campus.length} outlines). Queues on Uhuru Highway and at roundabouts are illustrative. Upper Hill, Westlands and Parklands load after the centre, and the northern corridor from Muthaiga to Ruaka when you go there: every mapped building and street there is drawn the same way, with the best-known buildings modelled and most heights estimated.`;
    lighting();view.invalidate();requestDraw();
  }
  function clearLife(){layers.life.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())m?.dispose?.();});layers.life.clear();}
  function populate(){
    const k=Number($('.cbd-activity').value)/100,roads=trafficRoads(mapped.roads),grounds=campusLife(campusEntries),square=project([36.82225,-1.28795]);
    // Some mapped car-park bays belong to moving cars; the rest hold cars that stay put.
    if(!parkingSpots){const lots=ground.lots.map(l=>l.pts),near=lots.map(bounds);
      parkingSpots=parkingPlacements(lots,near.flatMap(a=>obstacleRings.filter(r=>{const b=bounds(r);return a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2];})),[...mapped.roads,...mapped.paths].filter(r=>{const b=bounds(r.route);return near.some(a=>a[0]<b[1]+6&&a[1]>b[0]-6&&a[2]<b[3]+6&&a[3]>b[2]-6);}));
      parkingDrives=serviceDrives(mapped.roads,lots);}
    traffic.setRoads(k?[...roads,...parkingDrives]:[],Math.round(260*k),{placements:parkingSpots,visitors:Math.round(60*k),queue:Math.round(1500*k)});
    // The Expressway runs free, several times faster than the streets below it.
    liveExpress();for(const id of outer.keys())liveDistrict(id);
    const bays=(k&&traffic.model?.bays)||[];clearLife();addCampusLife(layers.life,{roads:[],service:[],paths:[],parking:[],obstacles:[],parked:[...parkingSpots,...grounds.parked].filter(p=>!inTheWay(bays,p)),bays});if(chapel)chapel.parkChapel(layers.life);enhanceTree(layers.life);
    const spots=[[-20,-30,4],[6,-12,3],[-34,10,5],[22,8,3],[-8,34,4],[30,-26,2]].map(([x,z,n])=>({x:square.x+x,z:square.z+z,n})).concat(grounds.gatherings).filter(p=>!obstacles.hit(p)&&!plan.covered(p));
    if(k)traffic.setPeople([footbridgeRoute(),...grounds.lawn,...plan.footways,...mapped.paths.filter(p=>p.e.tags.highway!=='steps')],Math.round(1100*k),{camera,focus:{...square,r:260,weight:4},gatherings:spots,blocked:obstacles.hit,onRoad:plan.covered});else traffic.setPeople([],0);
  }

  // -------------------------------------------------- light and weather
  const rain=(()=>{const n=5200,p=new Float32Array(n*6),v=new Float32Array(n);for(let i=0;i<n;i++){const x=(Math.random()-.5)*150,y=Math.random()*70,z=(Math.random()-.5)*150;p.set([x,y,z,x+.05,y+1.3,z],i*6);v[i]=30+Math.random()*14;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xcfdce4,transparent:true,opacity:.32,depthWrite:false}));l.frustumCulled=false;l.visible=false;
    return {group:l,update(dt){if(!l.visible)return;l.position.set(camera.position.x,Math.max(0,camera.position.y-34),camera.position.z);for(let i=0;i<n;i++){let y=p[i*6+1]-v[i]*dt;if(y<0)y+=70;p[i*6+1]=y;p[i*6+4]=y+1.3;}g.attributes.position.needsUpdate=true;}};})();
  traffic.addActors(rain);
  // From high above, the air thins so that all four districts can be seen at once.
  let haziness=.00014;const clearAir=()=>{scene.fog.density=haziness/(1+Math.max(0,camera.position.y-350)/520);};controls.addEventListener('change',clearAir);
  let skyKey='';const clockText=h=>{const m=Math.round(h*60)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
  function lighting(){
    const time=Number($('.campus-light').value),weather=$('.cbd-weather').value,s=solarPosition(time),el=s.elevationDeg,day=smooth(el,-3,16),low=1-smooth(el,3,32),night=clamp((6-el)/11,0,1),wet=weather==='rain',haze=weather==='haze',dull=wet?.22:haze?.7:1;
    const toSun=new THREE.Vector3(Math.sin(s.azimuth)*Math.cos(s.elevation),Math.sin(s.elevation),-Math.cos(s.azimuth)*Math.cos(s.elevation)),up=el>1.5,direction=up?toSun.clone():new THREE.Vector3(.42,.76,-.36).normalize();if(up)direction.y=Math.max(direction.y,.09);direction.normalize();
    const colour=up?new THREE.Color(0xfff1dc).lerp(new THREE.Color(0xffa865),low):new THREE.Color(0x93abdc),intensity=up?4.5*smooth(el,0,12)*dull+.05:.95,sky=new THREE.Color(.74,.85,1).lerp(new THREE.Color(.95,.78,.66),low*day*.4).lerp(new THREE.Color(.34,.42,.62),night*.9),skyIntensity=mixNumber(1.05,wet?2.9:2.3,day);
    const key=[Math.round(time*4),weather].join();if(key!==skyKey){skyKey=key;skyKit.uniforms.cloudCoverage.value=wet?.92:haze?.32:.46;const horizon=skyKit.update(toSun,haze?{turbidity:9,rayleigh:1.4,mie:.012}:wet?{turbidity:10,rayleigh:.7,mie:.006,floorLevel:.2}:{turbidity:3+low*2.5,rayleigh:1.4+low*.6,mie:.0035,floorLevel:.05+.3*day});scene.userData.horizon=horizon?.clone();}
    skyKit.sky.visible=el>-7&&!wet;const dusk=new THREE.Color(0x0b1626),fog=scene.userData.horizon&&el>-7?scene.userData.horizon.clone().lerp(dusk,night*.55):dusk.clone();if(wet)fog.setRGB(.012,.018,.028).lerp(new THREE.Color(.40,.44,.47),day);scene.background=fog.clone();scene.fog.color.copy(fog);haziness=wet?.00062:haze?.00055:.00014;clearAir();scene.environmentIntensity=mixNumber(.12,.42,day);
    ambient.color.copy(sky);ambient.groundColor.set(0x8c7a5c);ambient.intensity=mixNumber(1.15,wet?2.5:1.75,day);renderer.toneMappingExposure=mixNumber(1.5,.62,day)*(1+low*day*.22);
    view.setDaylight({direction,color:colour,intensity,sky,skyIntensity,night});traffic.setLighting(scene,ambient,{direction,color:colour,intensity});service?.setLighting({direction,color:colour,intensity,sky:sky.toArray(),fill:ambient.intensity});
    wheel?.setNight(night);if(lamps)lamps.glow.emissiveIntensity=night*4;for(const {built} of outer.values()){built.lamps.glow.emissiveIntensity=night*4;if(built.road){built.road.material.color.setScalar(wet?.55:1);built.road.material.roughness=wet?.16:.92;}}if(pools){pools.visible=night>.15;pools.material.uniforms.k.value=night*.3;}
    if(roadMesh){roadMesh.material.color.setScalar(wet?.55:1);roadMesh.material.roughness=wet?.16:.92;roadMesh.material.envMapIntensity=wet?1.6:1;}rain.group.visible=wet;
    $('.campus-time').textContent=clockText(time);view.invalidate();requestDraw();
  }

  // --------------------------------------------------------- moving about
  /** A side from which nothing stands between the camera and the building. */
  function openSide(id,e,d){
    let best=[-.62,.82],most=-1;for(let k=0;k<8;k++){const a=2.22+k*Math.PI/4,s=[Math.cos(a+Math.PI/2),Math.sin(a+Math.PI/2)],eye=new THREE.Vector3(e.center.x+s[0]*d,e.height*.55+d*.34,e.center.z+s[1]*d);let seen=0;
      for(const t of [.15,.45,.8])for(const o of [-.3,0,.3]){const w=(e.span||20)*o,to=new THREE.Vector3(e.center.x-s[1]*w,e.height*t,e.center.z+s[0]*w).sub(eye).normalize();if(solid({origin:eye,direction:to})?.volume.id===id)seen++;}
      if(seen>most+.5){most=seen;best=s;}}
    return best;
  }
  async function goTo(id,fly=true){
    enterHall(false);    const home=homeOf.get(id);if(home&&!loaded.has(home)){const {view:v}=districts.find(d=>d.id===home);if(fly){controls.flyTo(new THREE.Vector3(...v.eye),new THREE.Vector3(...v.at),{});requestDraw();}await loadDistrict(home);}
    const e=entries.get(id);if(!e)return;inspect(id);if(e.pose){const q=e.pose();controls.flyTo(q.eye,q.target,fly?{}:{duration:0});requestDraw();return;}const h=e.height,d=Math.max(e.context?52:70,h*1.45+22,(e.span||0)*1.15+30),{x,z}=e.center,side={parliament:[1,.2],holy_family:[-1,.35],nairobi_station:[-.5,-.95],supreme_court:[-1,.35],city_hall:[.45,1],national_archives:[-1,.2],im_bank_tower:[.8,.75]}[id]||e.side||(e.area?openSide(id,e,d):[-.62,.82]),l=Math.hypot(...side);
    controls.flyTo(new THREE.Vector3(x+side[0]/l*d,h*.55+d*.34,z+side[1]/l*d),new THREE.Vector3(x,h*.42,z),fly?{}:{duration:0});requestDraw();}
  function goHome(fly=true){enterHall(false);controls.flyTo(new THREE.Vector3(-430,265,560),new THREE.Vector3(-20,28,-30),fly?{}:{duration:0});requestDraw();}
  const poses=cameras.presets.map(p=>{const a=project(p.anchor_wgs84),targets=p.target_ids.map(id=>entriesCentre(id)).filter(Boolean),t=new THREE.Vector3(targets.reduce((s,q)=>s+q.x,0)/targets.length,p.look_height_m??30,targets.reduce((s,q)=>s+q.z,0)/targets.length);return {name:p.name,eye:new THREE.Vector3(a.x,p.eye_height_m,a.z),target:t};});
  function entriesCentre(id){const l=landmarks.find(l=>l.id===id);if(l)return resolveLandmark(l).center;const m=records.get(id);return m&&{x:m.local_x_m,z:m.local_z_m};}
  function pose(i,fly=true){enterHall(false);controls.flyTo(poses[i].eye.clone(),poses[i].target.clone(),fly?{}:{duration:0});requestDraw();}
  let nearing=0,step=0;function stopTour(){clearInterval(touring);touring=0;const b=$('.cbd-tour');b.textContent='Tour';b.setAttribute('aria-pressed','false');}
  $('.cbd-tour').onclick=()=>{if(touring)return stopTour();inspect(null);step=0;pose(0);touring=setInterval(()=>{if(!active)return stopTour();pose(step=(step+1)%poses.length);},8500);$('.cbd-tour').textContent='Stop tour';$('.cbd-tour').setAttribute('aria-pressed','true');};
  controls.addEventListener('start',()=>{if(touring)stopTour();});
  poses.forEach((p,i)=>{const b=document.createElement('button');b.className='camera-button';b.textContent=p.name;b.onclick=()=>{stopTour();inspect(null);pose(i);};$('.campus-presets').append(b);});

  // ------------------------------------------------------- interaction
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),canvas=renderer.domElement;let start=null,lastHover=0;
  function pick(e){if(inChapel())return null;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return solid(ray.ray)?.volume.id||null;}
  canvas.addEventListener('pointerdown',e=>{if(!interior.active)start=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{if(start&&e.button===0&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<6){stopTour();inspect(pick(e));}start=null;});
  canvas.addEventListener('pointermove',e=>{if(e.buttons||interior.active||e.timeStamp-lastHover<40)return;lastHover=e.timeStamp;const id=pick(e);if(id!==hovered){hovered=id;canvas.style.cursor=id?'pointer':'grab';paint();}});
  canvas.addEventListener('pointerleave',()=>{start=null;if(hovered){hovered=null;paint();}});
  host.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{const k=el.dataset.layer;if(k==='labels')labelVisible=el.checked;else{layers[k].visible=el.checked;for(const [n,g] of Object.entries(districtLayers))g.visible=layers.skyline.visible;traffic.setVisible(layers.roads.visible&&layers.life.visible);view.invalidate();}requestDraw();});
  traffic.bindToggle($('.campus-traffic'));guardContext(renderer.domElement,viewport,()=>{skyKey='';lighting();resize();});
  let queued=0;const relight=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;lighting();});};
  $('.campus-light').oninput=relight;$('.cbd-weather').onchange=relight;$('.cbd-activity').oninput=e=>{$('.cbd-density').textContent=e.target.value+'%';};$('.cbd-activity').onchange=()=>{if(mapped){populate();lighting();}};
  $('.cbd-quality').onchange=e=>{const q=qualities[e.target.value];renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,q.dpr));sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.map?.dispose();sun.shadow.map=null;view.setLimit(q.limit);view.invalidate();resize();};
  $('.clean-toggle').onclick=e=>{const on=host.classList.toggle('clean-view');e.currentTarget.textContent=on?'Show panels':'Hide panels';e.currentTarget.setAttribute('aria-pressed',String(on));requestDraw();};
  buildBuildings();buildCampus();
  for(const e of entries.values())if(!e.context&&!e.skyline)addPlace(e.id);
  for(const d of districts){const b=document.createElement('button');b.className='camera-button';b.dataset.district=d.id;b.textContent=d.name;b.onclick=()=>visitDistrict(d.id).catch(()=>{});const list=document.createElement('div');list.className='camera-list';list.dataset.places=d.id;$('.cbd-districts').append(b,list);}
  {const b=document.createElement('button');b.className='camera-button';b.textContent='Whole north: Limuru Road to Kiambu Road';b.onclick=()=>{stopTour();enterHall(false);inspect(null);controls.flyTo(new THREE.Vector3(-900,2100,-2700),new THREE.Vector3(-900,0,-6600),{});requestDraw();for(const d of districts)if(d.north)loadDistrict(d.id).catch(()=>{});};$('.cbd-districts').append(b);}
  controls.addEventListener('change',()=>{if(!nearing)nearing=setTimeout(()=>{nearing=0;approach();},250);});
  createPanels(shell,()=>requestDraw());const hud=createEarthHud(shell,viewport,controls,{home:()=>{stopTour();inspect(null);goHome();},unproject});
  goHome(false);lighting();
  // Buildings show first; streets, trees and traffic follow a moment later.
  setTimeout(()=>{buildStreets();if(!traffic.coarse)setTimeout(()=>{(async()=>{for(const d of districts){if(d.north)continue;while(!active||interior.active)await new Promise(r=>setTimeout(r,1000));await loadDistrict(d.id).catch(()=>{});}})();},1500);},60);
  if(import.meta.env?.DEV||globalThis.__twinDebug)globalThis.twin={controls,camera,traffic,view,scene,THREE,layers,volumes,entries,lighting,goTo,interior,ready:()=>!!plan,districts:loaded,loadDistrict,removeDistrict,labels,renderer,visitDistrict,outer,chapelView,chapel:()=>chapel};
  return {goTo,places:()=>{const all=new Map(districtPlaces.map(p=>[p.id,p]));for(const e of entries.values())if(!e.campus&&!e.skyline)all.set(e.id,{id:e.id,name:e.name,short:e.short,area:e.area});return [...all.values()];},setActive(value){active=value;view.setEnabled(value&&!interior.active);if(value){resize();hud.refresh();traffic.run();}else{stopTour();controls.stop();}}};
}
