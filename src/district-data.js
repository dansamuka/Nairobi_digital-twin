// Upper Hill, Westlands and Parklands as compact extracts (scripts/build-districts.py).
// Each loads on its own and turns into the same shapes the CBD drawing code uses.
import {districtLandmarks} from './district-landmarks.js';

export const districts=[
  {id:'upper-hill',name:'Upper Hill',load:()=>import('../data/district-upper-hill.json',{with:{type:'json'}}),centre:{x:-1010,z:1240},radius:1250,view:{eye:[-330,330,2250],at:[-1050,30,1230]}},
  {id:'westlands',name:'Westlands',load:()=>import('../data/district-westlands.json',{with:{type:'json'}}),centre:{x:-2050,z:-2300},radius:1750,view:{eye:[-1130,300,-1190],at:[-1780,45,-2220]}},
  {id:'parklands',name:'Parklands',load:()=>import('../data/district-parklands.json',{with:{type:'json'}}),centre:{x:-350,z:-2700},radius:1750,view:{eye:[250,420,-1750],at:[-420,20,-3000]}},
  // The northern corridor, between Limuru Road and Kiambu Road up to the Northern Bypass. Loaded when approached.
  {id:'gigiri',name:'Gigiri, Karura & Muthaiga',north:true,load:()=>import('../data/district-gigiri.json',{with:{type:'json'}}),centre:{x:150,z:-5200},radius:2900,view:{eye:[-1100,520,-4300],at:[-1950,10,-6250]}},
  {id:'runda',name:'Runda',north:true,load:()=>import('../data/district-runda.json',{with:{type:'json'}}),centre:{x:-800,z:-8450},radius:2000,view:{eye:[-700,420,-6950],at:[-1350,10,-8150]}},
  {id:'ruaka',name:'Ruaka & Two Rivers',north:true,load:()=>import('../data/district-ruaka.json',{with:{type:'json'}}),centre:{x:-3850,z:-8450},radius:1700,view:{eye:[-2650,260,-8250],at:[-3250,15,-8950]}},
  {id:'kiambu-road',name:'Kiambu Road',north:true,load:()=>import('../data/district-kiambu-road.json',{with:{type:'json'}}),centre:{x:1900,z:-7650},radius:2300,view:{eye:[2150,420,-6050],at:[1500,10,-7700]}}
];
const pts=a=>{const out=[];for(let i=0;i<a.length;i+=2)out.push({x:a[i]/10,z:a[i+1]/10});return out;};
const basis={record:h=>`${h} m · published`,osm:h=>`${h} m · OSM reported`,levels:(h,l)=>`About ${Math.round(h)} m · from ${l||'mapped'} storeys`,canopy:h=>`${h} m · illustrative canopy`,infill:h=>`About ${Math.round(h)} m · invented`,estimate:h=>`About ${Math.round(h)} m · estimated from use, plot size and neighbours`};
export function readDistrict(id,data){
  const buildings=data.buildings.map(b=>({id:b.i,points:pts(b.p),holes:(b.o||[]).map(pts),height:b.h,base:b.y||0,by:b.b,parent:b.q,roof:!!b.r,name:b.n,kind:b.k,colour:b.c,built:b.d,description:basis[b.b](b.h,b.l),e:{id:b.i,type:'way',tags:{building:b.k||'yes'}}}));
  const routes=data.roads.map(([wid,highway,name,width,lanes,flags,line])=>{
    const route=pts(line);if(flags&16)route.reverse();const oneway=!!(flags&1||flags&16);
    return {e:{id:wid,tags:{highway,name,...(lanes?{lanes:String(lanes)}:{}),...(oneway?{oneway:'yes'}:{})}},route,name,width,oneway,ring:!!(flags&2),cut:!!(flags&8),raised:!!(flags&4),bare:name==='Northern Bypass',lanes:lanes||(oneway?Math.max(1,Math.round(width/3.2)):width>=9?Math.max(2,Math.round(width/6.4)*2):width>=5?2:1)};
  });
  // The ground is flat here, so ordinary road bridges run at street level; the Expressway and footbridges are raised.
  const walk=r=>['footway','path','steps','pedestrian','cycleway'].includes(r.e.tags.highway),express=r=>r.e.tags.highway.startsWith('motorway');
  const marks=districtLandmarks[id].map(lm=>({...lm,volumes:buildings.filter(b=>lm.ways.includes(b.id)||lm.ways.includes(b.parent))})).filter(lm=>lm.volumes.length),own=new Set(marks.flatMap(l=>l.volumes));
  return {id,metadata:data.metadata,places:data.places||[],buildings,landmarks:marks,context:buildings.filter(b=>!own.has(b)),
    roads:routes.filter(r=>!express(r)&&!walk(r)),paths:routes.filter(r=>!r.raised&&walk(r)),raised:routes.filter(r=>r.raised&&(express(r)||walk(r))).map(r=>({...r,express:express(r),width:express(r)?(Number(r.e.tags.lanes)||2)*3.5+1.4:2.6})),
    greens:data.greens.map(([i,kind,name,p])=>({id:i,kind,name,points:pts(p)})),lots:data.lots.map(([i,,name,p])=>({id:i,name,points:pts(p)})),waters:data.waters.map(([i,kind,name,p])=>({id:i,kind,name,points:pts(p)})),
    trees:pts(data.trees),planted:pts(data.planted),crossings:pts(data.crossings),rails:data.rails.map(([i,p])=>({id:i,route:pts(p)}))};
}
