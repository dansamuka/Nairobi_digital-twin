import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createProjection, polygonAreaXZ } from './geo.js';
import { campusOrigin, landmarks, corridors, campusBbox, presets } from './campus-data.js';

import { createCampusMaterials, createDaylight, decorateBuilding, addTrees, addRoadMarkings, addCourtPlanting } from './campus-visuals.js';
import { addCampusRoof, roofProfiles } from './campus-roofs.js';
import { addFountain, fountainReference } from './campus-fountain.js';
const project=createProjection(campusOrigin);
const point=(lon,lat)=>project.project(lon,lat);
const coords=el=>(el?.geometry||[]).map(p=>point(p.lon,p.lat));
function polygon(points,height){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  return (height?new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1}):new THREE.ShapeGeometry(shape)).rotateX(-Math.PI/2);
}
function closedPolygon(el){
  const g=el?.geometry;
  return g?.length>=4&&g.every(p=>Number.isFinite(p.lon)&&Number.isFinite(p.lat))&&g[0].lon===g.at(-1).lon&&g[0].lat===g.at(-1).lat&&polygonAreaXZ(coords(el))>5;
}
function rect(center,size){
  const [w,d]=size;return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>({x:center.x+x,z:center.z+z}));
}
function oval(center,size){return Array.from({length:48},(_,i)=>({x:center.x+size[0]*.5*Math.cos(i*Math.PI/24),z:center.z+size[1]*.5*Math.sin(i*Math.PI/24)}));}
function ribbon(points,width,mat,y=.14){
  const group=new THREE.Group();
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.1)continue;
    const geometry=new THREE.BoxGeometry(width,.10,len+.15),uv=geometry.attributes.uv;
    // Box top spans its local x and z; tile textures in world-scale metres.
    for(let k=8;k<16;k++)uv.setXY(k,uv.getX(k)*width,uv.getY(k)*len);
    const m=new THREE.Mesh(geometry,mat);
    m.position.set((a.x+b.x)/2,y,(a.z+b.z)/2);m.rotation.y=Math.atan2(dx,dz);m.receiveShadow=true;group.add(m);
  }
  return group;
}
function clearGroup(group){
  const geometries=new Set(),materials=new Set();
  group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
async function loadOSM(){
  const b=campusBbox.join(',');
  const q=`[out:json][timeout:12];(way["building"](${b});way["highway"](${b});way["name"](${b});way["landuse"="grass"](${b});node["natural"="tree"](${b});nwr["amenity"="fountain"](${b}););out tags geom;`;
  for(const url of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
    try{
      const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(q),signal:controller.signal});
      if(!r.ok)continue;
      const data=await r.json();if(Array.isArray(data.elements)&&data.elements.length)return data.elements;
    }catch{/* fall back visibly; a network failure is expected on some connections */}
    finally{clearTimeout(timer);}
  }
  return [];
}

export function createCampus(host){
  host.innerHTML=`<div class="app-shell campus-shell">
    <div class="viewport campus-viewport" aria-label="Interactive 3D campus model"></div>
    <header class="topbar glass-panel"><div class="brand-block"><div class="eyebrow">NAIROBI DIGITAL TWIN · CAMPUS</div><h1>UoN Main Campus</h1></div><div class="top-actions"><span class="pill campus-source" role="status">Reference massing · checking OSM</span></div></header>
    <aside class="phase-panel glass-panel campus-landmarks"><div class="panel-title">Explore landmarks</div><div class="camera-list campus-list"></div><div class="separator"></div><div class="campus-note">Select a landmark or click its 3D model. Drag to orbit, right-drag to pan, scroll or pinch to zoom.</div></aside>
    <aside class="control-panel glass-panel campus-controls"><div class="panel-title">Camera presets</div><div class="camera-list campus-presets"></div><div class="separator"></div><div class="panel-title">Layers</div>
      <label class="toggle-row"><input type="checkbox" data-layer="labels" checked> Landmark labels</label>
      <label class="toggle-row"><input type="checkbox" data-layer="roads" checked> Roads &amp; paths</label>
      <label class="toggle-row"><input type="checkbox" data-layer="foliage" checked> Foliage</label>
      <div class="separator"></div><div class="panel-title">Lighting</div><label class="control-row"><span>Time of day <strong class="campus-time">Midday</strong></span><input aria-label="Campus lighting time" type="range" min="0" max="2" step="1" value="1" class="campus-light"></label>
      <div class="campus-note">Morning · Midday · Golden Hour</div><div class="separator"></div><div class="panel-title">Data confidence</div><div class="campus-note campus-confidence">Reference points and map-inferred placements; all fallback footprints, roads, planting and façades are approximate.</div><p class="campus-note">OSM footprint availability is shown on each landmark. Photo-referenced architecture · procedural details, not surveyed dimensions.</p>
    </aside>
    <section class="inspector glass-panel hidden campus-inspector" aria-live="polite"><button class="inspector-close" aria-label="Close landmark details">×</button><div class="eyebrow">LANDMARK INSPECTOR</div><h2></h2><div class="inspector-grid"></div><p></p><div class="campus-links"></div></section>
    <button class="mobile-controls campus-mobile" aria-expanded="false">Controls</button>
    <footer class="footer-note">Campus reference model · WGS84 to UTM 37S · © OpenStreetMap contributors (ODbL) where live geometry is shown.</footer>
  </div>`;
  const $=q=>host.querySelector(q), viewport=$('.campus-viewport');
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
  viewport.appendChild(renderer.domElement);
  const scene=new THREE.Scene(),surfaces=createCampusMaterials();
  createDaylight(renderer,scene);
  const camera=new THREE.PerspectiveCamera(49,1,.5,3000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.maxDistance=1200;controls.minDistance=12;controls.maxPolarAngle=Math.PI*.48;
  const ambient=new THREE.HemisphereLight(0xd8eaff,0xa59b79,1.0);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xfff4df,3);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-400,right:400,top:350,bottom:-350,near:1,far:1200});sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00035;sun.shadow.normalBias=.25;sun.shadow.radius=2;sun.target.position.set(-80,0,0);scene.add(sun,sun.target);
  const base=new THREE.Mesh(new THREE.PlaneGeometry(3500,3500),surfaces.base('surround'));const groundUV=base.geometry.attributes.uv;for(let i=0;i<groundUV.count;i++)groundUV.setXY(i,groundUV.getX(i)*3500,groundUV.getY(i)*3500);groundUV.needsUpdate=true;base.rotation.x=-Math.PI/2;base.position.set(-100,-.06,0);base.receiveShadow=true;scene.add(base);
  const buildings=new THREE.Group(),roads=new THREE.Group(),foliage=new THREE.Group();scene.add(buildings,roads,foliage);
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
    const e=entries.get(id),lm=e.lm,roof=roofProfiles[id];
    inspector.querySelector('h2').textContent=lm.name;
    const grid=inspector.querySelector('.inspector-grid');grid.replaceChildren();
    for(const [k,v] of [['Primary use',lm.fn],['Era / context',lm.era],['Location',e.sourced?'OSM mapped polygon':e.locationMapped?'OSM named fountain point':lm.approx?'Map-inferred · approximate':'Mapped reference point'],['Footprint',e.sourced?'OSM way '+e.way:'Illustrative massing'],['Height',lm.height?lm.id==='towers'?'66 m · OSM reference':'Stylized · not measured':lm.kind==='fountain'?'Sculpture · unmeasured':'Landscape'],...(roof?[['Roof form',roof.label],['Roof confidence',roof.confidence]]:lm.kind==='fountain'?[['Replica fidelity',fountainReference.confidence]]:[])]){
      const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;grid.append(a,b);
    }
    inspector.querySelector('p').textContent=lm.notes;
    const links=inspector.querySelector('.campus-links');links.replaceChildren();
    for(const [label,url] of [['Landmark reference',lm.source],['Location reference',lm.locationSource],...(roof?[['Roof reference',roof.source]]:lm.kind==='fountain'?[['Fountain photo',fountainReference.visual]]:[]),...(e.sourced?[['OSM footprint','https://www.openstreetmap.org/way/'+e.way]]:[])]){
      const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
    }
    inspector.classList.remove('hidden');
  }
  inspector.querySelector('button').onclick=()=>inspect(null);
  function jump(p){
    const t=entries.get(p.target)?.center||{x:-95,z:0};
    const y=p.y??(p.target==='towers'?30:4);controls.target.set(t.x,y,t.z);
    camera.position.set(t.x+p.offset[0],y+p.offset[1],t.z+p.offset[2]);controls.update();requestDraw();
  }
  for(const p of presets){const b=document.createElement('button');b.className='camera-button';b.textContent=p.name;b.onclick=()=>jump(p);$('.campus-presets').append(b);}
  for(const lm of landmarks){const b=document.createElement('button');b.className='camera-button';b.textContent=lm.name;b.onclick=()=>{inspect(lm.id);jump(lm.id==='fountain'?presets.find(p=>p.target==='fountain'):{target:lm.id,offset:[100,95,110]});};$('.campus-list').append(b);listButtons.set(lm.id,b);}
  function build(elements=[]){
    clearGroup(buildings);clearGroup(roads);clearGroup(foliage);entries.clear();labels.length=0;labelPane.replaceChildren();
    const wayMap=new Map(elements.filter(e=>e.type==='way').map(e=>[e.id,e]));
    let matched=0;
    for(const lm of landmarks){
      const el=lm.ways.map(id=>wayMap.get(id)).find(closedPolygon)||elements.find(e=>e.type==='way'&&lm.match?.test(e.tags?.name||'')&&closedPolygon(e));
      const fountainNode=lm.kind==='fountain'?elements.find(e=>e.type==='node'&&e.tags?.amenity==='fountain'&&lm.match.test(e.tags?.name||'')&&Number.isFinite(e.lat)&&Number.isFinite(e.lon)):null;
      const anchor=fountainNode?point(fountainNode.lon,fountainNode.lat):point(lm.lon,lm.lat),pts=el?coords(el).slice(0,-1):lm.kind==='fountain'?oval(anchor,[lm.size[0]+1,lm.size[1]+1]):rect(anchor,lm.size);
      const center=el?{x:pts.reduce((s,p)=>s+p.x,0)/pts.length,z:pts.reduce((s,p)=>s+p.z,0)/pts.length}:anchor;
      const geo=polygon(pts,lm.height);
      const mesh=new THREE.Mesh(geo,lm.kind==='fountain'?surfaces.base('pavers'):surfaces.building(lm));
      mesh.position.y=lm.height ? .20 : .09;mesh.castShadow=!!lm.height;mesh.receiveShadow=true;mesh.userData.id=lm.id;buildings.add(mesh);
      // Selectable source footprint is preserved; all detail is interpretive.
      if(lm.height){
        addCampusRoof(buildings,pts,lm,surfaces);
        decorateBuilding(buildings,pts,lm,surfaces);
      }
      let feature=null;
      if(lm.kind==='fountain')feature=addFountain(buildings,center,surfaces);
      else if(lm.id==='court'){roads.add(ribbon([...pts,pts[0]],2.2,surfaces.base('pavers'),.12));addCourtPlanting(foliage,pts);}
      const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8b754,depthTest:false,transparent:true,opacity:.86}));
      outline.position.y=mesh.position.y+.04;outline.visible=false;outline.renderOrder=10;buildings.add(outline);
      entries.set(lm.id,{lm,mesh,outline,center,feature,sourced:!!el,locationMapped:!!fountainNode,way:el?.id});if(el)matched++;
      addLabel(lm.short,center.x,lm.height+(lm.kind==='fountain'?5.3:lm.height?5:4),center.z,()=>inspect(lm.id));
    }
    // Secondary context is only added from mapped building polygons. Keep the
    // academic landmarks visually dominant and avoid overlapping their proxies.
    const usedWays=new Set([...entries.values()].map(e=>e.way).filter(Boolean));
    const contextMat=surfaces.base('stone',{color:0xc2bdb0});
    let contextCount=0;
    for(const el of elements){
      if(contextCount>=100||el.type!=='way'||!el.tags?.building||usedWays.has(el.id)||!closedPolygon(el))continue;
      const pts=coords(el).slice(0,-1),area=polygonAreaXZ(pts);
      const x=pts.reduce((s,p)=>s+p.x,0)/pts.length,z=pts.reduce((s,p)=>s+p.z,0)/pts.length;
      if(area<25||area>10000||x < -480||x>230||Math.abs(z)>220)continue;
      if([...entries.values()].some(e=>Math.abs(e.center.x-x)<e.lm.size[0]/2+12&&Math.abs(e.center.z-z)<e.lm.size[1]/2+12))continue;
      const levels=Number.parseFloat(el.tags['building:levels']),h=Number.isFinite(levels)?Math.min(35,Math.max(4,levels*3.2)):9;
      const mesh=new THREE.Mesh(polygon(pts,h),contextMat);mesh.castShadow=true;mesh.receiveShadow=true;buildings.add(mesh);contextCount++;
    }
    if(!contextCount)contextMat.dispose();
    // Named road centerlines when mapped; unmatched corridors keep their explicitly approximate fallback.
    let roadMatches=0;
    for(const c of corridors){
      const name=c.name.toLowerCase();
      const found=!c.path?elements.filter(e=>e.type==='way'&&e.tags?.highway&&(e.tags?.name||'').toLowerCase()===name&&e.geometry?.length>=2):[];
      const mat=surfaces.base(c.path?'pavers':'asphalt');
      const routes=found.length?found.map(coords):[c.points.map(([lon,lat])=>point(lon,lat))];
      if(found.length)roadMatches++;
      for(const route of routes){
        if(!c.path)roads.add(ribbon(route,c.width+3,surfaces.base('pavers'),.07));
        roads.add(ribbon(route,c.width,mat,c.path ? .16 : .12));
        if(!c.path)addRoadMarkings(roads,route,c.width);
      }
      if(!c.path){const route=routes[0],mid=route[Math.floor(route.length/2)];addLabel(c.name,mid.x,2,mid.z,null);}
    }
    const pathMaterial=surfaces.base('pavers');
    for(const el of elements.filter(e=>e.type==='way'&&['footway','pedestrian','path','steps'].includes(e.tags?.highway)&&e.geometry?.length>=2).slice(0,100))roads.add(ribbon(coords(el),2,pathMaterial,.17));
    // Stylized specimen trees, instanced to keep draw calls low.
    const treePoints=elements.filter(e=>e.type==='node'&&e.tags?.natural==='tree'&&Number.isFinite(e.lon)&&Number.isFinite(e.lat)).map(e=>point(e.lon,e.lat)).slice(0,150);
    if(!treePoints.length){
      // Illustrative planting around, not on, the ceremonial lawns.
      for(const id of ['court','chancellor']){const e=entries.get(id),[w,d]=e.lm.size;for(let i=0;i<9;i++)for(const side of [-1,1])treePoints.push({x:e.center.x+side*(w/2+7),z:e.center.z-d/2+i*d/8});}
    }
    if(treePoints.length)addTrees(foliage,treePoints);
    $('.campus-source').textContent=matched?`OSM · ${matched}/${landmarks.length} landmark footprints`:'Reference massing · approximate footprints';
    $('.campus-source').dataset.mode=matched?'live':'fallback';
    $('.campus-confidence').textContent=`${matched}/${landmarks.length} landmarks and ${roadMatches}/4 road corridors use OSM geometry. Remaining shapes, widths and paths are approximate; fountain position and roof profiles are photo-referenced or provisional. Secondary building heights are stylized. ${treePoints.length&&elements.some(e=>e.type==='node'&&e.tags?.natural==='tree')?'Mapped tree locations; canopies stylized.':'Tree planting and formal hedges illustrative.'}`;
    if(selected)inspect(selected);requestDraw();
  }
  function pick(e){
    const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;
    pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);
    return ray.intersectObjects([...entries.values()].flatMap(e=>e.feature?[e.mesh,e.feature]:[e.mesh]),true)[0]?.object.userData.id||null;
  }
  let start=null;
  renderer.domElement.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{if(start&&e.button===0&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<6)inspect(pick(e));start=null;});
  renderer.domElement.addEventListener('pointermove',e=>{if(e.buttons)return;const id=pick(e);if(id!==hovered){hovered=id;renderer.domElement.style.cursor=id?'pointer':'grab';paintHighlights();}});
  renderer.domElement.addEventListener('pointerleave',()=>{hovered=null;start=null;paintHighlights();});
  host.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{if(el.dataset.layer==='labels')labelVisible=el.checked;else if(el.dataset.layer==='roads')roads.visible=el.checked;else foliage.visible=el.checked;requestDraw();});
  function lighting(i){
    const states=[['Morning',-300,170,-170,0xffe1af,2.6],['Midday',120,360,-110,0xfff4df,2.7],['Golden Hour',260,95,180,0xffb571,3.4]];
    const [name,x,y,z,color,intensity]=states[i];sun.position.set(x,y,z);sun.color.set(color);sun.intensity=intensity;ambient.intensity=[.85,1,.55][i];scene.backgroundIntensity=[.86,1,.68][i];scene.environmentIntensity=[.62,.72,.49][i];renderer.toneMappingExposure=[.96,.94,.91][i];$('.campus-time').textContent=name;requestDraw();
  }
  $('.campus-light').oninput=e=>lighting(Number(e.target.value));
  $('.campus-mobile').onclick=()=>{const open=$('.campus-controls').classList.toggle('mobile-open');$('.campus-mobile').setAttribute('aria-expanded',String(open));};
  build();lighting(1);jump(presets[0]);
  $('.campus-source').textContent='Reference massing · checking OSM';
  loadOSM().then(build).catch(()=>{$('.campus-source').textContent='Reference massing · OSM unavailable';});
  return {setActive(value){active=value;if(value)resize();}};
}
