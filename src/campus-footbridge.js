// University Way footbridge ("UoN / Central Police Station footbridge").
// Form, colours and lettering follow the photographs, and the ramps and stairs
// the satellite view, listed in docs/UON_ARCHITECTURE.md. Heights are read by
// proportion and are not surveyed. The road agency's emblem is left as a plain oval.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {enhance,seededRandom} from './realism.js';

const P=(x,z)=>({x,z}),clamp=THREE.MathUtils.clamp;
export const DECK=6.35,GROUND=.06,TOP=1.15; // walking level, ground, parapet height
const HALF=1.98,INNER=1.70,PORTAL_TOP=16;
// Ends and stairs in campus metres, read from imagery (x east, z south).
export const southEnd=[P(228.2,135.2),P(220.8,118.9),P(212.4,102.6)],northEnd=P(140.9,-29.9);
const southStair=[P(192.0,69.6),P(176.4,76)],northStair=[P(174.6,31.9),P(163.0,36.8),P(165.2,41.9)];

/** Distance along a polyline, with mitred sideways offsets. */
class Line{
  constructor(points){this.p=points;this.at0=[0];points.slice(1).forEach((b,i)=>this.at0.push(this.at0[i]+Math.hypot(b.x-points[i].x,b.z-points[i].z)));this.length=this.at0.at(-1);}
  dir(i){const a=this.p[i],b=this.p[i+1],l=Math.hypot(b.x-a.x,b.z-a.z);return P((b.x-a.x)/l,(b.z-a.z)/l);}
  frame(s){
    let i=0;while(i<this.p.length-2&&s>this.at0[i+1]+1e-6)i++;
    const d=this.dir(i),a=this.p[i],t=s-this.at0[i];let n=P(-d.z,d.x);
    if(Math.abs(s-this.at0[i+1])<1e-5&&i<this.p.length-2){const e=this.dir(i+1),m=P(-(d.z+e.z),d.x+e.x),l=Math.hypot(m.x,m.z),k=l/2;n=P(m.x/l/k,m.z/l/k);}
    return {x:a.x+d.x*t,z:a.z+d.z*t,d,n};
  }
  point(s,o,y){const f=this.frame(s);return [f.x+f.n.x*o,y,f.z+f.n.z*o];}
  stations(a,b,step=3){const n=Math.max(1,Math.ceil((b-a)/step)),r=Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);for(const v of this.at0)if(v>a+.05&&v<b-.05)r.push(v);return r.sort((x,y)=>x-y).filter((v,i,l)=>!i||v-l[i-1]>1e-3);}
}
/** Bridge line and its reference stations; mapped is the OSM way, south to north. */
export function footbridgeLayout(mapped){
  const line=new Line([...southEnd,...mapped,northEnd]),origin=line.at0[southEnd.length+1]; // the southern stair node
  const k=s=>origin+s,level0=k(-5),level1=k(47.2),low=.16;
  const height=s=>s<level0?low+(DECK-low)*Math.max(0,s)/level0:s>level1?DECK-(DECK-low)*(s-level1)/(line.length-level1):DECK;
  return {line,k,height,level0,level1,stairs:[southStair,northStair],
    piers:{south:k(1.1),median:k(17.2),north:k(46.2)},pylon:k(-3),portal:k(41.8)};
}
export function footbridgeRing(layout,margin=.4){const s=layout.line.stations(0,layout.line.length),o=HALF+margin;return [...s.map(v=>layout.line.point(v,o,0)),...s.reverse().map(v=>layout.line.point(v,-o,0))].map(p=>P(p[0],p[2]));}
/** People crossing: positions and headings on the deck. */
export function footbridgePeople(layout,count=26){
  const random=seededRandom(311);return Array.from({length:count},(_,i)=>{let s=(i+.2+random()*.6)/count*layout.line.length;if(Math.abs(s-layout.k(14))<7.5)s=layout.k(21.6+i%3*1.7);const north=random()<.5,o=(north?.75:-.75)+(random()-.5)*.7,f=layout.line.frame(s);
    return {x:f.x+f.n.x*o,z:f.z+f.n.z*o,y:layout.height(s)+.01,angle:Math.atan2(f.d.x,f.d.z)+(north?0:Math.PI),k:.93+random()*.13};});
}

// ---- Procedural finishes: painted, streaked concrete and grooved decking
function hash(x,y,s){let h=Math.imul(x+s*101,374761393)^Math.imul(y+s*37,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(u,v,cx,cy,s){const x=u*cx,y=v*cy,i=Math.floor(x),j=Math.floor(y),f=t=>t*t*(3-2*t),a=f(x-i),b=f(y-j),h=(p,q)=>hash(p%cx,q%cy,s);return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b;}
function finish(w,h,shade,repeat){
  const data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=shade(x/w,y/h,x,y);for(let i=0;i<3;i++)data[(y*w+x)*4+i]=clamp(Math.round(c[i]),0,255);data[(y*w+x)*4+3]=255;}
  const t=new THREE.DataTexture(data,w,h);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
}
/** Gloss paint over shuttered concrete: rain streaks from the top, grime at the foot, flaking. */
const painted=(rgb,dirt,seed)=>finish(512,128,(u,v,x,y)=>{
  const run=Math.pow(noise(u,0,110,1,seed),6)*1.5+Math.pow(noise(u,0,31,1,seed+1),4)*.34,streak=run*Math.exp(-(1-v)*(1.3+3*noise(u,0,48,1,seed+2)));
  const foot=Math.pow(1-v,5)*.32*(.5+noise(u,v,24,6,seed+3)),cloud=(noise(u,v,9,3,seed+4)-.5)*.13,cap=v>.965?.24:0,chip=noise(u,v,150,40,seed+5)>.925&&noise(u,v,12,4,seed+6)>.62?.5:0;
  const d=clamp(streak*.46+foot+cap+chip,0,.8),g=(hash(x,y,seed+7)-.5)*7;return rgb.map((c,i)=>(c*(1-d)+dirt[i]*d)*(1+cloud)+g);
},[1/9,1]);
const decking=()=>finish(256,256,(u,v,x,y)=>{
  const groove=(y+Math.round((noise(u,v,20,4,4)-.5)*2)+256)%16,line=(groove<2?-24:groove<3?-9:groove<4?6:0)*(.55+.6*noise(u,v,18,9,3)),s=(noise(u,v,9,5,5)-.5)*13+(noise(u,v,60,36,6)-.5)*16+(hash(x,y,8)-.5)*15-Math.pow(noise(u,v,15,9,9),6)*14+line;return [184+s,170+s,145+s*.95];
},[1,1]);
const hazard=()=>finish(64,32,(u,v,x,y)=>{const d=noise(u,v,16,8,3)*26-(1-v)*22,b=u<.5;return b?[214+d,166+d,30]:[42+d*.4,40+d*.4,38+d*.4];},[1,1]);

export function addFootbridge(group,mapped,surfaces,id='university-bridge'){
  const layout=footbridgeLayout(mapped),{line,k,height,piers,portal,pylon}=layout,quads=new Map(),solids=new Map();
  const concrete=(color,extra)=>surfaces.science.material('concrete',{color,side:THREE.DoubleSide,...extra});
  const paint=(map,roughness=.62)=>new THREE.MeshStandardMaterial({map,roughness,side:THREE.DoubleSide});
  const materials={yellow:paint(painted([232,188,22],[92,78,48],11)),grey:paint(painted([96,99,102],[50,49,46],29),.7),concrete:concrete(0xd6cdba),soffit:concrete(0x8f8b83),deck:paint(decking(),.95),hazard:paint(hazard(),.8),
    rail:new THREE.MeshStandardMaterial({color:0xb7ab92,roughness:.5,metalness:.25}),yellowRail:new THREE.MeshStandardMaterial({color:0xd9ab1c,roughness:.5,metalness:.2}),steel:new THREE.MeshStandardMaterial({color:0x3c3f41,roughness:.5,metalness:.55})};
  for(const [key,m] of Object.entries(materials))enhance(m,['concrete','soffit','deck'].includes(key)?'weather':'plain',{amount:.5});
  function quad(key,a,b,c,d,uv){if(!quads.has(key))quads.set(key,{p:[],uv:[]});const q=quads.get(key);for(const i of [0,1,2,0,2,3]){q.p.push(...[a,b,c,d][i]);q.uv.push(...uv[i]);}}
  function solid(key,g){if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}if(!solids.has(key))solids.set(key,[]);solids.get(key).push(g);}
  /** Surface between two lengthwise edges, each given as offset and height at a station. */
  function strip(key,L,s0,s1,A,B,uv){const list=L.stations(s0,s1);for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i],p=A(a),q=A(b),r=B(b),t=B(a);if(Math.hypot(p[0]-t[0],p[1]-t[1])+Math.hypot(q[0]-r[0],q[1]-r[1])<.02)continue;
    quad(key,L.point(a,...p),L.point(b,...q),L.point(b,...r),L.point(a,...t),uv?uv(a,b,p,q,r,t):[[a,0],[b,0],[b,1],[a,1]]);}}
  const metres=(f=.3)=>(a,b,p,q,r,t)=>[[a*f,(p[0]+p[1])*f],[b*f,(q[0]+q[1])*f],[b*f,(r[0]+r[1])*f],[a*f,(t[0]+t[1])*f]];
  // Matrix for shapes drawn across the deck: x east, y up, z back towards the city.
  function across(s,o=0,y=0){const f=line.frame(s),n=P(-f.d.z,f.d.x);return new THREE.Matrix4().makeBasis(new THREE.Vector3(n.x,0,n.z),new THREE.Vector3(0,1,0),new THREE.Vector3(-f.d.x,0,-f.d.z)).setPosition(f.x+n.x*o,y,f.z+n.z*o);}
  /** Box centred at a station: w across, h high, l along the deck. uv keeps paint streaks upright. */
  function box(key,s,o,y,w,h,l){if(Math.min(w,h,l)<=0)return;solid(key,new THREE.BoxGeometry(w,h,l).applyMatrix4(across(s,o,y)));}
  function plate(key,s,outline,l,hole,shift=0){const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)));if(hole)shape.holes.push(new THREE.Path(hole.map(p=>new THREE.Vector2(...p))));
    const g=new THREE.ExtrudeGeometry(shape,{depth:l,bevelEnabled:false}).translate(0,0,-l/2-shift),uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)+p.getZ(i),clamp(p.getY(i)/PORTAL_TOP,.02,.95));solid(key,g.applyMatrix4(across(s)));}
  function tube(key,a,b,r){const d=new THREE.Vector3().subVectors(b,a),l=d.length();if(l<.02)return;solid(key,new THREE.CylinderGeometry(r,r,l,8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2));}
  const V=a=>new THREE.Vector3(...a),up=(s,d)=>Math.max(GROUND,height(s)+d);

  // ---- Deck, parapets and girder over the full length of ramps and main spans
  const L=line.length,stairAt={south:k(-3),north:k(39.2)},gap=1.36;
  strip('deck',line,0,L,s=>[-INNER,height(s)],s=>[INNER,height(s)],(a,b)=>[[0,a/2],[0,b/2],[1,b/2],[1,a/2]]);
  const runs={1:[[0,L]],[-1]:[[0,stairAt.south-gap],[stairAt.south+gap,stairAt.north-gap],[stairAt.north+gap,L]]};
  for(const side of [1,-1]){
    for(const [a,b] of runs[side]){
      strip('yellow',line,a,b,s=>[side*HALF,up(s,-.30)],s=>[side*HALF,height(s)+TOP]);
      strip('concrete',line,a,b,s=>[side*INNER,height(s)],s=>[side*(INNER+.03),height(s)+TOP-.05],metres());
      // Weathered coping with a chamfer to the walkway.
      strip('concrete',line,a,b,s=>[side*(INNER+.03),height(s)+TOP-.05],s=>[side*(INNER+.08),height(s)+TOP],metres());
      strip('concrete',line,a,b,s=>[side*(INNER+.08),height(s)+TOP],s=>[side*HALF,height(s)+TOP],metres());
      for(const e of [a,b]){const h=height(e);quad('concrete',line.point(e,side*INNER,h),line.point(e,side*HALF,up(e,-.30)),line.point(e,side*HALF,h+TOP),line.point(e,side*INNER,h+TOP),[[0,0],[.1,0],[.1,.4],[0,.4]]);}
      // Tubular handrail on brackets inside each parapet.
      const at=s=>V(line.point(s,side*(INNER-.13),height(s)+.80)),list=line.stations(a+.15,b-.15,4);for(let i=1;i<list.length;i++)tube('rail',at(list[i-1]),at(list[i]),.038);
      for(let s=a+.6;s<b;s+=2.4)tube('rail',at(s),V(line.point(s,side*(INNER+.02),height(s)+.74)),.016);
    }
    strip('grey',line,0,L,s=>[side*(HALF-.02),up(s,-.30)],s=>[side*(HALF-.09),up(s,-.33)]);
    strip('grey',line,0,L,s=>[side*(HALF-.09),up(s,-1.0)],s=>[side*(HALF-.09),up(s,-.32)]);
    strip('soffit',line,0,L,s=>[side*(HALF-.09),up(s,-1.0)],s=>[side*1.36,up(s,-1.0)],metres());
    strip('soffit',line,0,L,s=>[side*1.36,up(s,-1.0)],s=>[side*1.36,up(s,-.46)],metres());
  }
  strip('soffit',line,0,L,s=>[-1.36,up(s,-.46)],s=>[1.36,up(s,-.46)],metres());
  // The low ends of both ramps are solid walls; higher up they stand on columns.
  const solidTo=layout.level0*(2.95-.16)/(DECK-.16),solidFrom=L-(L-layout.level1)*(2.95-.16)/(DECK-.16);
  for(const [a,b,e] of [[0,solidTo,solidTo],[solidFrom,L,solidFrom]]){for(const side of [1,-1])strip('concrete',line,a,b,s=>[side*(HALF-.12),GROUND],s=>[side*(HALF-.12),up(s,-1.0)],metres());box('concrete',e,0,up(e,-1.0)/2,(HALF-.12)*2,up(e,-1.0),.3);}
  function column(s,{head='yellow',radius=.55,barrier=0,block=null}){
    const y=height(s),b=y-.98,f=line.frame(s),across2=1.95;
    // Upper block, then a flare down to the round shaft.
    if(head){box(head,s,0,b-.18,across2*2-.04,.5,2.3);const g=new THREE.CylinderGeometry(1,.62*1.0,1.05,4,1,true).rotateY(Math.PI/4),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const top=p.getY(i)>0;p.setXYZ(i,Math.sign(p.getX(i))*(top?across2-.02:radius+.12),p.getY(i),Math.sign(p.getZ(i))*(top?1.15:radius+.12));}g.computeVertexNormals();solid(head,g.applyMatrix4(across(s,0,b-.955)));box(head,s,0,b-1.49,(radius+.12)*2,.04,(radius+.12)*2);}
    const h=b-(head?1.48:0);solid('grey',new THREE.CylinderGeometry(radius,radius,h,28).translate(f.x,h/2,f.z));
    if(block)for(const side of [1,-1])box(block,s,side*(HALF+.05),y+.44,.16,TOP+.36+.2,2.3);
    if(barrier){const w=.85,len=barrier;for(const [ww,l,o,zz] of [[len,.16,0,w],[len,.16,0,-w],[.16,w*2,len/2,0],[.16,w*2,-len/2,0]]){const g=new THREE.BoxGeometry(ww,.82,l),uv=g.attributes.uv,along=Math.max(ww,l);for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*Math.max(1,Math.round(along/.62)));solid('hazard',g.translate(o,0,zz).applyMatrix4(across(s,0,.47)));}
      box('concrete',s,0,.44,len-.16,.76,w*2-.16);}
  }
  column(piers.south,{barrier:4.6,block:'grey'});column(piers.median,{barrier:5.6});column(piers.north,{block:'yellow'});
  for(const side of [1,-1])box('yellow',piers.median,side*(HALF+.05),DECK+.40,.14,1.55,.32);
  for(let s=solidTo+8;s<k(-9);s+=13)column(s,{head:'grey',radius:.45});for(let s=k(59);s<solidFrom-4;s+=13)column(s,{head:'grey',radius:.45});

  // ---- Tall portal at the campus end and the matching ribbed pylon at the city end
  const W=3.25,T=1.9,b=DECK-1.35;
  plate('grey',portal,[[-W,b],[W,b],[W,PORTAL_TOP],[-W,PORTAL_TOP]],T,[[-1.72,DECK-.02],[-1.72,12.1],[1.72,12.1],[1.72,DECK-.02]]);
  plate('grey',portal,[[-1.95,GROUND],[1.95,GROUND],[1.95,b-1.7],[W-.1,b],[-W+.1,b],[-1.95,b-1.7]],T-.24);
  plate('yellow',portal,[[-W,12.1],[W,12.1],[W,PORTAL_TOP+.03],[-W,PORTAL_TOP+.03]],.06,null,-T/2-.02); // city face: yellow lintel
  plate('yellow',portal,[[-W,b],[-1.72,b],[-1.72,12.1],[1.72,12.1],[1.72,b],[W,b],[W,PORTAL_TOP+.03],[-W,PORTAL_TOP+.03]],.06,null,T/2+.02); // campus face
  function ribs(s,o,y0,y1,l=T){for(const side of [1,-1]){for(const t of [-1,1])box('yellow',s+t*(l/2-.13),side*(o+.10),(y0+y1)/2,.42,y1-y0,.26);for(const t of [-.26,.26])box('grey',s+t,side*(o+.07),(y0+y1)/2,.26,y1-y0+.06,.30);}}
  ribs(portal,W,b,PORTAL_TOP+.08);
  {const y0=DECK-1.35,y1=DECK+TOP+.12,o=HALF;for(const t of [-1,1])box('yellow',pylon+t*(T/2-.13),o+.16,(y0+y1)/2,.44,y1-y0,.26);box('grey',pylon,o+.06,(y0+y1)/2,.2,y1-y0,T-.5);for(const t of [-.3,.3])box('grey',pylon+t,o+.17,(y0+y1)/2,.28,y1-y0+.05,.32);
    box('grey',pylon,0,(b+GROUND)/2,3.7,b-GROUND,T-.3);for(const side of [1,-1])for(const t of [-.5,0,.5])box('grey',pylon+t,side*1.92,(b+GROUND)/2,.2,b-GROUND,.24);}

  // ---- Stairs: concrete flights on a sloping waist, with yellow tubular rails
  layout.stairs.forEach((points,n)=>{
    const start=n?stairAt.north:stairAt.south,first=line.frame(start),S=new Line([P(first.x-first.n.x*(HALF-.25),first.z-first.n.z*(HALF-.25)),...points.slice(1)]),w=1.28,len=S.length;
    const turn=n?S.at0[1]:len*.5,half=n?w:.75,flat=[turn-half,turn+half],run=len-2*half,low=.10,y=s=>{const used=s<=flat[0]?s:s>=flat[1]?s-2*half:flat[0];return DECK-(DECK-low)*used/run;};
    const steps=Math.round((DECK-low)/.172),rise=(DECK-low)/steps,going=run/steps,sAt=i=>{const d=i*going;return d<=flat[0]+1e-6?d:d+2*half;};
    const place=(key,s,o,yy,ww,h,l)=>{const f=S.frame(s),d=f.d;solid(key,new THREE.BoxGeometry(ww,h,l).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(-d.z,0,d.x),new THREE.Vector3(0,1,0),new THREE.Vector3(-d.x,0,-d.z)).setPosition(f.x-d.z*o,yy,f.z+d.x*o)));};
    for(let i=0;i<steps;i++){const a=i*going,mid=sAt(i+.5);if(a<flat[0]&&a+going>flat[0]+.01){/* tread meets the landing */}
      const top=DECK-(i+1)*rise;place('concrete',mid,0,top-.10,w*2,.20,going+.03);}
    const yl=y(turn);place('concrete',turn,0,yl-.13,w*2+.04,.26,half*2+.06);if(n){const c=points[1];solid('grey',new THREE.CylinderGeometry(.34,.34,yl-.24,20).translate(c.x,(yl-.24)/2,c.z));}else{const f=S.frame(turn);solid('grey',new THREE.CylinderGeometry(.34,.34,yl-.24,20).translate(f.x,(yl-.24)/2,f.z));}
    for(const [a,e] of [[0,flat[0]],[flat[1],len]]){
      const under=s=>Math.max(GROUND,y(s)-.42);for(const side of [1,-1])strip('grey',S,a,e,s=>[side*w,under(s)],s=>[side*w,Math.max(GROUND,y(s)-.02)]);
      strip('soffit',S,a,e,s=>[-w,under(s)],s=>[w,under(s)],metres());
    }
    for(const side of [1,-1]){
      const o=side*(w-.06),inside=n&&side*((S.dir(0).x*S.dir(1).z-S.dir(0).z*S.dir(1).x))>0,post=(s,oo=o)=>V(S.point(s,oo,y(s)));
      const spans=n?(inside?[[.3,turn-w],[turn+w,len-.1]]:[[.3,turn+w*.95],[turn-w*.95,len-.1]]):[[.3,flat[0]],[flat[0],flat[1]],[flat[1],len-.1]];
      spans.forEach(([a,e],q)=>{const d=S.dir(n?q:0),i=n?q:0,base=S.p[i],at=(s,h)=>{const t=s-S.at0[i];return new THREE.Vector3(base.x+d.x*t-d.z*o,y(s)+h,base.z+d.z*t+d.x*o);};
        const cuts=[a,...flat.filter(v=>v>a+.05&&v<e-.05),e];for(let j=1;j<cuts.length;j++)for(const h of [.98,.52])tube('yellowRail',at(cuts[j-1],h),at(cuts[j],h),.032);
        const c=Math.max(1,Math.round((e-a)/1.5));for(let j=0;j<=c;j++){const s=a+(e-a)*j/c;tube('yellowRail',at(s,-.02),at(s,.98),.028);}});
    }
  });

  // ---- Painted lettering and stripes, floodlights over the southern panel
  const ink='#3d4145',panels=[
    {s0:2.5,s1:16.9,text:'KARIBU TENA JIJI LA NAIROBI',first:true,size:.50},{s0:17.6,s1:40.6,text:'PAMOJA NAWE BARABARANI',first:false,size:.40}];
  function sign(width,h,draw,matrix,name){
    if(typeof document==='undefined')return;const canvas=document.createElement('canvas');canvas.width=4096;canvas.height=Math.round(4096*h/width);if(canvas.height>2048){canvas.width=1024;canvas.height=Math.round(1024*h/width);}
    const c=canvas.getContext('2d');c.scale(canvas.width/width,canvas.width/width);draw(c);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(width,h),enhance(new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:.05,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'plain'));m.applyMatrix4(matrix);m.name='footbridge lettering: '+name;m.receiveShadow=true;m.userData.id=id;group.add(m);
  }
  const oval=(c,x,y,r)=>{c.fillStyle=ink;c.beginPath();c.ellipse(x,y,r*1.62,r,-.06,0,7);c.fill();c.strokeStyle='#d8b22a';c.lineWidth=r*.09;c.beginPath();c.ellipse(x,y,r*1.42,r*.80,-.06,0,7);c.stroke();};
  for(const side of [1,-1])for(const panel of panels){
    // On the west side the northern panel stops at the stair opening.
    const p=side<0&&!panel.first?{...panel,s1:37.4}:panel,w=p.s1-p.s0,h=1.40,f=line.frame(k((p.s0+p.s1)/2)),n=P(-f.d.z*side,f.d.x*side),o=HALF+.012,right=P(n.z,-n.x);
    const matrix=new THREE.Matrix4().makeBasis(new THREE.Vector3(right.x,0,right.z),new THREE.Vector3(0,1,0),new THREE.Vector3(n.x,0,n.z)).setPosition(f.x+n.x*o,DECK+.42,f.z+n.z*o);
    // Seen from the east, the southern end of each panel is on the left.
    const flip=(side===1)!==p.first;
    sign(w,h,c=>{const X=x=>flip?w-x:x;c.fillStyle=ink;for(const a of [.35,1.0]){c.beginPath();for(const [x,y] of [[a,h],[a+.40,h],[a+1.75,0],[a+1.35,0]])c.lineTo(X(x),y);c.fill();}
      oval(c,X(3.35),h*.5,.42);const x0=4.45,x1=w-.5;c.fillStyle=ink;c.textBaseline='middle';c.textAlign='center';let size=p.size*1.35;const font=()=>{c.font=`900 ${size}px Arial, Helvetica, sans-serif`;};font();while(c.measureText(p.text).width>(x1-x0)*.98&&size>.1){size*=.97;font();}c.fillText(p.text,X((x0+x1)/2),h*.54);},matrix,p.text);
    if(p.first)for(let i=0;i<8;i++){const s=k(4.2+i*1.55),y=DECK-.22,a=V(line.point(s,side*(HALF-.05),y)),e=V(line.point(s,side*(HALF+.95),y+.10));tube('steel',a,e,.022);box('steel',s,side*(HALF+.98),y+.16,.20,.13,.30);}
  }
  for(const face of [1,-1]){const m=across(portal,0,14.05);if(face<0)m.multiply(new THREE.Matrix4().makeRotationY(Math.PI));m.multiply(new THREE.Matrix4().makeTranslation(0,0,T/2+.075));sign(3.2,2,c=>oval(c,1.6,1,.62),m,'portal oval');}

  const add=(key,geo)=>{const m=new THREE.Mesh(geo,materials[key]);m.name=id+' · '+key;m.castShadow=m.receiveShadow=true;m.userData.id=id;group.add(m);};
  for(const key of Object.keys(materials)){
    const list=solids.get(key)||[],q=quads.get(key);
    if(q){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(q.uv,2));g.computeVertexNormals();list.push(g);}
    if(!list.length){materials[key].dispose();continue;}
    const g=mergeGeometries(list);list.forEach(x=>x.dispose());if(!g)throw new Error('Invalid footbridge batch '+key);add(key,g);
  }
  return layout;
}
