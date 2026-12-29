// Moving traffic for the site views, drawn alone over the still image.
// Vehicle numbers and turns are illustrative; the driving is in traffic-model.js.
import * as THREE from 'three';
import {seededRandom,vehicleGeometry,vehicleMaterial,vehicleColors} from './realism.js';
import {TrafficModel,kinds} from './traffic-model.js';
import {createPeople} from './people.js';

const ROAD_Y=.166;

/**
 * Instanced vehicles in their own small scene, drawn over the still campus image.
 * `level(point)` gives the road height on viaducts and ramps; `queue` is the number of vehicles in jams.
 */
export function createTraffic(roads,{limit,y=ROAD_Y,placements,visitors,queue,level}={}){
  const model=new TrafficModel(roads,{limit,placements,visitors,queue}),group=new THREE.Group(),random=seededRandom(977),meshes={},o=new THREE.Object3D(),tint=new THREE.Color();
  group.name='moving traffic';const paint=vehicleMaterial();
  for(const kind of Object.keys(kinds)){
    const list=model.vehicles.filter(v=>v.kind===kind);if(!list.length)continue;
    const mesh=new THREE.InstancedMesh(vehicleGeometry(kind),paint,list.length);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.name='moving '+kind;
    list.forEach((v,i)=>mesh.setColorAt(i,tint.set(kind==='matatu'&&random()<.72?0xecebe6:vehicleColors[Math.floor(random()*vehicleColors.length)])));
    meshes[kind]={mesh,list};group.add(mesh);
  }
  // A soft patch stands in for each vehicle's shadow; the baked map stays still.
  const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
    vertexShader:'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec2 p; void main(){ vec2 d=smoothstep(vec2(1.),vec2(.62),abs(p)); gl_FragColor=vec4(.02,.025,.035,d.x*d.y*.62); }'}),model.vehicles.length);
  shade.frustumCulled=false;shade.renderOrder=-1;shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(shade);
  const lean={x:0,z:0};
  function sync(){
    let n=0;
    for(const {mesh,list} of Object.values(meshes)){
      list.forEach((v,i)=>{
        // Vehicles ease in and out at the edge of the map instead of popping.
        const exit=!model.ending(v)?1:Math.min(1,(v.seg.length-v.s)/5),k=v.active?Math.max(.001,Math.min(1,v.born/.6,exit,1-v.gone/.8)):.001,p=v.active?model.pose(v):{x:0,z:0,angle:0};
        let h=y,tilt=0;if(level&&v.active){const sx=Math.sin(p.angle)*2,sz=Math.cos(p.angle)*2,f=level({x:p.x+sx,z:p.z+sz}),b=level({x:p.x-sx,z:p.z-sz});h=(f+b)/2;tilt=-Math.atan2(f-b,4);}
        o.position.set(p.x,v.active?h:-50,p.z);o.rotation.set(tilt,p.angle,0,'YXZ');o.scale.setScalar(k);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
        o.position.set(p.x+lean.x,v.active?h+.02:-50,p.z+lean.z);o.scale.set((v.kind==='boda'?1:2.35)*k,1,(v.length+.7)*k);o.updateMatrix();shade.setMatrixAt(n++,o.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    }
    shade.instanceMatrix.needsUpdate=true;
  }
  sync();
  return {group,model,
    update(dt){model.update(dt);sync();},
    setSun(d){const k=Math.min(1.6,.62/Math.max(.15,d.y));lean.x=-d.x*k;lean.z=-d.z*k;sync();},
    dispose(){group.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});}};
}

/**
 * Traffic for one site view, with its own scene and lights so that vehicles are
 * redrawn alone over the still image. Pass `scene` to the renderer as `overlay`.
 */
export function createTrafficLayer({isActive}){
  const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(0xffffff,3),sky=new THREE.HemisphereLight(0xffffff,0x8c7a5c,1),media=q=>!!globalThis.matchMedia?.(q).matches;
  scene.add(sun,sky);
  const coarse=media('(pointer: coarse)'),direction=new THREE.Vector3(.3,.8,-.3);
  const actors=[];let traffic=null,flyover=null;const fleets=new Map();let people=null,view=null,moves=!media('(prefers-reduced-motion: reduce)'),frame=0,last=0;
  const running=()=>isActive()&&moves&&scene.visible&&(traffic||flyover||people||fleets.size||actors.length);
  // Up to 60 frames a second, or 30 on phones to save power.
  function tick(now){
    frame=0;if(!running())return;
    frame=requestAnimationFrame(tick);if(now-last<(coarse?31:14))return;
    const dt=Math.min(.1,(now-last)/1000);last=now;traffic?.update(dt);flyover?.update(dt);for(const f of fleets.values()){const on=f.active();for(const a of f.actors){a.group.visible=on;if(on)a.update(dt);}}people?.update(dt);for(const a of actors)a.update(dt);if(traffic)traffic.model.walkers=people?onRoad():[];view?.animate();
  }
  // Where the vehicles are, for people about to cross; and who is on the road, for drivers.
  const vehicles=()=>traffic?traffic.model.vehicles.filter(v=>v.active&&v.trip?.stage!=='parked').map(v=>({...traffic.model.pose(v),v:v.v})):[];
  const onRoad=()=>people.model.people.filter(p=>p.group.crossing);
  const layer={
    scene,
    attach(renderer){view=renderer;},
    run(){if(!frame&&running()){last=performance.now();frame=requestAnimationFrame(tick);}},
    /** Fewer vehicles on touch devices. */
    setRoads(roads,limit,options){
      if(traffic){scene.remove(traffic.group);traffic.dispose();}
      traffic=roads.length?createTraffic(roads,{limit:coarse?Math.round(limit*.68):limit,...options,queue:Math.round((options?.queue||0)*(coarse?.6:1)),visitors:Math.round((options?.visitors||0)*(coarse?.7:1))}):null;
      if(traffic){traffic.setSun(direction);scene.add(traffic.group);}layer.run();
    },
    /** Vehicles on an elevated road, apart from the street network. */
    setFlyover(roads,limit,level){
      if(flyover){scene.remove(flyover.group);flyover.dispose();}
      flyover=roads.length?createTraffic(roads,{limit:coarse?Math.round(limit*.68):limit,level}):null;
      if(flyover){flyover.setSun(direction);flyover.group.name='Expressway traffic';scene.add(flyover.group);}layer.run();
    },
    get flyover(){return flyover;},
    /** Vehicles and people of another part of the city, moving only while `active()`. */
    setFleet(key,list,active){
      for(const a of fleets.get(key)?.actors||[]){scene.remove(a.group);a.dispose?.();}fleets.delete(key);
      if(list.length){fleets.set(key,{actors:list,active});for(const a of list){a.setSun?.(direction);scene.add(a.group);}}layer.run();
    },
    fleets,coarse,
    /** Other moving things drawn with the traffic: {group, update(dt)}. */
    addActors(a){actors.push(a);scene.add(a.group);},
    /** People on the footways; fewer on touch devices. */
    setPeople(paths,limit,options={}){
      if(people){scene.remove(people.group);people.dispose();}
      let seen=[],stamp=-1;people=createPeople(paths,{limit:coarse?Math.round(limit*.6):limit,traffic:()=>{if(stamp!==people?.model.time){stamp=people?.model.time;seen=vehicles();}return seen;},...options});
      people.setSun(direction);scene.add(people.group);layer.run();
    },
    get model(){return traffic?.model;},get people(){return people?.model;},
    setVisible(value){scene.visible=value;layer.run();},
    bindToggle(input){input.checked=moves;input.onchange=()=>{moves=input.checked;layer.run();};},
    setLighting(source,ambient,{direction:d,color,intensity}){
      direction.copy(d);sun.position.copy(d);sun.color.set(color);sun.intensity=intensity;sky.color.copy(ambient.color);sky.groundColor.copy(ambient.groundColor);sky.intensity=ambient.intensity;
      scene.environment=source.environment;scene.environmentIntensity=source.environmentIntensity;scene.fog=source.fog;traffic?.setSun(d);flyover?.setSun(d);for(const f of fleets.values())for(const a of f.actors)a.setSun?.(d);people?.setSun(d);
    }
  };
  return layer;
}
