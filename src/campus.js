import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { landmarks, corridors, presets } from './campus-data.js';

import { createCampusMaterials, createDaylight, decorateBuilding, addTrees, addRoadMarkings, addCourtPlanting } from './campus-visuals.js';
import { addCampusRoof, roofProfiles } from './campus-roofs.js';
import { addFountain, fountainReference } from './campus-fountain.js';
import { addScienceBuilding, scienceProfiles } from './campus-science.js';
import { spatialSnapshot, projectPoint, resolveLandmark, isRing, ringPoints, polygonCentroid, sourceUrl, sourceHeight, roadWidth, clippedRoutes, contextBuildings } from './campus-spatial.js';
function polygon(points,height){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  return (height?new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1}):new THREE.ShapeGeometry(shape)).rotateX(-Math.PI/2);
}
function oval(center,size){return Array.from({length:48},(_,i)=>({x:center.x+size[0]*.5*Math.cos(i*Math.PI/24),z:center.z+size[1]*.5*Math.sin(i*Math.PI/24)}));}
// Aggregate road segments by material to keep the complete mapped network
// affordable on a mobile GPU. Each source carriageway is rendered separately.
function ribbonGeometries(points,width,y=.14){
  const geometries=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.1)continue;
    const geometry=new THREE.BoxGeometry(width,.075,len+.09),uv=geometry.attributes.uv;
    for(let k=8;k<16;k++)uv.setXY(k,uv.getX(k)*width,uv.getY(k)*len);
    geometry.rotateY(Math.atan2(dx,dz));geometry.translate((a.x+b.x)/2,y,(a.z+b.z)/2);geometries.push(geometry);
  }
  return geometries;
}
function addMergedRoads(group,geometries,mat){
  if(!geometries.length){mat.dispose();return;}
  const mesh=new THREE.Mesh(mergeGeometries(geometries),mat);mesh.receiveShadow=true;group.add(mesh);
  geometries.forEach(g=>g.dispose());
}
function clearGroup(group){
  const geometries=new Set(),materials=new Set();
  group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
export function createCampus(host){
  host.innerHTML=`<div class="app-shell campus-shell">
    <div class="viewport campus-viewport" aria-label="Interactive 3D campus model"></div>
    <header class="topbar glass-panel"><div class="brand-block"><div class="eyebrow">NAIROBI DIGITAL TWIN · CAMPUS</div><h1>UoN Main Campus</h1></div><div class="top-actions"><span class="pill campus-source" role="status">OSM map snapshot · loading</span></div></header>
    <aside class="phase-panel glass-panel campus-landmarks"><div class="panel-title">Explore landmarks</div><div class="camera-list campus-list"></div><div class="separator"></div><div class="campus-note">Select a landmark or click its 3D model. Drag to orbit, right-drag to pan, scroll or pinch to zoom.</div></aside>
    <aside class="control-panel glass-panel campus-controls"><div class="panel-title">Camera presets</div><div class="camera-list campus-presets"></div><div class="separator"></div><div class="panel-title">Layers</div>
      <label class="toggle-row"><input type="checkbox" data-layer="labels" checked> Landmark labels</label>
      <label class="toggle-row"><input type="checkbox" data-layer="roads" checked> Roads &amp; paths</label>
      <label class="toggle-row"><input type="checkbox" data-layer="foliage" checked> Foliage</label>
      <div class="separator"></div><div class="panel-title">Lighting</div><label class="control-row"><span>Time of day <strong class="campus-time">Midday</strong></span><input aria-label="Campus lighting time" type="range" min="0" max="2" step="1" value="1" class="campus-light"></label>
      <div class="campus-note">Morning · Midday · Golden Hour</div><div class="separator"></div><div class="panel-title">Data confidence</div><div class="campus-note campus-confidence">Loading reviewed OpenStreetMap geometry.</div><p class="campus-note">Mapped outlines and source IDs are retained offline. Building identity and heights are graded separately from map position. <a href="https://www.openstreetmap.org/#map=17/-1.2791/36.8148" target="_blank" rel="noopener noreferrer">Compare on OpenStreetMap</a>.</p>
    </aside>
    <section class="inspector glass-panel hidden campus-inspector" aria-live="polite"><button class="inspector-close" aria-label="Close landmark details">×</button><div class="eyebrow">LANDMARK INSPECTOR</div><h2></h2><div class="inspector-grid"></div><p></p><div class="campus-links"></div></section>
    <button class="mobile-controls campus-mobile" aria-expanded="false">Controls</button>
    <footer class="footer-note">Campus reference model · WGS84 to UTM 37S · © OpenStreetMap contributors · snapshot 2026-12-28 · ODbL 1.0.</footer>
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
  const scene=new THREE.Scene(),surfaces=createCampusMaterials();
  createDaylight(renderer,scene);
  const camera=new THREE.PerspectiveCamera(49,1,3,3000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.maxDistance=1200;controls.minDistance=12;controls.maxPolarAngle=Math.PI*.48;
  const ambient=new THREE.HemisphereLight(0xd8eaff,0xa59b79,1.0);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xfff4df,3);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-540,right:540,top:410,bottom:-410,near:1,far:1200});sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00035;sun.shadow.normalBias=.25;sun.shadow.radius=2;sun.target.position.set(-210,0,-90);scene.add(sun,sun.target);
  const base=new THREE.Mesh(new THREE.PlaneGeometry(3500,3500),surfaces.base('surround'));const groundUV=base.geometry.attributes.uv;for(let i=0;i<groundUV.count;i++)groundUV.setXY(i,groundUV.getX(i)*3500,groundUV.getY(i)*3500);groundUV.needsUpdate=true;base.rotation.x=-Math.PI/2;base.position.set(-100,-.06,0);base.receiveShadow=true;base.renderOrder=-30;scene.add(base);
  const buildings=new THREE.Group(),roads=new THREE.Group(),foliage=new THREE.Group(),landscape=new THREE.Group();scene.add(landscape,buildings,roads,foliage);
  const labelPane=document.createElement('div');labelPane.className='campus-labels';viewport.append(labelPane);
  const entries=new Map(),labels=[],listButtons=new Map();
  let active=false,pending=false,selected=null,hovered=null,labelVisible=true;
  const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),vec=new THREE.Vector3();
  function addLabel(name,x,y,z,click){
    const el=document.createElement(click?'button':'span');el.className='campus-label'+(click?'':' road-label');el.textContent=name;if(click)el.onclick=click;labelPane.append(el);labels.push({el,x,y,z,road:!click});
  }
  function draw(){
    pending=false;if(!active)return;
    renderer.render(scene,camera);
    const w=viewport.clientWidth,h=viewport.clientHeight;
    const occupied=[];
    for(const l of labels){
      vec.set(l.x,l.y,l.z).project(camera);
      const visible=labelVisible&&(!l.road||roads.visible)&&vec.z>=-1&&vec.z<=1&&Math.abs(vec.x)<.98&&Math.abs(vec.y)<.98;
      l.el.hidden=!visible;
      if(visible){
        l.el.style.transform=`translate(${(vec.x+1)*w/2}px,${(1-vec.y)*h/2}px) translate(-50%,-50%)`;
        // Landmark labels are registered before road labels. At small viewports,
        // hide collisions instead of obscuring other labels; the list stays accessible.
        const r=l.el.getBoundingClientRect();
        const collision=occupied.some(p=>r.left<p.right+3&&r.right>p.left-3&&r.top<p.bottom+3&&r.bottom>p.top-3);
        if(collision)l.el.hidden=true;else occupied.push(r);
      }
    }
  }
  function requestDraw(){if(active&&!pending){pending=true;requestAnimationFrame(draw);}}
  function resize(){if(!active)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(49/2))*Math.max(1,1.45/camera.aspect)));camera.updateProjectionMatrix();renderer.setSize(w,h,false);requestDraw();}
  window.addEventListener('resize',resize);controls.addEventListener('change',requestDraw);
  function paintHighlights(){
    for(const [id,e] of entries){if(e.outline)e.outline.visible=id===selected||id===hovered;e.mesh.material.emissive.set(id===selected?0x916900:id===hovered?0x554500:0x000000);e.mesh.material.emissiveIntensity=.48;listButtons.get(id)?.classList.toggle('active',id===selected);}
    requestDraw();
  }
  const inspector=$('.campus-inspector');
  function inspect(id){
    selected=id;paintHighlights();
    if(!id||!entries.has(id)){inspector.classList.add('hidden');return;}
    const e=entries.get(id),lm=e.lm,roof=roofProfiles[id],science=scienceProfiles[id];
    inspector.querySelector('h2').textContent=lm.name;
    const grid=inspector.querySelector('.inspector-grid');grid.replaceChildren();
    const confidence={mapped:'Named OSM outline', 'mapped-part':'Mapped tower part · relation 19280751','inferred-identity':'Mapped outline · identity inferred','inferred-point':'Mapped fountain point · identity inferred',context:'Mapped context outline'}[e.confidence]||'Mapped outline';
    for(const [k,v] of [['Primary use',lm.fn],['Era / context',lm.era],['Location',confidence],['Map source',e.source.type+' '+e.source.id+' · snapshot '+spatialSnapshot.metadata.extracted],['Footprint',e.source.type==='way'?'Mapped outline':'Point only · basin shape illustrative'],['Height',lm.heightLabel||(lm.height?lm.id==='towers'?'66 m · OSM reported':lm.id==='library'?'20 m · OSM reported':'Estimated · not measured':lm.kind==='fountain'?'Sculpture · unmeasured':'Landscape')],...(science?[['Architecture',science.architecture],...(science.artwork?[['Artwork',science.artwork]]:[]),['Model confidence',science.confidence]]:[]),...(roof?[['Roof form',roof.label],['Roof confidence',roof.confidence]]:lm.kind==='fountain'?[['Replica fidelity',fountainReference.confidence]]:[])]){
      const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;grid.append(a,b);
    }
    inspector.querySelector('p').textContent=lm.notes;
    const links=inspector.querySelector('.campus-links');links.replaceChildren();
    for(const [label,url] of [['Landmark reference',lm.source],['Location reference',lm.locationSource],...(science?[['Exterior photograph',science.visual],['Architectural detail reference',science.detail],...(science.artworkReference?[['Artwork photograph',science.artworkReference]]:[])]:[]),...(roof?[['Roof reference',roof.source]]:lm.kind==='fountain'?[['Fountain photo',fountainReference.visual]]:[]),['Source geometry',sourceUrl(e.source)]]){
      const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
    }
    inspector.classList.remove('hidden');
  }
  inspector.querySelector('button').onclick=()=>inspect(null);
  function jump(p){
    const center=entries.get(p.target)?.center||{x:-235,z:-105};
    const t={x:center.x+(p.targetOffset?.[0]??0),z:center.z+(p.targetOffset?.[1]??0)};
    const y=p.y??(p.target==='towers'?30:4);controls.target.set(t.x,y,t.z);
    camera.position.set(t.x+p.offset[0],y+p.offset[1],t.z+p.offset[2]);controls.update();requestDraw();
  }
  for(const p of presets){const b=document.createElement('button');b.className='camera-button';b.textContent=p.name;b.onclick=()=>jump(p);$('.campus-presets').append(b);}
  for(const lm of landmarks){const b=document.createElement('button');b.className='camera-button';b.textContent=lm.name;b.onclick=()=>{inspect(lm.id);jump(lm.id==='fountain'?presets.find(p=>p.target==='fountain'):scienceProfiles[lm.id]?{target:lm.id,...scienceProfiles[lm.id].view}:{target:lm.id,offset:[100,95,110]});};$('.campus-list').append(b);listButtons.set(lm.id,b);}
  function build(elements=spatialSnapshot.elements){
    clearGroup(buildings);clearGroup(roads);clearGroup(foliage);clearGroup(landscape);entries.clear();labels.length=0;labelPane.replaceChildren();
    const landmarkIds=new Set(landmarks.flatMap(l=>l.ways));
    // Ground surfaces are rendered below building and road geometry. The
    // mapped sports grounds lie under, not instead of, Chancellor's Court.
    for(const el of elements){
      if(!isRing(el)||landmarkIds.has(el.id))continue;
      const t=el.tags||{},isGreen=t.landuse==='grass'||['garden','park','pitch','sports_centre'].includes(t.leisure),isParking=t.amenity==='parking';
      if(!isGreen&&!isParking)continue;
      const mesh=new THREE.Mesh(polygon(ringPoints(el),0),surfaces.base(isGreen?'grass':'pavers'));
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
      }else if(lm.height){addCampusRoof(buildings,pts,lm,surfaces);decorateBuilding(buildings,pts,lm,surfaces);}
      if(lm.kind==='fountain')feature=addFountain(buildings,center,surfaces);
      else if(lm.id==='court')addCourtPlanting(foliage,pts);
      const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.86}));
      outline.position.y=mesh.position.y+.04;outline.visible=false;outline.renderOrder=10;buildings.add(outline);
      entries.set(lm.id,{lm,mesh,outline,center,feature,source,confidence});
      if(confidence==='inferred-identity')inferred++;else if(confidence==='inferred-point')points++;else mapped++;
      addLabel(lm.short,center.x,lm.height+(lm.kind==='fountain'?5.3:lm.height?5:4),center.z,()=>inspect(lm.id));
    }
    const contextLabels=new Set([79418625,1547921388,79418234,248965456,244282966,125224209,248966938,1408833838]);
    const contextMat=surfaces.base('stone',{color:0xc2bdb0});
    let contextCount=0;
    for(const el of contextBuildings(elements,landmarks)){
      const pts=ringPoints(el),center=polygonCentroid(pts),t=el.tags||{};
      const {height,description}=sourceHeight(el);
      const isRoof=t.building==='roof',name=el.id===1408833838?'UoN Towers podium':t.name;
      // Covered walkways and pavilion source polygons are elevated shallow
      // slabs, not solid walls. Their elevations remain illustrative.
      const geo=polygon(pts,isRoof?.28:height),named=contextLabels.has(el.id)&&name;
      const mesh=new THREE.Mesh(geo,named?contextMat.clone():contextMat);
      mesh.position.y=isRoof?height:.20;mesh.castShadow=true;mesh.receiveShadow=true;buildings.add(mesh);contextCount++;
      if(el.id===1408833838)decorateBuilding(buildings,pts,{id:'podium',kind:'academic',height},surfaces);
      if(named){
        const id='osm-'+el.id,lm={id,name,short:name,fn:el.id===1408833838?'Lower tower podium':t.amenity==='restaurant'?'Catering':t.building==='roof'?'Covered pavilion':'Mapped building context',era:'OpenStreetMap snapshot',notes:'Mapped context footprint. Building height and architectural details are illustrative unless a height is explicitly mapped.',height,heightLabel:description,kind:'context',source:sourceUrl(el),locationSource:sourceUrl(el)};
        mesh.userData.id=id;
        const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.86}));
        outline.position.y=mesh.position.y+.04;outline.visible=false;outline.renderOrder=10;buildings.add(outline);
        entries.set(id,{lm,mesh,outline,center,source:el,confidence:'context'});
        addLabel(name,center.x,height+3,center.z,()=>inspect(id));
      }
    }
    if(!contextCount)contextMat.dispose();
    // Each OSM carriageway uses its own centerline and tagged lane count. No
    // schematic lines are substituted, and dual carriageways are not doubled.
    const pavement=[],asphalt=[],labelsByRoad=new Map(),seenRoads=new Set();
    let pathCount=0,roadCount=0;
    for(const el of elements){
      const t=el.tags||{};
      if(el.type!=='way'||!t.highway||!el.geometry||el.geometry.length<2)continue;
      const path=['footway','pedestrian','path','steps'].includes(t.highway),width=roadWidth(el);
      const routes=clippedRoutes(el.geometry);
      if(!routes.length)continue;
      if(path)pathCount++;else roadCount++;
      if(corridors.includes(t.name))seenRoads.add(t.name);
      for(const route of routes){
        const height=t.bridge==='yes'?3.8:path?.17:.115;
        const target=path?pavement:asphalt;
        target.push(...ribbonGeometries(route,width,height));
        if(!path&&corridors.includes(t.name)&&t.bridge!=='yes'&&width>=6) addRoadMarkings(roads,route,width);
        if(corridors.includes(t.name)){
          const len=route.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-route[i].x,p.z-route[i].z),0);
          const old=labelsByRoad.get(t.name);
          if(!old||len>old.len)labelsByRoad.set(t.name,{len,mid:route[Math.floor(route.length/2)]});
        }
      }
    }
    addMergedRoads(roads,pavement,surfaces.base('pavers'));
    addMergedRoads(roads,asphalt,surfaces.base('asphalt'));
    for(const [name,{mid}] of labelsByRoad)addLabel(name,mid.x,2,mid.z,null);
    // Only mapped tree points are used. Their sizes and leaf details are stylized.
    const treePoints=elements.filter(e=>e.type==='node'&&e.tags?.natural==='tree'&&Number.isFinite(e.lon)&&Number.isFinite(e.lat)).map(e=>projectPoint(e.lon,e.lat));
    if(treePoints.length)addTrees(foliage,treePoints);
    $('.campus-source').textContent='OSM snapshot · '+spatialSnapshot.metadata.extracted;
    $('.campus-source').dataset.mode='snapshot';
    $('.campus-confidence').textContent=`${mapped} mapped landmark outlines, ${inferred} unnamed candidate outlines, ${points} mapped fountain point (identity inferred). ${contextCount} additional context footprints, ${seenRoads.size}/${corridors.length} named corridors, ${pathCount} mapped pedestrian ways, ${treePoints.length} mapped trees. Dimensions, road widths and sculpture orientation remain estimates. Offline snapshot; no live map request required.`;
    renderer.shadowMap.needsUpdate=true;if(selected)inspect(selected);requestDraw();
  }
  function pick(e){
    const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;
    pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);
    return ray.intersectObjects([...entries.values()].flatMap(e=>e.feature&&!scienceProfiles[e.lm.id]?[e.mesh,e.feature]:[e.mesh]),true)[0]?.object.userData.id||null;
  }
  let start=null;
  renderer.domElement.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{if(start&&e.button===0&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<6)inspect(pick(e));start=null;});
  renderer.domElement.addEventListener('pointermove',e=>{if(e.buttons)return;const id=pick(e);if(id!==hovered){hovered=id;renderer.domElement.style.cursor=id?'pointer':'grab';paintHighlights();}});
  renderer.domElement.addEventListener('pointerleave',()=>{hovered=null;start=null;paintHighlights();});
  host.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{if(el.dataset.layer==='labels')labelVisible=el.checked;else {if(el.dataset.layer==='roads')roads.visible=el.checked;else foliage.visible=el.checked;renderer.shadowMap.needsUpdate=true;}requestDraw();});
  function lighting(i){
    const states=[['Morning',-300,170,-170,0xffe1af,2.6],['Midday',120,360,-110,0xfff4df,2.7],['Golden Hour',260,95,180,0xffb571,3.4]];
    const [name,x,y,z,color,intensity]=states[i];sun.position.set(x,y,z);sun.color.set(color);sun.intensity=intensity;ambient.intensity=[.85,1,.55][i];scene.backgroundIntensity=[.86,1,.68][i];scene.environmentIntensity=[.62,.72,.49][i];renderer.toneMappingExposure=[.96,.94,.91][i];$('.campus-time').textContent=name;renderer.shadowMap.needsUpdate=true;requestDraw();
  }
  $('.campus-light').oninput=e=>lighting(Number(e.target.value));
  $('.campus-mobile').onclick=()=>{const open=$('.campus-controls').classList.toggle('mobile-open');$('.campus-mobile').setAttribute('aria-expanded',String(open));};
  build();lighting(1);jump(presets[0]);
  return {setActive(value){active=value;if(value)resize();}};
}
