// The modelled buildings of UoN Main Campus: landmarks, engineering wings, the science
// precinct, mapped surroundings, gate and footbridge. The campus tab and the CBD tab both
// draw them from here, in campus coordinates.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {landmarks} from './campus-data.js';
import {decorateBuilding} from './campus-visuals.js';
import {enhance,facadeMaterial,tagBuilding,buildPalms} from './realism.js';
import {addArchitecture,addFrontages,architecture,contextArchitecture,contextNames} from './campus-architecture.js';
import {civilForecourt} from './campus-precinct.js';
import {architectureHeight,neighbourRings} from './campus-massing.js';
import {contextReferences,contextColor,contextStyle,polygonGeometry,addContextRoof,addChapel,addAnniversary,addTheatreMarquee} from './campus-context.js';
import {addTurf} from './campus-life.js';
import {addCampusRoof,roofProfiles} from './campus-roofs.js';
import {addFountain,fountainReference} from './campus-fountain.js';
import {addScienceBuilding,scienceProfiles} from './campus-science.js';
import {administrationProfile} from './campus-administration.js';
import {addEntrance,entranceProfiles,resolveEntrance} from './campus-entrances.js';
import {spatialSnapshot,projectPoint,resolveLandmark,isRing,ringPoints,polygonCentroid,sourceUrl,contextBuildings,wayPoints} from './campus-spatial.js';

export const architecturalProfiles={...scienceProfiles,admin:administrationProfile,...entranceProfiles};
const polygon=polygonGeometry;
function oval(center,size){return Array.from({length:48},(_,i)=>({x:center.x+size[0]*.5*Math.cos(i*Math.PI/24),z:center.z+size[1]*.5*Math.sin(i*Math.PI/24)}));}

/**
 * Landmarks and surrounding buildings. `include` picks the mapped surroundings to draw;
 * `label(id,name,x,y,z)` receives a place for each name.
 */
export function buildCampusBuildings({elements=spatialSnapshot.elements,buildings,foliage,surfaces,entries,label,include=()=>true}){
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
      label(lm.id,lm.short,center.x,lm.height+(lm.kind==='fountain'?5.3:lm.height?5:4),center.z);
    }
    // Named buildings remain inspectable; the many unnamed massings use a
    // single merged facade mesh. Explicitly mapped courtyards/roof shapes and
    // building-part relations are retained in the context plan.
    const contextMat=facadeMaterial(),roofMat=surfaces.base('roof'),obstacles=[],unnamed=[],namedAlready=new Set();
    let contextCount=0;
    const harry=elements.filter(e=>e.tags?.name==='Harry Thuku Road').flatMap(wayPoints);
    const context=contextBuildings(elements,landmarks).filter(include).sort((a,b)=>architectureHeight(b).height-architectureHeight(a).height);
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
        label(id,name,center.x,height+3,center.z);
      }
    }
    if(unnamed.length){const merged=new THREE.Mesh(mergeGeometries(unnamed),contextMat);merged.name='Additional mapped context footprints';merged.castShadow=merged.receiveShadow=true;buildings.add(merged);unnamed.forEach(g=>g.dispose());}
    else contextMat.dispose();
    for(const e of entries.values())if(e.source.type==='way'&&e.lm.height&&e.confidence!=='context'&&isRing(e.source))obstacles.push(ringPoints(e.source));
    return {mapped,inferred,points,contextCount,obstacles};
}

/** Main gate and the footbridge over University Way. */
export function buildCampusEntrances({elements=spatialSnapshot.elements,buildings,roads,surfaces,entries,label}){
    for(const profile of Object.values(entranceProfiles)){
      const r=resolveEntrance(profile.id,elements);if(!r)continue;
      const isRoadFeature=profile.id==='university-bridge',parent=isRoadFeature?roads:buildings;
      const feature=addEntrance(parent,r,surfaces);if(!feature?.children.length)continue;
      feature.updateMatrixWorld(true);
      const bb=new THREE.Box3().setFromObject(feature),outline=new THREE.Box3Helper(bb,0xe8b754);
      outline.material.depthTest=false;outline.material.transparent=true;outline.material.opacity=.75;outline.visible=false;outline.renderOrder=10;parent.add(outline);
      const mesh=feature.children.find(o=>o.isMesh);
      entries.set(profile.id,{lm:profile,mesh,feature,outline,center:r.center,source:r.source,confidence:r.confidence,isRoadFeature});
      label(profile.id,profile.short,r.center.x,isRoadFeature?10.2:6.8,r.center.z,isRoadFeature);
    }
}

/** Royal palms visible in the university's photographs; positions read from them. */
export function buildCampusPalms(foliage,treePoints){
    buildPalms(foliage,[{x:-26.5,z:18.5,h:14},{x:-6.2,z:-35,h:14},{x:63.5,z:-7,h:15},{x:73,z:-9.5,h:11},...treePoints.filter(civilForecourt).map((p,i)=>({...p,h:4.6+i%3*.7}))]);
}

/** Boundary fronts of the police station and the engineering lane. */
export function buildCampusFrontages(buildings,elements,surfaces){
    const wayRoute=id=>{const e=elements.find(e=>e.type==='way'&&e.id===id);return e?.geometry?.map(([lon,lat])=>projectPoint(lon,lat));},engineering=wayRoute(125687152);
    addFrontages(buildings,{police:wayRoute(1162006420),engineering,exit:wayRoute(918555361),road:wayRoute(73235524)},surfaces);
    return engineering;
}

/** Inspector text for one campus building: rows and reference links. */
export function describeCampusBuilding(id,e){
    const lm=e.lm,roof=roofProfiles[id],arch=architecture[id],science=architecturalProfiles[id],contextRef=contextReferences[e.source.id];
    const confidence={mapped:'Named OSM outline', 'mapped-part':'Mapped tower part · relation 19280751','inferred-identity':'Mapped outline · identity inferred','inferred-point':'Mapped fountain point · identity inferred','inferred-gateway':'Mapped driveway · gate position inferred','mapped-route':'Mapped bridge route',context:'Mapped context outline'}[e.confidence]||'Mapped outline';
    const rows=[['Primary use',lm.fn],['Era / context',lm.era],['Location',confidence],['Map source',e.source.type+' '+e.source.id+' · snapshot '+spatialSnapshot.metadata.extracted],...(contextRef?[['Architecture',contextRef.summary],['Model confidence','Photo-referenced exterior interpretation']]:[]),['Geometry',lm.geometryLabel||(e.source.type==='way'?'Mapped outline':'Point only · basin shape illustrative')],['Height',lm.heightLabel||(lm.height?lm.id==='towers'?'66 m · OSM reported':lm.id==='library'?'20 m · OSM reported':'Estimated · not measured':lm.kind==='fountain'?'Sculpture · unmeasured':'Landscape')],...(arch?[['Architecture',arch.summary],['Model confidence',arch.confidence]]:science?[['Architecture',science.architecture],...(science.artwork?[['Artwork',science.artwork]]:[]),['Model confidence',science.confidence]]:[]),...(roof?[['Roof form',roof.label],['Roof confidence',roof.confidence]]:lm.kind==='fountain'?[['Replica fidelity',fountainReference.confidence]]:[])];
    const links=[['Landmark reference',lm.source],['Location reference',lm.locationSource],...(science?[['Exterior photograph',science.visual],...(science.detail?[['Architectural detail reference',science.detail]]:[]),...(science.artworkReference?[['Artwork photograph',science.artworkReference]]:[])]:[]),...(arch?[['Architectural photographs','https://finance.uonbi.ac.ke/index.php/node/576'],['Campus aerial','https://humanresource.uonbi.ac.ke/functional-unit/security-services']]:[]),...(roof?[['Roof reference',roof.source]]:lm.kind==='fountain'?[['Fountain photo',fountainReference.visual]]:[]),...(contextRef?[['Exterior reference',contextRef.source],...(contextRef.detail?[['Architectural study',contextRef.detail]]:[])]:[]),...(e.source.relationId?[['Building relation','https://www.openstreetmap.org/relation/'+e.source.relationId]]:[]),['Source geometry',sourceUrl(e.source)]];
    return {name:lm.name,rows,links,notes:lm.notes};
}
