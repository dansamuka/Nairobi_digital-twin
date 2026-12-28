// Moving traffic for the campus view. Mapped carriageways are joined into a
// network; vehicles keep left, follow the one ahead, take turns at junctions
// and leave at the edge of the map. Vehicle numbers and turns are illustrative.
import * as THREE from 'three';
import {seededRandom,vehicleGeometry,vehicleMaterial,vehicleColors} from './realism.js';

const ROAD_Y=.166;
const kinds={car:{length:4.3,pace:1},matatu:{length:5,pace:.94},boda:{length:2,pace:1.08}};
const key=p=>Math.round(p.x*4)+','+Math.round(p.z*4);

export function buildNetwork(roads){
  const uses=new Map(),edges=[],outs=new Map(),ins=new Map();
  for(const {route} of roads)for(const k of new Set(route.map(key)))uses.set(k,(uses.get(k)||0)+1);
  const link=(map,k,e)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(e);};
  function edge(points,road,lanes,offset){
    const cum=[0];for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
    const e={id:edges.length,points,cum,length:cum.at(-1),lanes,offset,from:key(points[0]),to:key(points.at(-1)),name:road.name||'',half:road.width/2,ring:road.ring??/Round About/.test(road.name||''),
      speed:road.speed||(/Highway/.test(road.name)?12:/University/.test(road.name)?9.5:7)};
    edges.push(e);link(outs,e.from,e);link(ins,e.to,e);return e;
  }
  for(const road of roads){
    let run=[road.route[0]];
    for(let i=1;i<road.route.length;i++){
      run.push(road.route[i]);
      if(i<road.route.length-1&&uses.get(key(road.route[i]))<2)continue;
      const total=Math.max(1,Math.round(road.width/3.2)),lane=road.width/total;
      if(key(run[0])!==key(run.at(-1))){
        if(road.oneway)edge(run,road,total,l=>(l+.5)*lane-road.width/2);
        else{
          // Two-way: lanes on the left of each direction of travel.
          const each=Math.max(1,Math.floor(total/2)),w=road.width/2/each,offset=l=>-(road.width/2)+(l+.5)*w;
          const a=edge(run,road,each,offset),b=edge([...run].reverse(),road,each,offset);a.twin=b;b.twin=a;
        }
      }
      run=[road.route[i]];
    }
  }
  const heading=(e,end)=>{const n=e.points.length,[a,b]=end?[e.points[n-2],e.points[n-1]]:[e.points[0],e.points[1]];return Math.atan2(b.x-a.x,b.z-a.z);};
  for(const e of edges){
    e.choices=(outs.get(e.to)||[]).filter(o=>o!==e.twin&&Math.cos(heading(o,false)-heading(e,true))>-.6);
    e.entry=!(ins.get(e.from)||[]).some(i=>i!==e.twin);
    e.rivals=(ins.get(e.to)||[]).filter(i=>i!==e);
  }
  // Roundabout: circulating traffic has priority, everyone else waits for a gap.
  const onRing=new Set(edges.filter(e=>e.ring).flatMap(e=>[e.from,e.to]));
  for(const e of edges)e.yields=!e.ring&&onRing.has(e.to);
  // A junction is any node reached by two carriageways that also carries on.
  const junctions=new Map();for(const [k,list] of ins)if(!onRing.has(k)&&list.length>1&&list.some(e=>e.choices.length)&&list.some(e=>list.some(o=>o!==e&&o!==e.twin&&!(o.twin&&e.twin&&list.length===2))))junctions.set(k,{list,holder:null,time:0});
  return {edges,junctions};
}

export class TrafficModel{
  constructor(roads,{limit=130,random=seededRandom(311)}={}){
    Object.assign(this,buildNetwork(roads));this.random=random;this.vehicles=[];
    const total=this.edges.reduce((s,e)=>s+e.length*e.lanes,0),spacing=Math.max(26,total/limit);
    for(const e of this.edges)for(let l=0;l<e.lanes;l++)for(let s=random()*spacing;s<e.length-3;s+=spacing*(.6+random()*.8)){
      if(this.vehicles.length>=limit)break;
      const n=this.vehicles.length,kind=n%5===2?'matatu':n%9===4?'boda':'car';
      this.vehicles.push(this.place({kind,...kinds[kind],id:n,taste:.88+random()*.24,wait:0,force:0},e,l,s));
    }
    this.ringRoom=Math.max(3,Math.floor(this.edges.filter(e=>e.ring).reduce((s,e)=>s+e.length*e.lanes,0)/22));
    this.entries=this.edges.filter(e=>e.entry);if(!this.entries.length)this.entries=this.edges;
    for(let i=0;i<150;i++)this.update(.2);
  }
  place(v,edge,lane,s){Object.assign(v,{edge,lane,s,v:edge.speed*.5,off:edge.offset(lane),prev:null,plan:[],active:true,born:0});this.extend(v);return v;}
  /** True when a vehicle may join the roundabout at the end of its road. */
  gap(v,circulating){
    const node=v.edge.to,next=v.plan[0];if(!next?.edge.ring)return true;
    if(circulating.length>=this.ringRoom)return false;
    for(const o of circulating){
      if(o.edge.from===node&&o.s<7&&(o.prev!==v.edge||o.lane===next.lane))return false;
      let d=o.edge.length-o.s,e=o.edge;
      for(const p of o.plan){if(e.to===node||!p.edge.ring)break;d+=p.edge.length;e=p.edge;}
      if(e.to===node&&d<5+o.v*Math.max(.9,1.9-v.wait/25))return false;
    }
    return true;
  }
  /** Choose the road ahead early enough to brake for what is on it. */
  extend(v){
    let ahead=v.edge.length-v.s,last=v.plan.at(-1)?.edge||v.edge,lane=v.plan.at(-1)?.lane??v.lane;
    for(const p of v.plan)ahead+=p.edge.length;
    while(ahead<45&&last.choices.length&&v.plan.length<6){
      const weights=last.choices.map(o=>o.name===last.name?3:1);let r=this.random()*weights.reduce((a,b)=>a+b,0),i=0;
      while((r-=weights[i])>0&&i<weights.length-1)i++;
      const next=last.choices[i];lane=Math.min(lane,next.lanes-1);v.plan.push({edge:next,lane});ahead+=next.length;last=next;
    }
  }
  at(v,ds){
    let e=v.edge,s=v.s+ds;
    if(s<0&&v.prev){e=v.prev;s+=e.length;}
    for(const p of v.plan){if(s<=e.length)break;s-=e.length;e=p.edge;}
    const n=e.points.length;let i=1;while(i<n-1&&e.cum[i]<s)i++;
    const a=e.points[i-1],b=e.points[i],t=(s-e.cum[i-1])/(e.cum[i]-e.cum[i-1]||1);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
  }
  pose(v){
    // The chord through nearby points rounds off corners in the mapped line.
    const a=this.at(v,-3),b=this.at(v,3),c=this.at(v,0),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
    const x=c.x*.6+(a.x+b.x)*.2,z=c.z*.6+(a.z+b.z)*.2;
    return {x:x-uz*v.off,z:z+ux*v.off,angle:Math.atan2(ux,uz)};
  }
  update(dt){
    dt=Math.min(.25,dt);const on=new Map();
    for(const v of this.vehicles)if(v.active){if(!on.has(v.edge))on.set(v.edge,[]);on.get(v.edge).push(v);}
    for(const j of this.junctions.values()){
      const near=e=>(on.get(e)||[]).some(v=>v.edge.length-v.s<32);
      j.time+=dt;const waiting=j.list.filter(e=>e!==j.holder&&near(e));
      if(j.holder&&near(j.holder)&&(j.time<8||!waiting.length))continue;
      if(!waiting.length){if(!j.holder||!near(j.holder))j.holder=null;continue;}
      const old=j.holder;
      const busy=this.vehicles.some(v=>v.active&&((v.prev&&v.prev.to===j.list[0].to&&v.prev!==waiting[0]&&v.s<9)||(v.edge===old&&v.v>1&&v.edge.length-v.s<v.v*v.v/6)));
      if(busy){j.changing=true;continue;}
      const from=old?j.list.indexOf(old):-1;
      j.holder=waiting.find(e=>j.list.indexOf(e)>from)||waiting[0];j.time=0;j.changing=false;
    }
    const circulating=this.vehicles.filter(v=>v.active&&v.edge.ring);
    for(const v of this.vehicles){
      if(!v.active){this.spawn(v,on);continue;}
      v.born+=dt;let gap=Infinity,lead=0;
      const consider=(d,speed,length)=>{const g=d-(v.length+length)/2;if(g<gap){gap=g;lead=speed;}};
      const rest=v.edge.length-v.s,first=v.plan[0];
      for(const o of on.get(v.edge)||[]){
        if(o===v)continue;const d=o.s-v.s,merge=first&&rest<30&&o.plan[0]?.edge===first.edge&&o.plan[0].lane===first.lane;
        if((o.lane===v.lane||merge||Math.abs(o.off-v.off)<1.7)&&(d>0||(d===0&&o.id<v.id)))consider(d,o.v,o.length);
      }
      let ahead=rest;
      for(const p of v.plan){
        if(ahead>45)break;
        for(const o of on.get(p.edge)||[])if(o!==v&&(o.lane===p.lane||Math.abs(o.off-p.edge.offset(p.lane))<1.7))consider(ahead+o.s,o.v,o.length);
        ahead+=p.edge.length;
      }
      const j=this.junctions.get(v.edge.to);
      if(j&&first&&v.force<=0&&(j.holder!==v.edge||(j.changing&&rest>v.v*v.v/6+1))&&rest>v.v*v.v/9)consider(rest+v.length/2-1.2,0,0);
      if(v.edge.yields&&first&&rest<40&&!this.gap(v,circulating)&&rest>v.v*v.v/9)consider(rest+v.length/2-1.2,0,0);
      const wish=v.edge.speed*v.pace*v.taste,desired=2+v.v*1.05+Math.max(0,v.v*(v.v-lead)/4.2),g=Math.max(.3,gap);
      const accel=1.9*(1-Math.pow(v.v/wish,4)-(gap===Infinity?0:(desired/g)**2));
      v.v=Math.max(0,v.v+Math.max(-7,accel)*dt);if(gap<.6)v.v=0;
      v.wait=v.v<.2?v.wait+dt:0;v.force=v.wait>20?4:Math.max(0,v.force-dt);
      v.s+=v.v*dt;
      const target=v.edge.offset(v.lane),step=Math.max(.02,v.v*.16)*dt;v.off+=THREE.MathUtils.clamp(target-v.off,-step,step);
      while(v.s>=v.edge.length){
        const next=v.plan.shift();
        if(!next){v.active=false;v.v=0;break;}
        v.s-=v.edge.length;v.prev=v.edge;v.edge=next.edge;v.lane=next.lane;
      }
      if(v.active)this.extend(v);
    }
  }
  spawn(v,on){
    const e=this.entries[Math.floor(this.random()*this.entries.length)],lane=Math.floor(this.random()*e.lanes);
    // Hold new arrivals back while their road is already busy.
    const there=(on.get(e)||[]).filter(o=>o.lane===lane);if(there.some(o=>o.s<16)||there.length>e.length/26)return;
    this.place(v,e,lane,0);if(!on.has(e))on.set(e,[]);on.get(e).push(v);
  }
}

/** Instanced vehicles in their own small scene, drawn over the still campus image. */
export function createTraffic(roads,{limit,y=ROAD_Y}={}){
  const model=new TrafficModel(roads,{limit}),group=new THREE.Group(),random=seededRandom(977),meshes={},o=new THREE.Object3D(),tint=new THREE.Color();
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
        const exit=v.plan.length?1:Math.min(1,(v.edge.length-v.s)/5),k=v.active?Math.max(.001,Math.min(1,v.born/.6,exit)):.001,p=v.active?model.pose(v):{x:0,z:0,angle:0};
        o.position.set(p.x,v.active?y:-50,p.z);o.rotation.set(0,p.angle,0);o.scale.setScalar(k);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
        o.position.set(p.x+lean.x,v.active?y+.02:-50,p.z+lean.z);o.scale.set((v.kind==='boda'?1:2.35)*k,1,(v.length+.7)*k);o.updateMatrix();shade.setMatrixAt(n++,o.matrix);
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
  const actors=[];let traffic=null,view=null,moves=!media('(prefers-reduced-motion: reduce)'),frame=0,last=0;
  const running=()=>isActive()&&moves&&scene.visible&&traffic;
  // Up to 60 frames a second, or 30 on phones to save power.
  function tick(now){
    frame=0;if(!running())return;
    frame=requestAnimationFrame(tick);if(now-last<(coarse?31:14))return;
    const dt=Math.min(.1,(now-last)/1000);last=now;traffic.update(dt);for(const a of actors)a.update(dt);view?.animate();
  }
  const layer={
    scene,
    attach(renderer){view=renderer;},
    run(){if(!frame&&running()){last=performance.now();frame=requestAnimationFrame(tick);}},
    /** Fewer vehicles on touch devices. */
    setRoads(roads,limit,options){
      if(traffic){scene.remove(traffic.group);traffic.dispose();}
      traffic=roads.length?createTraffic(roads,{limit:coarse?Math.round(limit*.68):limit,...options}):null;
      if(traffic){traffic.setSun(direction);scene.add(traffic.group);}layer.run();
    },
    /** Other moving things drawn with the traffic: {group, update(dt)}. */
    addActors(a){actors.push(a);scene.add(a.group);},
    setVisible(value){scene.visible=value;layer.run();},
    bindToggle(input){input.checked=moves;input.onchange=()=>{moves=input.checked;layer.run();};},
    setLighting(source,ambient,{direction:d,color,intensity}){
      direction.copy(d);sun.position.copy(d);sun.color.set(color);sun.intensity=intensity;sky.color.copy(ambient.color);sky.groundColor.copy(ambient.groundColor);sky.intensity=ambient.intensity;
      scene.environment=source.environment;scene.environmentIntensity=source.environmentIntensity;scene.fog=source.fog;traffic?.setSun(d);
    }
  };
  return layer;
}
