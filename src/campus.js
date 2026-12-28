import * as THREE from 'three';
import { EarthControls } from './earth-controls.js';
import { createEarthHud, createPanels, layoutLabels } from './earth-hud.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { landmarks, corridors, presets } from './campus-data.js';

import { createCampusMaterials, decorateBuilding, addTrees } from './campus-visuals.js';
import { seededRandom, createSkyKit, buildPalms, enhance, enhanceTree, facadeMaterial, tagBuilding, wallColor, buildingSeed } from './realism.js';
import { createProgressiveRenderer } from './campus-render.js';
import { addArchitecture, addFrontages, architecture, contextArchitecture, contextNames } from './campus-architecture.js';
import { lanesideParking, civilForecourt } from './campus-precinct.js';
import {publicRealmPlan,addPublicRealm,distanceToRoute,addBelowGradeOverlay} from './campus-public-realm.js';
import {architectureHeight,neighbourRings} from './campus-massing.js';
import {contextReferences,contextColor,contextStyle,polygonGeometry,addContextRoof,addChapel,addAnniversary,addTheatreMarquee} from './campus-context.js';
import { addCampusLife, addTurf, parkingPlacements } from './campus-life.js';
import { inTheWay } from './parking.js';
import { createTrafficLayer } from './campus-traffic.js';
import { addCampusRoof, roofProfiles } from './campus-roofs.js';
import { addFountain, fountainReference } from './campus-fountain.js';
import { addScienceBuilding, scienceProfiles } from './campus-science.js';
import {administrationProfile} from './campus-administration.js';
import {footbridgeRing,footbridgeWalk} from './campus-footbridge.js';
import {addEntrance, entranceProfiles, resolveEntrance, customBridgeWays} from './campus-entrances.js';
import {createInteriorView} from './campus-interior-view.js';
import {campusInteriors,interiorSources} from './campus-interior-data.js';
import {buildInteriorFloor} from './campus-interior-mesh.js';
import './campus-interiors.css';
const architecturalProfiles={...scienceProfiles,admin:administrationProfile,...entranceProfiles};
import { spatialSnapshot, projection, projectPoint, resolveLandmark, isRing, ringPoints, polygonCentroid, sourceUrl, sourceHeight, contextBuildings, pointInPolygon, wayPoints } from './campus-spatial.js';
const polygon=polygonGeometry;
function oval(center,size){return Array.from({length:48},(_,i)=>({x:center.x+size[0]*.5*Math.cos(i*Math.PI/24),z:center.z+size[1]*.5*Math.sin(i*Math.PI/24)}));}
function clearGroup(group){
  const geometries=new Set(),materials=new Set();
  group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [o.material].flat())materials.add(m);});
  group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
export function createCampus(host){
  host.innerHTML=`<div class="app-shell campus-shell">
    <div class="viewport campus-viewport" aria-label="Interactive 3D campus model"></div>
    <header class="topbar"><h1>UoN Main Campus</h1><div class="top-actions"><button type="button" class="primary-button clean-toggle" aria-pressed="false">Hide panels</button></div></header>
    <aside class="phase-panel glass-panel campus-landmarks"><div class="panel-title">Places</div><div class="camera-list campus-list"></div><div class="separator"></div><div class="panel-title">Viewpoints</div><div class="camera-list campus-presets"></div></aside>
    <aside class="control-panel glass-panel campus-controls"><div class="panel-title">Layers</div>
      <label class="toggle-row"><input type="checkbox" data-layer="labels" checked> Labels</label>
      <label class="toggle-row"><input type="checkbox" data-layer="roads" checked> Roads &amp; paths</label>
      <label class="toggle-row"><input type="checkbox" data-layer="underground"> Below-grade paths <span class="muted-note">map overlay</span></label>
      <label class="toggle-row"><input type="checkbox" data-layer="foliage" checked> Trees &amp; planting</label>
      <label class="toggle-row"><input type="checkbox" data-layer="life" checked> Vehicles &amp; people <span class="muted-note">illustrative</span></label>
      <label class="toggle-row"><input type="checkbox" class="campus-traffic" checked> Movement <span class="muted-note">cars drive, people walk</span></label>
      <div class="separator"></div><div class="panel-title">Lighting</div><label class="control-row"><span>Time of day <strong class="campus-time">Midday</strong></span><input aria-label="Campus lighting time" type="range" min="0" max="2" step="1" value="1" class="campus-light"></label>
      <div class="separator"></div><details><summary>About this model</summary><span class="pill campus-source" role="status">OSM map snapshot · loading</span><div class="campus-note campus-confidence">Loading reviewed OpenStreetMap geometry.</div><p class="campus-note">Mapped outlines and source IDs are retained offline. Building identity and heights are graded separately from map position. <a href="https://www.openstreetmap.org/#map=17/-1.2791/36.8148" target="_blank" rel="noopener noreferrer">Compare on OpenStreetMap</a>.</p></details>
    </aside>
    <section class="inspector glass-panel hidden campus-inspector" aria-live="polite"><button class="inspector-close" aria-label="Close landmark details">×</button><div class="eyebrow">LANDMARK INSPECTOR</div><h2></h2><div class="inspector-grid"></div><p></p><div class="campus-links"></div></section>
    <aside class="campus-interior glass-panel" aria-label="Interior explorer" hidden>
      <button class="interior-back camera-button" type="button">Back to campus</button>
      <div class="control-row"><span><label for="interior-building">Building</label></span><select id="interior-building" name="interior-building"></select></div>
      <div class="control-row"><span><label for="interior-floor">Floor</label></span><select id="interior-floor" name="interior-floor"></select></div>
      <div class="control-row"><span><label for="interior-view">View</label></span><select id="interior-view" name="interior-view"></select></div>
      <details class="interior-sources"><summary>Model accuracy and sources</summary>
        <p class="campus-note interior-detail" aria-live="polite"></p>
        <p class="campus-note">Room dimensions, exact partition positions and furniture placement are approximate.</p>
        <div class="campus-links"></div>
      </details>
    </aside>
    <footer class="footer-note">© OpenStreetMap contributors (ODbL 1.0) · Visual model, not a survey</footer>
  </div>`;
  const $=q=>host.querySelector(q), viewport=$('.campus-viewport');
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  // Static campus, fixed directional shadow camera: refresh only when
  // lighting, geometry or shadow-casting layers change, not on every orbit.
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
  viewport.appendChild(renderer.domElement);
  let active=false;
  const scene=new THREE.Scene(),surfaces=createCampusMaterials();
  const skyKit=createSkyKit(renderer,scene);scene.fog=new THREE.FogExp2(0xc9d4d6,.00026);
  const camera=new THREE.PerspectiveCamera(49,1,2,9000);
  const controls=new EarthControls(camera,viewport,{bounds:{x:-90,z:0,radius:750},isActive:()=>active,surface:solidPoint});controls.maxDistance=1600;controls.minDistance=5;controls.maxPolarAngle=Math.PI*.62;
  const ambient=new THREE.HemisphereLight(0xd8eaff,0xa59b79,1.0);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xfff4df,3);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.12;sun.shadow.radius=1.5;scene.add(sun,sun.target);
  const base=new THREE.Mesh(new THREE.PlaneGeometry(16000,16000),surfaces.base('surround'));const groundUV=base.geometry.attributes.uv;for(let i=0;i<groundUV.count;i++)groundUV.setXY(i,groundUV.getX(i)*16000,groundUV.getY(i)*16000);groundUV.needsUpdate=true;base.rotation.x=-Math.PI/2;base.position.set(-100,-.06,0);base.receiveShadow=true;base.renderOrder=-30;scene.add(base);
  const buildings=new THREE.Group(),roads=new THREE.Group(),foliage=new THREE.Group(),landscape=new THREE.Group(),life=new THREE.Group(),underground=new THREE.Group();underground.visible=false;scene.add(landscape,buildings,roads,foliage,life,underground);
  const traffic=createTrafficLayer({isActive:()=>active&&!interior.active});
  const view=createProgressiveRenderer({renderer,scene,camera,sun,controls,onPresent:placeLabels,overlay:traffic.scene});traffic.attach(view);
  const interior=createInteriorView(host,camera,controls,renderer,{interiors:campusInteriors,sources:interiorSources,buildFloor:buildInteriorFloor,
    onEnter(){controls.setMode('orbit');view.setEnabled(false);},
    onExit(){controls.setMode('earth');view.setEnabled(active);view.invalidate();requestDraw();traffic.run();},
    redraw:requestDraw,
  });
  const labelPane=document.createElement('div');labelPane.className='campus-labels';viewport.append(labelPane);
  const entries=new Map(),labels=[],listButtons=new Map();
  let pending=false,selected=null,hovered=null,labelVisible=true;
  const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),vec=new THREE.Vector3();
  function addLabel(name,x,y,z,click,road=false){
    const el=document.createElement(click?'button':'span');el.className='campus-label'+(click?'':' road-label');el.textContent=name;if(click)el.onclick=click;labelPane.append(el);labels.push({el,x,y,z,road:road||!click});
  }
  function draw(){
    pending=false;
    if(!active)return;
    if(interior.active)interior.draw();
    else view.draw();
  }
  function placeLabels(){
    const visible=labelVisible&&!interior.active&&!host.classList.contains('clean-view');
    for(const l of labels)l.show=!l.road||roads.visible;
    layoutLabels(labels,{camera,viewport,shell:host.firstElementChild,visible});
  }
  function requestDraw(){if(active&&!pending){pending=true;requestAnimationFrame(draw);}}
  function resize(){if(!active)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(49/2))*Math.max(1,1.45/camera.aspect)));camera.updateProjectionMatrix();renderer.setSize(w,h,false);view.setSize(w,h);requestDraw();}
  window.addEventListener('resize',resize);controls.addEventListener('change',()=>{const near=camera.position.y<30?.8:2;if(!interior.active&&camera.near!==near){camera.near=near;camera.updateProjectionMatrix();}if(interior.active&&camera.position.y<.45){camera.position.y=.45;camera.lookAt(controls.target);}requestDraw();});
  function paintHighlights(){
    for(const [id,e] of entries){if(e.outline)e.outline.visible=id===selected||id===hovered;e.mesh.material.emissive.set(id===selected?0x916900:id===hovered?0x554500:0x000000);e.mesh.material.emissiveIntensity=.48;listButtons.get(id)?.classList.toggle('active',id===selected);}
    requestDraw();
  }
  const inspector=$('.campus-inspector');
  const enter=document.createElement('button');
  enter.type='button';enter.className='primary-button interior-enter';enter.textContent='Explore interior';enter.hidden=true;
  inspector.querySelector('h2').after(enter);
  function inspect(id){
    selected=id;paintHighlights();
    if(!id||!entries.has(id)){inspector.classList.add('hidden');return;}
    const e=entries.get(id),lm=e.lm,roof=roofProfiles[id],arch=architecture[id],science=architecturalProfiles[id],contextRef=contextReferences[e.source.id];
    inspector.querySelector('h2').textContent=lm.name;
    const interiorId={'osm-1408833838':'towers','osm-125224209':'civil','osm-248966938':'civil'}[id]||id;
    enter.hidden=!['towers','library','civil'].includes(interiorId);
    enter.onclick=enter.hidden?null:()=>interior.open(interiorId,enter,id==='osm-248966938'?'LAB':undefined);
    const grid=inspector.querySelector('.inspector-grid');grid.replaceChildren();
    const confidence={mapped:'Named OSM outline', 'mapped-part':'Mapped tower part · relation 19280751','inferred-identity':'Mapped outline · identity inferred','inferred-point':'Mapped fountain point · identity inferred','inferred-gateway':'Mapped driveway · gate position inferred','mapped-route':'Mapped bridge route',context:'Mapped context outline'}[e.confidence]||'Mapped outline';
    for(const [k,v] of [['Primary use',lm.fn],['Era / context',lm.era],['Location',confidence],['Map source',e.source.type+' '+e.source.id+' · snapshot '+spatialSnapshot.metadata.extracted],...(contextRef?[['Architecture',contextRef.summary],['Model confidence','Photo-referenced exterior interpretation']]:[]),['Geometry',lm.geometryLabel||(e.source.type==='way'?'Mapped outline':'Point only · basin shape illustrative')],['Height',lm.heightLabel||(lm.height?lm.id==='towers'?'66 m · OSM reported':lm.id==='library'?'20 m · OSM reported':'Estimated · not measured':lm.kind==='fountain'?'Sculpture · unmeasured':'Landscape')],...(arch?[['Architecture',arch.summary],['Model confidence',arch.confidence]]:science?[['Architecture',science.architecture],...(science.artwork?[['Artwork',science.artwork]]:[]),['Model confidence',science.confidence]]:[]),...(roof?[['Roof form',roof.label],['Roof confidence',roof.confidence]]:lm.kind==='fountain'?[['Replica fidelity',fountainReference.confidence]]:[])]){
      const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;grid.append(a,b);
    }
    inspector.querySelector('p').textContent=lm.notes;
    const links=inspector.querySelector('.campus-links');links.replaceChildren();
    for(const [label,url] of [['Landmark reference',lm.source],['Location reference',lm.locationSource],...(science?[['Exterior photograph',science.visual],...(science.detail?[['Architectural detail reference',science.detail]]:[]),...(science.artworkReference?[['Artwork photograph',science.artworkReference]]:[])]:[]),...(arch?[['Architectural photographs','https://finance.uonbi.ac.ke/index.php/node/576'],['Campus aerial','https://humanresource.uonbi.ac.ke/functional-unit/security-services']]:[]),...(roof?[['Roof reference',roof.source]]:lm.kind==='fountain'?[['Fountain photo',fountainReference.visual]]:[]),...(contextRef?[['Exterior reference',contextRef.source],...(contextRef.detail?[['Architectural study',contextRef.detail]]:[])]:[]),...(e.source.relationId?[['Building relation','https://www.openstreetmap.org/relation/'+e.source.relationId]]:[]),['Source geometry',sourceUrl(e.source)]]){
      const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
    }
    inspector.classList.remove('hidden');
  }
  inspector.querySelector('button').onclick=()=>inspect(null);
  function jump(p,fly=true){
    const center=entries.get(p.target)?.center||{x:-235,z:-105};
    const t={x:center.x+(p.targetOffset?.[0]??0),z:center.z+(p.targetOffset?.[1]??0)};
    const y=p.y??(p.target==='towers'?30:4);controls.flyTo(new THREE.Vector3(t.x+p.offset[0],y+p.offset[1],t.z+p.offset[2]),new THREE.Vector3(t.x,y,t.z),fly?{}:{duration:0});requestDraw();
  }
  for(const p of presets){const b=document.createElement('button');b.className='camera-button';b.textContent=p.name;b.onclick=()=>jump(p);$('.campus-presets').append(b);}
  const civilBlock={id:'osm-125224209',name:'Civil Engineering Block',offset:[-28,34,72]};
  // Named surroundings are framed by their own size; main landmarks have set views.
  function goTo(id){
    const e=entries.get(id);if(!e)return;inspect(id);
    if(id==='fountain')jump(presets.find(p=>p.target==='fountain'));
    else if(architecturalProfiles[id]?.view)jump({target:id,...architecturalProfiles[id].view});
    else if(id===civilBlock.id)jump({target:id,offset:civilBlock.offset});
    else if(e.confidence==='context'){const h=e.lm.height||12,d=Math.max(48,h*1.5);jump({target:id,offset:[d*.62,d*.7+h*.4,d*.85]});}
    else jump({target:id,offset:[100,95,110]});
  }
  for(const lm of [...landmarks,civilBlock,...Object.values(entranceProfiles)]){const b=document.createElement('button');b.className='camera-button';b.textContent=lm.name;b.onclick=()=>goTo(lm.id);$('.campus-list').append(b);listButtons.set(lm.id,b);}
  function build(elements=spatialSnapshot.elements){
    clearGroup(buildings);clearGroup(roads);clearGroup(foliage);clearGroup(landscape);clearGroup(life);clearGroup(underground);entries.clear();labels.length=0;labelPane.replaceChildren();
    const landmarkIds=new Set(landmarks.flatMap(l=>l.ways));
    // Ground surfaces are rendered below building and road geometry. The
    // mapped sports grounds lie under, not instead of, Chancellor's Court.
    for(const el of elements){
      if(!isRing(el)||landmarkIds.has(el.id))continue;
      const t=el.tags||{},isGreen=['grass','forest'].includes(t.landuse)||['wood','grassland'].includes(t.natural)||['garden','park','pitch','sports_centre'].includes(t.leisure),isParking=t.amenity==='parking';
      if(!isGreen&&!isParking)continue;
      const mesh=new THREE.Mesh(polygon(ringPoints(el),0),isGreen?surfaces.base('grass'):surfaces.base('asphalt',{color:0xffffff}));
      if(isParking)mesh.material.color.setRGB(2.1,2.0,1.85);
      // Layer overlapping sports-ground, pitch and parking polygons in a
      // stable order; avoid coplanar depth flicker at the full-campus scale.
      mesh.position.y=t.leisure==='sports_centre'?.015:.035;
      mesh.material.depthWrite=false;mesh.renderOrder=t.leisure==='sports_centre'?-25:isGreen?-24:-23;
      mesh.receiveShadow=true;landscape.add(mesh);
    }
    let mapped=0,inferred=0,points=0;
    for(const lm of landmarks){
      const resolved=resolveLandmark(lm,elements);
      if(!resolved)continue; // Missing data is visible in source counts, never replaced by invented rectangles.
      const {source,center,confidence}=resolved;
      const pts=resolved.points||oval(center,[lm.size[0]+1,lm.size[1]+1]);
      const geo=polygon(pts,lm.height);
      const mesh=new THREE.Mesh(geo,lm.kind==='fountain'?surfaces.base('pavers'):surfaces.building(lm));
      mesh.position.y=lm.height?.20:.09;if(!lm.height){mesh.renderOrder=-20;mesh.material.polygonOffset=true;mesh.material.polygonOffsetFactor=-1;mesh.material.polygonOffsetUnits=-1;}mesh.castShadow=!!lm.height;mesh.receiveShadow=true;mesh.userData.id=lm.id;buildings.add(mesh);
      let feature=null;
      if(scienceProfiles[lm.id]){
        // Retain mapped base volume for outline/inspection; visible geometry
        // is assembled from recessed cores, screen, podium and roof.
        mesh.visible=false;mesh.castShadow=false;mesh.receiveShadow=false;
        feature=addScienceBuilding(buildings,pts,lm,surfaces);
        feature.traverse(o=>{if(o.material)enhance(o.material,o.material.map?'weather':'plain',{amount:.6});});
      }else if(architecture[lm.id]){
        // The mapped volume stays for picking and outlines; the model replaces it visually.
        // Alternative seven-bay study of the Administration Block: src/campus-administration.js.
        mesh.visible=false;mesh.castShadow=false;feature=addArchitecture(buildings,pts,{...lm,neighbours:neighbourRings(source.id,pts)},surfaces);
      }else if(lm.height){addCampusRoof(buildings,pts,lm,surfaces);decorateBuilding(buildings,pts,lm,surfaces);}
      if(lm.kind==='fountain')feature=addFountain(buildings,center,surfaces);
      else if(lm.id==='court'){addTurf(foliage,pts);}
      const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.86}));
      outline.position.y=mesh.position.y+.04;outline.visible=false;outline.renderOrder=10;buildings.add(outline);
      entries.set(lm.id,{lm,mesh,outline,center,feature,source,confidence});
      if(confidence==='inferred-identity')inferred++;else if(confidence==='inferred-point')points++;else mapped++;
      addLabel(lm.short,center.x,lm.height+(lm.kind==='fountain'?5.3:lm.height?5:4),center.z,()=>inspect(lm.id));
    }
    // Named buildings remain inspectable; the many unnamed massings use a
    // single merged facade mesh. Explicitly mapped courtyards/roof shapes and
    // building-part relations are retained in the context plan.
    const contextMat=facadeMaterial(),roofMat=surfaces.base('roof'),obstacles=[],unnamed=[],namedAlready=new Set();
    let contextCount=0;
    const harry=elements.filter(e=>e.tags?.name==='Harry Thuku Road').flatMap(wayPoints);
    const context=contextBuildings(elements,landmarks).sort((a,b)=>architectureHeight(b).height-architectureHeight(a).height);
    for(const el of context){
      const pts=ringPoints(el),center=polygonCentroid(pts),t=el.tags||{};
      let {height,description}=architectureHeight(el);
      if(el.id===79689255){height=12.5;description='12.5 m · visually proportioned chapel apex';}
      const isRoof=['roof','carport'].includes(t.building),name=contextNames[el.id]||(el.id===245262295?'Fairmont The Norfolk':t.name);
      const style=contextStyle(el,height),wallHeight=Math.max(.4,style.eaves-style.min);
      const geo=polygon(pts,isRoof?.28:wallHeight,el.holes),named=!!name&&!namedAlready.has(name);
      if(named)namedAlready.add(name);
      if(!isRoof){
        obstacles.push(pts);
        const look={248965456:[.95,0xdfe3e4],248966938:[.92,0xc9c8c2],244282966:[.9,0xd5d6d2],123713852:[.6,0x9a7a63],245262295:[.6,0xaa745c]}[el.id];
        tagBuilding(geo,el.id,height,look?new THREE.Color(look[1]):contextColor(el),t['building:material']==='glass'?.96:look?.[0]);
      }
      const kind=contextArchitecture[el.id],custom=[79689255,1558267697].includes(el.id);
      const mesh=new THREE.Mesh(geo,isRoof?roofMat:contextMat);
      mesh.position.y=isRoof?height:style.min+.20;mesh.castShadow=true;mesh.receiveShadow=true;contextCount++;
      if(kind||custom||named||isRoof){buildings.add(mesh);}else{
        geo.translate(0,mesh.position.y,0);unnamed.push(geo);
      }
      if(kind){mesh.visible=false;mesh.castShadow=false;addArchitecture(buildings,pts,{id:'osm-'+el.id,model:kind,height,neighbours:neighbourRings(el.id,pts)},surfaces);}
      else if(custom){
        mesh.visible=false;mesh.castShadow=false;
        if(el.id===79689255)addChapel(buildings,pts,height);
        else addAnniversary(buildings,pts,height,surfaces);
      }else if(!isRoof){
        addContextRoof(buildings,el,pts,height,surfaces);
        if(el.id===123713852)addTheatreMarquee(buildings,pts,harry.reduce((best,p)=>!best||Math.hypot(p.x-center.x,p.z-center.z)<Math.hypot(best.x-center.x,best.z-center.z)?p:best,null),surfaces);
      }
      if(named){
        // Unique material for selection; the unnamed merged surroundings never
        // inherit highlight tint from the selected building.
        if(!isRoof)mesh.material=facadeMaterial();
        else mesh.material=surfaces.base('roof');
        const id='osm-'+el.id,ref=contextReferences[el.id],lm={id,name,short:name,fn:el.id===1408833838?'Lower tower podium':el.id===239939615?'Police station':[244282966,248965456,125224209,248966938].includes(el.id)?'Faculty of Engineering':t.amenity==='restaurant'?'Catering':isRoof?'Covered pavilion':t.building==='dormitory'?'Student accommodation':t.amenity==='place_of_worship'?'Place of worship':(t.building==='hotel'||el.id===245262295)?'Hotel':t.building==='office'?'Office':'Mapped building context',era:'OpenStreetMap snapshot',notes:kind?architecture[kind].summary+' '+architecture[kind].confidence+'.':'Mapped context footprint'+(el.holes?.length?' with mapped courtyard openings':'')+'. '+(ref?ref.summary+' ':'')+'Heights, roof details and façade elements are illustrative unless documented in the source tags.',height,heightLabel:description,geometryLabel:(el.id===245262295?'Mapped outline · hotel premises association inferred':el.relationId?'Mapped building relation geometry':'Mapped outline')+(t['roof:shape']?' · roof form: '+t['roof:shape']:''),kind:'context',source:ref?.source||sourceUrl(el),locationSource:el.id===245262295?'https://www.openstreetmap.org/way/83245285':sourceUrl(el)};
        mesh.userData.id=id;
        const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.86}));
        outline.position.y=mesh.position.y+.04;outline.visible=false;outline.renderOrder=10;buildings.add(outline);
        entries.set(id,{lm,mesh,outline,center,source:el,confidence:'context'});
        addLabel(name,center.x,height+3,center.z,()=>inspect(id));
      }
    }
    if(unnamed.length){const merged=new THREE.Mesh(mergeGeometries(unnamed),contextMat);merged.name='Additional mapped context footprints';merged.castShadow=merged.receiveShadow=true;buildings.add(merged);unnamed.forEach(g=>g.dispose());}
    else contextMat.dispose();
    for(const e of entries.values())if(e.source.type==='way'&&e.lm.height&&e.confidence!=='context'&&isRing(e.source))obstacles.push(ringPoints(e.source));
    const hasDetailedBridge=resolveEntrance('university-bridge',elements);
    if(hasDetailedBridge)obstacles.push(footbridgeRing(hasDetailedBridge.layout));
    const plan=publicRealmPlan(elements,hasDetailedBridge?customBridgeWays:new Set());
    const realm=addPublicRealm({roads,foliage,landscape},plan,surfaces,obstacles,elements);
    addBelowGradeOverlay(underground,plan);
    const lanes=realm.groundRoads.filter(r=>corridors.includes(r.e.tags.name)&&r.width>=5).map(r=>({...r,name:r.e.tags.name,lanes:Number(r.e.tags.lanes)||0,oneway:r.e.tags.oneway==='yes'||r.e.tags.junction==='roundabout'}));
    const others=realm.groundRoads.filter(r=>!corridors.includes(r.e.tags.name)||r.width<5);
    const paths=realm.surfacePaths;
    const pathCount=new Set(plan.routes.filter(r=>r.path).map(r=>r.e.id)).size,roadCount=new Set(plan.routes.filter(r=>!r.path).map(r=>r.e.id)).size;
    const seenRoads=new Set(plan.routes.map(r=>r.e.tags.name).filter(n=>corridors.includes(n)));
    for(const profile of Object.values(entranceProfiles)){
      const r=resolveEntrance(profile.id,elements);if(!r)continue;
      const isRoadFeature=profile.id==='university-bridge',parent=isRoadFeature?roads:buildings;
      const feature=addEntrance(parent,r,surfaces);if(!feature?.children.length)continue;
      feature.updateMatrixWorld(true);
      const bb=new THREE.Box3().setFromObject(feature),outline=new THREE.Box3Helper(bb,0xe8b754);
      outline.material.depthTest=false;outline.material.transparent=true;outline.material.opacity=.75;outline.visible=false;outline.renderOrder=10;parent.add(outline);
      const mesh=feature.children.find(o=>o.isMesh);
      entries.set(profile.id,{lm:profile,mesh,feature,outline,center:r.center,source:r.source,confidence:r.confidence,isRoadFeature});
      addLabel(profile.short,r.center.x,isRoadFeature?10.2:6.8,r.center.z,()=>inspect(profile.id),isRoadFeature);
    }
    for(const [name,{mid,height}] of realm.names)if(corridors.includes(name))addLabel(name==='University Way Round About'?'University Way roundabout':name,mid.x,height,mid.z,null);
    // Only mapped tree points are used. Their sizes and leaf details are stylized.
    const treePoints=elements.filter(e=>e.type==='node'&&e.tags?.natural==='tree'&&Number.isFinite(e.lon)&&Number.isFinite(e.lat)).map(e=>projectPoint(e.lon,e.lat));
    if(treePoints.length)addTrees(foliage,treePoints.filter(p=>!civilForecourt(p)&&!(hasDetailedBridge&&pointInPolygon(p,footbridgeRing(hasDetailedBridge.layout,1.2)))));
    // Royal palms visible in the university's photographs; positions read from them.
    buildPalms(foliage,[{x:-26.5,z:18.5,h:14},{x:-6.2,z:-35,h:14},{x:63.5,z:-7,h:15},{x:73,z:-9.5,h:11},...treePoints.filter(civilForecourt).map((p,i)=>({...p,h:4.6+i%3*.7}))]);
    // Additional canopies only within mapped woodland/tree rows, avoiding
    // existing mapped trees, mapped paths and building footprints.
    const woodland=[];
    for(const el of elements.filter(e=>e.tags?.natural==='wood'&&isRing(e))){
      const pts=ringPoints(el),xs=pts.map(p=>p.x),zs=pts.map(p=>p.z);
      for(let x=Math.min(...xs)+5;x<Math.max(...xs)&&woodland.length<120;x+=12)
        for(let z=Math.min(...zs)+5;z<Math.max(...zs)&&woodland.length<120;z+=12){
          const p={x,z};
          if(!pointInPolygon(p,pts)||treePoints.some(t=>Math.hypot(x-t.x,z-t.z)<6)||woodland.some(t=>Math.hypot(x-t.x,z-t.z)<8)||obstacles.some(o=>pointInPolygon(p,o))||[...paths,...realm.groundRoads].some(r=>distanceToRoute(p,r.route)<r.width/2+3))continue;
          woodland.push(p);
        }
    }
    for(const el of elements.filter(e=>e.tags?.natural==='tree_row')){
      const pts=wayPoints(el);
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.z-a.z);
        for(let t=3;t<d&&woodland.length<140;t+=9){
          const p={x:a.x+(b.x-a.x)*t/d,z:a.z+(b.z-a.z)*t/d};
          if(treePoints.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<5)||woodland.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<6)||obstacles.some(o=>pointInPolygon(p,o)))continue;
          woodland.push(p);
        }
      }
    }
    if(woodland.length)addTrees(foliage,woodland);
    const parking=elements.filter(e=>isRing(e)&&e.tags?.amenity==='parking').map(ringPoints);
    const wayRoute=id=>{const e=elements.find(e=>e.type==='way'&&e.id===id);return e?.geometry?.map(([lon,lat])=>projectPoint(lon,lat));},engineering=wayRoute(125687152);
    addFrontages(buildings,{police:wayRoute(1162006420),engineering,exit:wayRoute(918555361),road:wayRoute(73235524)},surfaces);
    enhanceTree(scene);
    // Some bays belong to moving cars; the rest hold cars that stay put.
    const drives=others.filter(r=>r.width<5||!corridors.includes(r.e.tags.name)).map(r=>({route:r.route,width:r.width,lanes:2,oneway:r.e.tags.oneway==='yes',service:true,speed:4.2}));
    const spots=parkingPlacements(parking,obstacles,[...lanes,...others,...paths]);
    traffic.setRoads([...lanes,...drives],70,{placements:spots,visitors:40});
    const bays=traffic.model.bays,kept=spots.filter(p=>!inTheWay(bays,p));
    addCampusLife(life,{roads:lanes,service:others,paths,parking,obstacles,parked:[...kept,...(engineering?lanesideParking(engineering,seededRandom(41)).filter(p=>!inTheWay(bays,p)):[])],bays});
    // Mapped footways carry the people; those under a road stay out of sight.
    const court=entries.get('court')?.center||{x:0,z:0},solid=p=>obstacles.some(o=>pointInPolygon(p,o)),fountain=entries.get('fountain')?.center;
    const groups=[[-14,8,4],[10,-12,3],[22,14,5],[-24,-16,3],[2,24,2],[-4,-26,4],[14,2,3],[-8,-8,5],[-30,4,3],[30,-4,2],[6,12,4],[-18,22,3],[18,-24,3],[-2,2,2],[26,24,4],[-32,-6,2]].map(([x,z,n])=>({x:court.x+x,z:court.z+z,n}));if(fountain)groups.push({x:fountain.x-7,z:fountain.z+6,n:3},{x:fountain.x+8,z:fountain.z+3,n:2},{x:fountain.x-3,z:fountain.z+10,n:4});
    // People also cut across the lawn of the Great Court.
    const lawn=[[[-36,-24],[-6,-4],[30,26]],[[-34,24],[4,2],[34,-22]],[[-38,0],[0,6],[38,2]]].map(l=>({width:2.6,route:l.map(([x,z])=>({x:court.x+x,z:court.z+z}))}));
    const drive=[...lanes,...others];
    const deck=hasDetailedBridge?[footbridgeWalk(hasDetailedBridge.layout)]:[];
    traffic.setPeople([...deck,...lawn.filter(l=>!l.route.some(solid)),...paths.filter(r=>r.e.tags.highway!=='steps').map(r=>({route:r.route,width:r.width}))],860,{camera,focus:{x:court.x,z:court.z,r:230,weight:5},gatherings:groups.filter(p=>!solid(p)),blocked:solid,onRoad:p=>drive.some(r=>distanceToRoute(p,r.route)<r.width/2)});
    $('.campus-source').textContent='OSM snapshot · '+spatialSnapshot.metadata.extracted;
    $('.campus-source').dataset.mode='snapshot';
    $('.campus-confidence').textContent=`${mapped} mapped landmark outlines, ${inferred} unnamed candidate outlines, ${points} mapped fountain point (identity inferred). ${contextCount} context outlines/parts, ${seenRoads.size}/${corridors.length} named corridors, ${roadCount} mapped road ways, ${pathCount} pedestrian ways, ${plan.benches.length} mapped seats, ${plan.hedges.length} hedges, ${plan.roofs.length} roof/carport outlines, ${plan.barriers.length} kerb/fence/wall ways and ${treePoints.length} mapped trees. Below-grade paths are not drawn at street level. Road widths, deck heights, furniture dimensions and undocumented façades are estimates. Gate is driveway-anchored (inferred); pedestrian bridge follows the mapped route. Offline snapshot; no live map request required.`;
    renderer.shadowMap.needsUpdate=true;if(selected)inspect(selected);requestDraw();
  }
  function pick(e){
    const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;
    pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);
    return ray.intersectObjects([...entries.values()].filter(e=>!e.isRoadFeature||roads.visible).flatMap(e=>e.feature&&!scienceProfiles[e.lm.id]&&!architecture[e.lm.id]?(e.lm.kind==='entrance'?[e.feature]:[e.mesh,e.feature]):[e.mesh]),true)[0]?.object.userData.id||null;
  }
  // What the pointer rests on, so zooming heads for a wall or roof and not the ground behind it.
  function solidPoint(caster){return caster.intersectObjects([...entries.values()].filter(e=>e.lm.height).map(e=>e.mesh),false)[0]?.point;}
  let start=null;
  renderer.domElement.addEventListener('pointerdown',e=>{if(!interior.active)start=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{if(start&&e.button===0&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<6)inspect(pick(e));start=null;});
  renderer.domElement.addEventListener('pointermove',e=>{if(e.buttons||interior.active)return;const id=pick(e);if(id!==hovered){hovered=id;renderer.domElement.style.cursor=id?'pointer':'grab';paintHighlights();}});
  renderer.domElement.addEventListener('pointerleave',()=>{hovered=null;start=null;paintHighlights();});
  host.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{if(el.dataset.layer==='labels')labelVisible=el.checked;else {({roads,foliage,life,underground})[el.dataset.layer].visible=el.checked;traffic.setVisible(roads.visible&&life.visible);view.invalidate();}requestDraw();});
  function lighting(i){
    // East is +X, so the morning sun is on +X and the evening sun on -X.
    const states=[
      ['Morning',[.84,.50,-.14],0xffd9a8,4.0,[.70,.81,1],2.0,{turbidity:4.2,rayleigh:1.7,mie:.004},0xc3cdd2,.66],
      ['Midday',[.40,.86,-.24],0xfff1dc,4.4,[.74,.85,1],2.3,{turbidity:2.8,rayleigh:1.35,mie:.003},0xbccad3,.62],
      ['Golden Hour',[-.93,.27,-.12],0xffb272,4.4,[.74,.79,.96],1.7,{turbidity:5.5,rayleigh:2.1,mie:.005},0xd0c0ae,.74]];
    const [name,dir,color,intensity,skyTone,skyIntensity,atmosphere,haze,exposure]=states[i];
    const direction=new THREE.Vector3(...dir).normalize();
    const horizon=skyKit.update(direction,atmosphere);scene.environmentIntensity=[.42,.40,.42][i];if(horizon)scene.fog.color.copy(horizon);else scene.fog.color.set(haze);
    ambient.color.setRGB(...skyTone);ambient.groundColor.set(0x8c7a5c);ambient.intensity=[1.45,1.75,1.2][i];
    view.setDaylight({direction,color:new THREE.Color(color),intensity,sky:new THREE.Color(...skyTone),skyIntensity});
    traffic.setLighting(scene,ambient,{direction,color,intensity});
    renderer.toneMappingExposure=exposure;$('.campus-time').textContent=name;view.invalidate();requestDraw();
  }
  traffic.bindToggle($('.campus-traffic'));
  $('.campus-light').oninput=e=>lighting(Number(e.target.value));
  $('.clean-toggle').onclick=e=>{const on=host.classList.toggle('clean-view');e.currentTarget.textContent=on?'Show panels':'Hide panels';e.currentTarget.setAttribute('aria-pressed',String(on));requestDraw();};
  const shell=host.firstElementChild,home=()=>{inspect(null);jump(presets[0]);};
  createPanels(shell,()=>requestDraw());const hud=createEarthHud(shell,viewport,controls,{home,unproject:(x,z)=>projection.unproject(x,z)});
  build();lighting(1);jump(presets[0],false);
  if(import.meta.env?.DEV)globalThis.twin={controls,camera,traffic,view,scene,THREE};
  return {goTo,places:()=>[...entries.values()].map(({lm})=>({id:lm.id,name:lm.name,short:lm.short})),setActive(value){active=value;view.setEnabled(value&&!interior.active);if(value){resize();hud.refresh();traffic.run();}else controls.stop();}};
}
