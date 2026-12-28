import * as THREE from 'three';
import { createUI } from './ui.js';
import { createProjection } from './geo.js';
import { createScene, createTerrainScaffold, createRainSystem, updateRain, animate } from './scene.js';
import { createLandmarkLayers } from './landmarks.js';
import { fetchOsm, buildOsmLayers, buildFallbackContext } from './osm.js';
import { createStreetscape } from './streetscape.js';
import { createActivity } from './activity.js';
import { createQualityManager } from './performance.js';
import { createTour } from './tour.js';
import { createEarthHud, createPanels, layoutLabels } from './earth-hud.js';
import { createSearch } from './search.js';
import { lightState } from './realism.js';

const shell=document.querySelector('#app');
// Site views load on first visit; the CBD view is initialised below.
const views=[
  {id:'cbd',hash:'#cbd',label:'Nairobi CBD'},
  {id:'campus',hash:'#uon-campus',label:'UoN Main Campus',load:host=>import('./campus.js').then(m=>m.createCampus(host))},
  {id:'mhc',hash:'#mamlaka-ruaka',label:'Mamlaka Hill Chapel, Ruaka',load:host=>import('./mhc.js').then(m=>m.createMhc(host))}
];
const hostId=v=>v.id==='cbd'?'city-view':v.id+'-view';
shell.innerHTML='<nav class="view-tabs" aria-label="Nairobi Digital Twin"><div role="tablist" aria-label="Areas">'+views.map(v=>`<button id="tab-${v.id}" role="tab" aria-controls="${hostId(v)}">${v.label}</button>`).join('')+'</div></nav>'+views.map(v=>`<div id="${hostId(v)}" class="twin-view" role="tabpanel" aria-labelledby="tab-${v.id}"${v.id==='cbd'?'':' hidden'}></div>`).join('');
const app=shell.querySelector('#city-view');
let activeView,cityStarted=false,cityReady;
function selectView(id){
  activeView=id;
  for(const v of views){
    const selected=v.id===id,b=shell.querySelector('#tab-'+v.id);
    shell.querySelector('#'+hostId(v)).hidden=!selected;
    b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;if(selected)b.scrollIntoView({block:'nearest',inline:'nearest'});
    if(!selected)v.view?.setActive(false);
  }
  if(id!=='cbd')sceneKit?.controls.stop();
  if(id==='cbd'){
    if(!cityStarted){cityStarted=true;cityReady=init().catch(err=>{console.error(err);ui.setStats({osm:'The 3D view could not start',buildings:'—',roads:'—',rail:'—',landmarks:'—'});});}
    else{sceneKit?.resize();updateEnvironment();hud?.refresh();}
    return;
  }
  tour?.stop();
  const v=views.find(x=>x.id===id),host=shell.querySelector('#'+hostId(v));
  if(v.started){v.view?.setActive(true);return v.ready;}
  v.started=true;host.textContent='Loading '+v.label+'…';
  return v.ready=v.load(host).then(view=>{v.view=view;view.setActive(activeView===id);}).catch(err=>{console.error(err);host.textContent=v.label+' viewer unavailable. Reload to retry.';v.started=false;});
}
const route=()=>selectView((views.find(v=>v.hash===location.hash)||views[0]).id);
function navigate(id){const {hash}=views.find(v=>v.id===id);if(location.hash===hash)selectView(id);else location.hash=hash;}
for(const v of views)shell.querySelector('#tab-'+v.id).onclick=()=>navigate(v.id);
shell.querySelector('[role=tablist]').addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();const n=views.length,i=views.findIndex(v=>v.id===activeView);
  const v=views[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:n-1))%n];
  navigate(v.id);shell.querySelector('#tab-'+v.id).focus();
});
window.addEventListener('hashchange',route);
// One search box covers every area; an area that is not open yet is loaded on demand.
const search={catalog:null,async load(){
  search.catalog??=Promise.all([loadJson(new URL('../data/source_manifest.json',import.meta.url)),import('./campus-data.js'),import('./mhc-data.js')]).then(([cbd,campus,mhc])=>({cbd:cbd.landmarks.map(l=>({id:l.id,name:l.canonical_name})),campus:campus.landmarks,mhc:mhc.landmarks})).catch(err=>{search.catalog=null;throw err;});
  const catalog=await search.catalog;
  return views.flatMap(v=>(v.view?.places?.()||catalog[v.id]).map(({id,name,short})=>({id,name,short,view:v.id,area:v.label})));
}};
createSearch(shell.querySelector('.view-tabs'),{load:search.load,async choose(place){
  const v=views.find(x=>x.id===place.view);if(activeView!==v.id){navigate(v.id);selectView(v.id);}
  if(v.id==='cbd'){await cityReady;goToPlace(place.id);}else{await v.ready;v.view?.goTo(place.id);}
}});
let phase=9, time=9.5, weather='clear', activityDensity=0.65;
let hud, sceneKit, projection, manifest, cameraPresets, landmarkLayers, contextLayers, terrain, rain, streetscape, activity, quality, tour;
let labelsVisible=true;

const ui=createUI(app,{
  onPhase(p){phase=p;applyPhase();},
  onCamera(i){tour?.stop();goToCamera(i,true);},
  onTime(v){time=v;updateEnvironment();},
  onWeather(v){weather=v;updateEnvironment();},
  onActivity(v){activityDensity=v;activity?.setDensity(v);},
  onQuality(v){quality?.setMode(v);},
  onLabels(v){labelsVisible=v;},
  onDeselect(){ui.setInspector(null);},
  onTour(){tour?.toggle();}
});

async function loadJson(path){const r=await fetch(path);if(!r.ok)throw new Error(`${path}: ${r.status}`);return r.json();}

async function init(){
  [manifest,cameraPresets]=await Promise.all([loadJson(new URL('../data/source_manifest.json',import.meta.url)),loadJson(new URL('../data/camera_presets.json',import.meta.url))]);
  projection=createProjection(manifest.coordinate_convention.origin);
  sceneKit=createScene(ui.viewport,{isActive:()=>activeView==='cbd',surface:ray=>ray.intersectObjects([contextLayers?.buildings,landmarkLayers?.detailed].filter(Boolean),true)[0]?.point});
  sceneKit.controls.addEventListener('start',()=>{if(tour?.running)tour.stop();});

  terrain=createTerrainScaffold(); sceneKit.scene.add(terrain);
  rain=createRainSystem(); sceneKit.scene.add(rain);
  landmarkLayers=createLandmarkLayers(manifest); sceneKit.scene.add(landmarkLayers.pins,landmarkLayers.grey,landmarkLayers.detailed);

  streetscape=createStreetscape(projection); sceneKit.scene.add(streetscape.group);
  activity=createActivity(projection); sceneKit.scene.add(activity.group); activity.setDensity(activityDensity);

  quality=createQualityManager(sceneKit,{onPreset(name,preset){sceneKit.bloom.enabled=phase>=6&&preset.bloom&&sceneKit.environment.state.sunElevation<8;activity?.setDensity(activityDensity*preset.activity);streetscape?.setDensity(preset.streetscape);ui.setDiagnostics(quality?.snapshot?.()||{effective:name,dpr:sceneKit.renderer.getPixelRatio()});}});
  quality.setMode('high');

  ui.setCameras(cameraPresets.presets);ui.setPlaces(manifest.landmarks,id=>{tour?.stop();goToPlace(id);});
  const root=app.firstElementChild;createPanels(root);buildLabels();
  hud=createEarthHud(root,ui.viewport,sceneKit.controls,{home:()=>{tour?.stop();ui.setInspector(null);goHome(true);},unproject:(x,z)=>projection.unproject(x,z)});
  goHome(false);
  ui.setStats({osm:'Loading map',buildings:'—',roads:'—',rail:'—',landmarks:manifest.landmarks.length});
  ui.setPhase(phase); ui.setControlAvailability(phase);

  const anchors=manifest.landmarks.map(l=>({x:l.local_x_m,z:l.local_z_m}));
  try{const osm=await fetchOsm();contextLayers=buildOsmLayers(osm,projection,anchors);addContextLayers(contextLayers);ui.setStats({osm:'Surroundings from the live OpenStreetMap',buildings:contextLayers.stats.buildingCount,roads:contextLayers.stats.roadCount,rail:contextLayers.stats.railCount,landmarks:manifest.landmarks.length});}
  catch(err){console.warn('Using fallback context',err);contextLayers=buildFallbackContext(projection,anchors);addContextLayers(contextLayers);ui.setStats({osm:'The live map did not load, so the surrounding blocks and roads are simplified',buildings:contextLayers.stats.buildingCount,roads:contextLayers.stats.roadCount,rail:contextLayers.stats.railCount,landmarks:manifest.landmarks.length});}

  setupPicking();
  tour=createTour(sceneKit,cameraPresets.presets,(i,smooth)=>goToCamera(i,smooth),(running)=>ui.setTourState(running));
  applyPhase();

  animate(sceneKit,{
    isActive:()=>activeView==='cbd',
    update(dt){sceneKit.environment.follow(sceneKit.controls.target,sceneKit.camera);layoutLabels(cityLabels,{camera:sceneKit.camera,viewport:ui.viewport,shell:app.firstElementChild,visible:labelsVisible});activity?.update(dt);tour?.update(dt);updateRain(rain,dt,sceneKit.camera);quality?.update(lastFps,dt);},
    onFrame(fps){lastFps=fps;ui.setFps(fps);if(frameCounter++%30===0)ui.setDiagnostics(quality.snapshot());}
  });
}
let lastFps=60,frameCounter=0;

function addContextLayers(layers){sceneKit.scene.add(layers.sourceContext,layers.roads,layers.parks,layers.rail,layers.buildings);}

function setMaterialPhase(){
  if(!contextLayers)return;
  const wet=weather==='rain'&&phase>=6;
  contextLayers.roads.traverse(o=>{if(!o.isMesh)return;o.material.color.set(wet?0x8d9296:0xffffff);o.material.roughness=wet?0.22:0.95;o.material.metalness=wet?0.12:0;});
}

function updateEnvironment(){
  if(!sceneKit)return;
  const activeWeather=phase>=6?weather:'clear';
  sceneKit.environment.update({time:phase>=3?time:9.5,weather:activeWeather,phase});
  const night=phase>=6&&sceneKit.environment.state.night;
  // Rooms light up through dusk instead of all at once.
  lightState.night.value=phase>=6?Math.min(1,Math.max(0,(5-sceneKit.environment.state.sunElevation)/9)):0;
  landmarkLayers?.setNight(night); streetscape?.setNight(night); streetscape?.setWetness(activeWeather==='rain'); activity?.setNight(night);
  if(rain)rain.visible=phase>=6&&activeWeather==='rain';
  if(sceneKit.bloom)sceneKit.bloom.enabled=phase>=6&&quality?.presets?.[quality.effective]?.bloom===true&&sceneKit.environment.state.sunElevation<8;
  setMaterialPhase();
}

function applyPhase(){
  if(!sceneKit)return;
  ui.setPhase(phase);ui.setControlAvailability(phase);
  sceneKit.grid.visible=phase===1; sceneKit.origin.visible=phase===1;
  terrain.visible=phase>=1;
  landmarkLayers.pins.visible=false;
  landmarkLayers.grey.visible=phase===1;
  landmarkLayers.detailed.visible=phase>=2;
  landmarkLayers.setPhaseLook(phase);
  if(contextLayers){contextLayers.sourceContext.visible=phase===1;contextLayers.roads.visible=phase>=1;contextLayers.parks.visible=phase>=1;contextLayers.buildings.visible=phase>=1;contextLayers.rail.visible=phase>=1;}
  streetscape.group.visible=phase>=4;
  activity.group.visible=phase>=5;
  rain.visible=phase>=6&&weather==='rain';
  sceneKit.bloom.enabled=phase>=6&&quality?.presets?.[quality.effective]?.bloom===true&&sceneKit.environment.state.sunElevation<8;
  if(phase<5)activity.setDensity(0);else activity.setDensity(activityDensity*(quality?.presets?.[quality.effective]?.activity??1));
  updateEnvironment();
}

function targetForPreset(preset){const targets=preset.target_ids.map(id=>manifest.landmarks.find(l=>l.id===id)).filter(Boolean);if(!targets.length)return new THREE.Vector3(0,25,0);return new THREE.Vector3(targets.reduce((s,l)=>s+l.local_x_m,0)/targets.length,32,targets.reduce((s,l)=>s+l.local_z_m,0)/targets.length);}

function cameraPose(index){const p=cameraPresets.presets[index];const[lon,lat]=p.anchor_wgs84;const a=projection.project(lon,lat);const target=targetForPreset(p);const eyeY=Math.max(p.eye_height_m,index===2?110:7);const anchor=new THREE.Vector3(a.x,eyeY,a.z);const toward=target.clone().sub(anchor);if(toward.length()<80)toward.set(0,-0.1,-1);toward.normalize();const backoff=index===2?0:55;return{position:anchor.clone().addScaledVector(toward,-backoff),target};}
async function goToCamera(index){if(!sceneKit||!cameraPresets)return;const pose=cameraPose(index);await sceneKit.controls.flyTo(pose.position,pose.target);}
function goHome(fly){sceneKit.controls.flyTo(new THREE.Vector3(-520,430,760),new THREE.Vector3(20,20,0),fly?{}:{duration:0});}
function goToPlace(id){
  const l=manifest?.landmarks.find(l=>l.id===id);if(!l||!sceneKit)return;const h=landmarkLayers.heights[id]??40,d=Math.max(110,h*1.55);
  ui.setInspector(l);sceneKit.controls.flyTo(new THREE.Vector3(l.local_x_m-d*.66,h*.5+d*.5,l.local_z_m+d*.86),new THREE.Vector3(l.local_x_m,h*.42,l.local_z_m));
}
const cityLabels=[];
function buildLabels(){
  const pane=document.createElement('div');pane.className='campus-labels';ui.viewport.append(pane);
  for(const l of manifest.landmarks){const el=document.createElement('button');el.className='campus-label';el.textContent=l.canonical_name;el.onclick=()=>goToPlace(l.id);pane.append(el);cityLabels.push({el,x:l.local_x_m,y:(landmarkLayers.heights[l.id]??55)+12,z:l.local_z_m});}
}

function setupPicking(){
  // A click selects; a drag only moves the map.
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),canvas=sceneKit.renderer.domElement;let start=null;
  canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(phase<8||!start||e.button!==0||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
    const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,sceneKit.camera);
    let o=raycaster.intersectObjects(landmarkLayers.detailed.children,true)[0]?.object;while(o&&!o.userData?.landmark)o=o.parent;ui.setInspector(o?.userData?.landmark||null);
  });
}

route();
