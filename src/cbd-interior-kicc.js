// Interior spaces of the KICC, set inside its mapped outlines. Metres throughout.
import * as THREE from 'three';
import {FloorMesh,P,cabinet,chair,contains,desk,dogleg,lerp,next,person,plant,room,shot,toilets,troffer,vary,wall} from './campus-interior-kit.js';
import {cbdInteriors,amphitheatreSeats} from './cbd-interior-data.js';
import {ways,ringOf} from './cbd-spatial.js';

const polar=(r,a)=>P(Math.cos(a)*r,Math.sin(a)*r),disc=(r,n=72,turn=0)=>Array.from({length:n},(_,i)=>polar(r,turn+i/n*Math.PI*2)),inward=a=>Math.atan2(Math.cos(a),Math.sin(a));
/** The mapped outline with its centre at the origin; the plenary block is turned square. */
export function kiccEnvelope(level){
  const ring=ringOf(ways.get(level.way).geometry),xs=ring.map(p=>p.x),zs=ring.map(p=>p.z);
  if(level.kind!=='ballroom'){const c=P((Math.max(...xs)+Math.min(...xs))/2,(Math.max(...zs)+Math.min(...zs))/2);return ring.map(p=>P(p.x-c.x,p.z-c.z));}
  // Longest side along x, origin at the block's centre.
  let best=0,a=null,b=null;ring.forEach((p,i)=>{const q=next(ring,i),l=Math.hypot(q.x-p.x,q.z-p.z);if(l>best){best=l;a=p;b=q;}});
  const u=(b.x-a.x)/best,v=(b.z-a.z)/best,out=ring.map(p=>P((p.x-a.x)*u+(p.z-a.z)*v,(p.z-a.z)*u-(p.x-a.x)*v)),ox=out.map(p=>p.x),oz=out.map(p=>p.z),cx=(Math.max(...ox)+Math.min(...ox))/2,cz=(Math.max(...oz)+Math.min(...oz))/2;
  return out.map(p=>P(p.x-cx,p.z-cz));
}
function ringSlab(m,key,r0,r1,y,depth,overhead=false,a0=0,a1=Math.PI*2){
  if(a1-a0>6.28){m.slab(key,disc(r1),y,depth,r0>0?[disc(r0).reverse()]:[],overhead);return;}
  const n=Math.max(3,Math.ceil((a1-a0)*r1/1.2)),out=[];for(let i=0;i<=n;i++)out.push(polar(r1,a0+(a1-a0)*i/n));for(let i=n;i>=0;i--)out.push(polar(r0,a0+(a1-a0)*i/n));m.slab(key,out,y,depth,[],overhead);
}
function roundWall(m,key,r,y0,y1,{thick=.2,gaps=[],overhead=false,n=72}={}){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,c=(a+b)/2;if(gaps.some(([g,w])=>Math.abs(Math.atan2(Math.sin(c-g),Math.cos(c-g)))*r<w/2))continue;m.edge(key,polar(r,a),polar(r,b),(y0+y1)/2,y1-y0,thick,overhead);}}

function amphitheatre(m){
  const R=21,aisles=9,occupied=.26;m.slab('screed',disc(R+.6),0,.3);m.slab('ruby',disc(6.6),.02,.03);
  // Three balconies: rows by radius and height, then trimmed to the published total.
  const tiers=[{r0:8.2,rows:4,y0:.45,rise:.34},{r0:12.3,rows:4,y0:2.5,rise:.42},{r0:16.4,rows:4,y0:4.9,rise:.48}],pitch=.94,rows=[];
  tiers.forEach((t,k)=>{
    for(let j=0;j<t.rows;j++){const r=t.r0+j*pitch,y=t.y0+j*t.rise,gap=1.15/r;rows.push({r,y,k,n:0,gap});ringSlab(m,k?'greyCarpet':'ruby',r-.42,r+.52,y,j||k?t.rise+.1:t.y0);}
    const front=t.r0-.5;if(k){ringSlab(m,'plankCeiling',front-.05,t.r0+t.rows*pitch,t.y0-.12,.16);roundWall(m,'batten',front,t.y0-.35,t.y0+.82,{thick:.14});roundWall(m,'chrome',front,t.y0+.86,t.y0+.92,{thick:.07});roundWall(m,'plaster',t.r0+.2,tiers[k-1].y0+tiers[k-1].rise*3+.1,t.y0-.2,{thick:.16,gaps:Array.from({length:aisles},(_,i)=>[i/aisles*Math.PI*2,1.3]),overhead:k===2});}
  });
  const room=q=>Math.floor((Math.PI*2/aisles-q.gap)*q.r/.545);let total=0;for(const q of rows){q.n=room(q)*aisles;total+=q.n;}
  // Drop seats evenly from the ends of the back rows until 771 remain.
  let spare=total-amphitheatreSeats;if(spare<0)throw new Error('Amphitheatre rows cannot hold the published seats');for(let i=rows.length-1;spare>0;i=i?i-1:rows.length-1){const cut=Math.min(spare,aisles,rows[i].n);rows[i].n-=cut;spare-=cut;}
  let seats=0;for(const q of rows){const each=Array.from({length:aisles},(_,s)=>Math.floor(q.n/aisles)+(s<q.n%aisles?1:0));each.forEach((n,s)=>{for(let i=0;i<n;i++){const a=(s+.5)/aisles*Math.PI*2+(i-(n-1)/2)*.545/q.r,p=polar(q.r,a);chair(m,p.x,p.z,{y:q.y,color:'ruby',facing:inward(a),style:'theatre'});seats++;if(vary(seats*1.7)<occupied*(q.k?.8:1.4))person(m,p.x,p.z,{facing:inward(a),seated:true,y:q.y-.02});}});}
  m.seats=seats;
  for(const t of tiers)for(let s=0;s<aisles;s++)for(let j=0;j<t.rows*2-1;j++){const a=s/aisles*Math.PI*2,p=polar(t.r0-.2+j*pitch/2,a);m.box('oak',p.x,t.y0+j*t.rise/2+.05,p.z,pitch/2,.1,1.05,-a);}
  // Round floor: a chair's table and two arcs of delegates' desks with microphones.
  for(let i=0;i<20;i++){const a=.55+i/19*(Math.PI*2-1.1)+Math.PI/2,p=polar(5.2,a);m.box('walnut',p.x,.74,p.z,1.42,.06,.55,inward(a));m.box('walnut',p.x-Math.cos(a)*.25,.38,p.z-Math.sin(a)*.25,1.4,.72,.04,inward(a));const c=polar(5.95,a);chair(m,c.x,c.z,{color:'navy',facing:inward(a),style:'covered'});m.box('black',p.x,.9,p.z,.03,.28,.03);if(i%3!==1)person(m,c.x,c.z,{facing:inward(a),seated:true});}
  m.box('walnut',0,.45,3.3,4.4,.9,.75);m.box('oak',0,.92,3.3,4.6,.05,.9);for(const x of [-1.4,0,1.4]){chair(m,x,4.2,{color:'black',style:'covered'});person(m,x,4.2,{seated:true});m.box('black',x,1.08,3.35,.03,.3,.03);}m.box('walnut',-3.4,.6,1.6,.7,1.2,.5,.5);person(m,-3.65,2.05,{facing:.5});
  // Shell: timber-lined wall, interpreters' booths and the ribbed cone overhead.
  roundWall(m,'batten',R+.2,0,2.5,{gaps:[[Math.PI/2,3],[-Math.PI/2,3],[0,3],[Math.PI,3]]});roundWall(m,'batten',R+.2,2.5,9,{overhead:true});
  for(let i=0;i<10;i++){const a=Math.PI+.42+i*.085*1.9,p=polar(R-.15,a);m.box('glass',p.x,7.75,p.z,2.2,1.1,.05,inward(a),true);m.box('walnut',p.x,6.95,p.z,2.4,.5,.14,inward(a),true);}
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2,b=(i+1)/24*Math.PI*2,p=polar(R+.3,a),q=polar(R+.3,b),s=polar(1.6,a),t=polar(1.6,b),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([p.x,9,p.z,q.x,9,q.z,t.x,18.5,t.z,p.x,9,p.z,t.x,18.5,t.z,s.x,18.5,s.z],3));g.computeVertexNormals();m.mesh(i%2?'plankCeiling':'walnut',g,true);m.beam('oak',[p.x,8.9,p.z],[s.x,18.4,s.z],.42,.2,true);const l=polar(9+(i%3)*3.4,a+.13),y=9+(R-9-(i%3)*3.4)*.49;m.box('amber',l.x,y-.5,l.z,.34,.06,.34,0,true);}
  m.slab('bright',disc(1.7,24),18.5,.05,[],true);ringTruss(m,7.4,7.2);
  m.caption('Round floor',0,.4,4);m.caption('First balcony',0,-9.6,4);m.caption('Second balcony',0,-13.7,4);m.caption('Third balcony',0,-17.8,4);
  return [shot('From the third balcony',[0,8.3,18.6],[0,1.5,-6]),shot('Delegates’ floor',[-1.6,1.62,5.7],[2,3.2,-14]),shot('Second balcony aisle',[14.3,5,-.4],[-6,1.8,1]),shot('Under the cone',[2.5,1.7,6.2],[-3,11,-9])];
}
function ringTruss(m,r,y){roundWall(m,'black',r,y,y+.09,{thick:.09,overhead:true,n:36});for(let i=0;i<12;i++){const p=polar(r,i/12*Math.PI*2);m.round('black',p.x,y-.18,p.z,.26,.36,true);m.box('amber',p.x,y-.37,p.z,.2,.03,.2,0,true);}}

function ballroom(m){
  // 2,444 m²: a 89.2 × 27.4 m floor, parted 1,400 : 1,044 by a folding wall.
  const D=27.4,W=2444/D,x0=-W/2,x1=W/2,z0=-15.1,z1=z0+D,split=x0+1400/D,H=8.2;m.ceiling=H;m.slab('screed',m.ring,0,.3);m.rect('maroon',x0,z0,x1,z1,.02,.04);m.area=W*D;
  const c=[P(x0,z0),P(x1,z0),P(x1,z1),P(x0,z1)],doors=n=>Array.from({length:n},(_,i)=>({at:W*(i+.5)/n,w:2.1,h:2.4,double:true,label:i===0?'TSAVO':undefined}));
  wall(m,c[0],c[1],{color:'batten',openings:doors(3)});wall(m,c[1],c[2],{color:'batten',openings:[{at:4,w:1.8,h:2.3,double:true}]});wall(m,c[2],c[3],{color:'batten',openings:doors(6)});wall(m,c[3],c[0],{color:'batten'});
  // Stage at the larger end, rows of chairs in front, round tables beyond the parting line.
  m.rect('walnut',x0+.4,-10,x0+7.2,10,1.05,1.05);m.box('curtain',x0+.5,4.2,0,.2,6.2,20);m.box('screenGlow',x0+.66,4.4,0,.06,3.4,8.6);for(const z of [-7.4,7.4])m.box('screenGlow',x0+.9,4.4,z,.06,2.4,4.2);for(let i=0;i<4;i++)m.box('walnut',x0+7.35+i*.3,.13*(4-i)-.0,8.4,.3,.26*(4-i),1.6);
  m.box('walnut',x0+5.6,1.65,-6.5,.55,1.2,.75);person(m,x0+5,-6.5,{facing:-Math.PI/2,y:1.05});for(let i=0;i<5;i++){m.box('white',x0+3.8,1.8,-2.6+i*1.5,.8,.05,1.45);chair(m,x0+3,-2.6+i*1.5,{y:1.05,color:'navy',facing:-Math.PI/2,style:'covered'});if(i!==3)person(m,x0+3,-2.6+i*1.5,{facing:-Math.PI/2,seated:true,y:1.05});}
  let seats=0;for(let r=0;r<20;r++)for(let i=0;i<46;i++){const z=-13.6+i*.56+(i>21?1.05:0);if(z>z1-1.2)continue;const x=x0+11+r*1.02;if(x>split-2)continue;m.soft('ruby',x,.46,z,.44,.08,.44);m.soft('ruby',x+.22,.78,z,.06,.44,.42);m.box('chrome',x,.22,z,.36,.44,.36);seats++;if(vary(seats*2.3)<.3)person(m,x,z,{facing:Math.PI/2,seated:true});}m.seats=seats;
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){const x=split+4.6+i*6.1,z=-11.6+j*6.6;if(x>x1-2)continue;m.round('white',x,.75,z,1.8,.05);m.round('white',x,.38,z,1.55,.72);m.round('leaf',x,.92,z,.24,.3);for(let k=0;k<9;k++){const a=k/9*Math.PI*2,p=polar(1.35,a);chair(m,x+p.x,z+p.z,{color:'white',facing:inward(a),style:'covered'});if(vary(i*31+j*7+k)<.45)person(m,x+p.x,z+p.z,{facing:inward(a),seated:true});}}
  // Folding partition, parked open along the north wall.
  for(let i=0;i<9;i++)m.box('oak',split+(i%2?.12:-.12),H/2-.2,z0+.5+i*.34,.09,H-.5,1.2,.25,i>2);m.box('steel',split,H-.12,(z0+z1)/2,.3,.24,D,0,true);
  m.rect('ceilingTile',x0,z0,x1,z1,H+.12,.12,true);for(let i=0;i<13;i++)for(let j=0;j<4;j++){const x=x0+3.4+i*6.1,z=-11.6+j*6.7;if(x>x1-2)continue;m.box('plankCeiling',x,H-.35,z,3.6,.12,3.4,0,true);m.box('amber',x,H-.43,z,1.7,.04,1.7,0,true);}for(let i=0;i<6;i++){const x=x0+8+i*13;if(x<x1)for(const z of [z0+.35,z1-.35])m.box('rawConcrete',x,H/2,z,.8,H,.7);}
  // Foyer along the south side, inside the mapped outline.
  for(let i=0;i<7;i++){const x=x0+7+i*11;if(contains(m.ring,P(x,z1+2.2))){plant(m,x,z1+.6);if(i%2)person(m,x+2,z1+2,{facing:i});}}for(let i=0;i<14;i++){const x=x0+8+i*4.6;if(contains(m.ring,P(x,z1+2.4))&&vary(i+3)>.45)person(m,x,z1+2.4,{facing:vary(i)*6});}
  m.caption('Tsavo A',split-13,8,6);m.caption('Tsavo B',split+15,8,6);m.caption('Stage',x0+3.8,-8.5,4);if(contains(m.ring,P(0,z1+3)))m.caption('Foyer',0,z1+2.4,5);
  return [shot('From the back of the rows',[split-3,1.9,3.2],[x0+4,3,-1]),shot('On the stage',[x0+6.4,2.7,2.2],[split,1.2,0]),shot('Banquet end',[x1-2.2,1.75,11.5],[split,1.6,-5]),shot('Parting line',[split+2,1.7,12],[split-4,3,-14])];
}

function core(m,{doors=5}={}){
  // Five lifts face one another across a lift hall, with stairs and washrooms behind.
  const H=m.ceiling;for(const [a,b,o] of [[P(-5.6,-5.4),P(5.6,-5.4),[]],[P(5.6,-5.4),P(5.6,5.4),[{at:5.4,w:2.4,h:2.4,type:'gap'}]],[P(5.6,5.4),P(-5.6,5.4),[{at:2,w:1,label:'STAIR'}]],[P(-5.6,5.4),P(-5.6,-5.4),[{at:5.4,w:2.4,h:2.4,type:'gap'}]]])wall(m,a,b,{openings:o,color:'ivory',thick:.24});
  let n=0;for(const side of [-1,1]){const z=side*1.45;wall(m,P(-5.6,z),P(5.6,z),{color:'greyTile',thick:.18});const xs=side<0?[-3.6,0,3.6]:[-1.8,1.8];for(const x of xs){if(n++>=doors)break;m.box('chrome',x,1.08,z-side*.11,1.15,2.16,.05);m.box('black',x,1.08,z-side*.14,.02,2.12,.02);m.box('steel',x,2.24,z-side*.1,1.4,.14,.08);m.box('amber',x+.85,1.15,z-side*.1,.09,.16,.03);}}m.lifts=n;
  dogleg(m,-3.9,3.7,2.4,3.2,{steps:8,run:.25});toilets(m,2.8,3.6,4.6,3,3);m.rect('polished',-5.5,-1.3,5.5,1.3,.02,.03);for(const x of [-3,0,3])troffer(m,x,0,H-.06);cabinet(m,-3.6,-4.9,3,{});cabinet(m,1.6,-4.9,3,{});
}
function lobby(m){
  const H=5;m.ceiling=H;m.slab('screed',m.ring,0,.3);m.slab('polished',disc(15.4),.03,.05);const glassR=13.6;
  roundWall(m,'glass',glassR,.1,2.5,{thick:.04,gaps:[[Math.PI,4],[Math.PI/2,3.4],[0,3.4]]});roundWall(m,'glass',glassR,2.5,H,{thick:.04,overhead:true});for(let i=0;i<36;i++){const p=polar(glassR,i/36*Math.PI*2);m.box('brown3',p.x,1.25,p.z,.1,2.5,.16,-i/36*Math.PI*2);}
  for(let i=0;i<18;i++){const p=polar(19.4,i/18*Math.PI*2);if(contains(m.ring,p))m.round('rawConcrete',p.x,1.25,p.z,.86,2.5);const q=polar(8.9,(i+.5)/18*Math.PI*2);if(i%2)m.round('rawConcrete',q.x,1.25,q.z,.7,2.5);if(i%2)m.round('rawConcrete',q.x,(H+2.5)/2,q.z,.7,H-2.5,true);}
  core(m);for(let i=0;i<8;i++){const a=Math.PI-.36+i*.103,p=polar(10.6,a);m.box('walnut',p.x,.55,p.z,1.14,1.1,.55,inward(a));m.box('oak',p.x,1.12,p.z,1.2,.05,.8,inward(a));}for(const a of [Math.PI-.2,Math.PI+.12]){const p=polar(9.6,a);person(m,p.x,p.z,{facing:inward(a)+Math.PI});}
  for(const a of [.7,1.1,-.7,-1.1,2.2,-2.2]){const p=polar(11.7,a);m.soft('blue',p.x,.4,p.z,2,.42,.85,inward(a));m.soft('blue',p.x+Math.cos(a)*.36,.76,p.z+Math.sin(a)*.36,2,.56,.2,inward(a));if(a>0)person(m,p.x,p.z,{facing:inward(a),seated:true});const q=polar(12.7,a+.16);plant(m,q.x,q.z);}
  for(let i=0;i<11;i++){const a=i*.93+.3,p=polar(7.4+vary(i)*4.4,a);if(Math.abs(p.x)<6.4&&Math.abs(p.z)<6.4)continue;person(m,p.x,p.z,{facing:vary(i+9)*6});}
  m.slab('plankCeiling',disc(15.4),H+.1,.1,[],true);for(let i=0;i<18;i++){const p=polar(11.2,i/18*Math.PI*2);m.box('amber',p.x,H-.03,p.z,.5,.04,.5,0,true);}
  m.caption('Reception',-10.4,3.3,4);m.caption('Lifts',0,0,3.4);m.caption('Entrance',-14.9,0,3.4);
  return [shot('Coming in',[-11.3,1.65,-5.2],[-7.4,1.5,3.4]),shot('Lift hall',[-7.6,1.65,.3],[4,1.5,-.4]),shot('Seating by the glass',[5.4,1.65,10.6],[12,1.3,3])];
}
function office(m){
  const N=18,turn=.09,R=16,inner=7.9,mid=9.6,H=2.9;m.ceiling=H;m.slab('screed',disc(16.8,N,turn),0,.3);m.slab('greyCarpet',disc(R,N,turn),.02,.03);const v=disc(R,N,turn);
  // Outer wall: a waist-high sill below a strip of windows in every facet.
  v.forEach((a,i)=>{const b=next(v,i);m.edge('ivory',a,b,.42,.84,.24);m.edge('glass',a,b,1.7,1.7,.03,true);m.edge('ivory',a,b,2.72,.36,.24,true);for(let j=0;j<3;j++){const p=lerp(a,b,j/3);m.box('brown3',p.x,1.7,p.z,.09,1.74,.12,-Math.atan2(b.z-a.z,b.x-a.x),true);}});
  core(m);
  // Nine wedge rooms open onto the ring corridor.
  const rooms=9;for(let i=0;i<rooms;i++){
    const a0=turn+i/rooms*Math.PI*2,a1=turn+(i+1)/rooms*Math.PI*2,am=(a0+a1)/2,p=polar(mid,a0),q=polar(R-.1,a0);wall(m,p,q,{thick:.12});
    const s=polar(mid,a0),t=polar(mid,a1),L=Math.hypot(t.x-s.x,t.z-s.z);wall(m,s,t,{glass:i%3===0,out:1,openings:[{at:L/2,w:.95,label:i%3===0?'MEETING':'OFFICE '+(i+1)}]});
    const at=(r,d)=>{const g=polar(r,am);return P(g.x-Math.sin(am)*d,g.z+Math.cos(am)*d);};
    if(i%3===0){const c=at(13.1,0);m.box('walnut',c.x,.74,c.z,3.8,.06,1.3,inward(am));m.box('black',c.x,.36,c.z,2.6,.7,.3,inward(am));for(const k of [-1.3,0,1.3])for(const g of [-1,1]){const h=at(13.1+g*1.05,k);chair(m,h.x,h.z,{color:'black',facing:inward(am)+(g>0?0:Math.PI),style:'covered'});if((k+g+i)%2)person(m,h.x,h.z,{facing:inward(am)+(g>0?0:Math.PI),seated:true});}m.caption('Meeting room',c.x,c.z,3.6);}
    else{for(const k of [-1.5,1.5]){const d=at(13.2,k);desk(m,d.x,d.z,{facing:inward(am),occupied:(i+(k>0))%3!==0});}const w=at(15.3,0);plant(m,w.x,w.z,.8);m.caption('Office',at(13,0).x,at(13,0).z,3);}
    const l=at(12.8,0);troffer(m,l.x,l.z,H-.05);
  }
  m.slab('ceilingTile',disc(16.6,N,turn),H+.1,.1,[],true);for(let i=0;i<12;i++){const p=polar(8.7,i/12*Math.PI*2);m.box('bright',p.x,H-.03,p.z,.5,.04,.5,0,true);}for(let i=0;i<4;i++){const a=i*1.55+.4,p=polar(8.6,a);person(m,p.x,p.z,{facing:-a});}
  m.caption('Lift hall',0,0,3.4);const a=turn+1.5/rooms*Math.PI*2,b=turn+.5/rooms*Math.PI*2,at=(r,g,d=0)=>[Math.cos(g)*r-Math.sin(g)*d,1.62,Math.sin(g)*r+Math.cos(g)*d];
  return [shot('Ring corridor',at(8.7,-.35),at(8.7,.6)),shot('Corner office',at(10.2,a,-1.2),at(16,a,.8)),shot('Meeting room',at(10.3,b,1.6),at(15,b,-.8)),shot('Lift hall',[-5.2,1.6,.1],[5,1.5,-.2])];
}
function deck(m){
  const R=13.2,N=18;m.ceiling=30;m.slab('concrete',disc(R,N,.09),0,.4);roundWall(m,'steel',R-.25,1.02,1.09,{thick:.07,n:54});roundWall(m,'steel',R-.25,.52,.56,{thick:.05,n:54});for(let i=0;i<36;i++){const p=polar(R-.25,i/36*Math.PI*2);m.box('steel',p.x,.55,p.z,.06,1.1,.06);}
  ringSlab(m,'gold',7.6,8,.03,.03);for(const x of [-1.5,1.5])m.box('white',x,.02,0,.55,.03,5.4);m.box('white',0,.02,0,2.6,.03,.55);
  // Stair head, floodlights, telescopes and visitors at the rail.
  room(m,0,-10.4,3.2,2.2,{door:'s',label:'EXIT',color:'rawConcrete'});m.rect('rawConcrete',-1.8,-11.6,1.8,-9.2,2.75,.2);for(let i=0;i<8;i++){const p=polar(9.2,i/8*Math.PI*2+.2);m.round('gold',p.x,.12,p.z,.24,.24);}
  for(const a of [.6,2.4,3.6]){const p=polar(12,a);m.round('steel',p.x,.6,p.z,.09,1.2);m.barrel('greySteel',p.x,1.28,p.z,.2,.7,-a);}for(let i=0;i<16;i++){const a=i*.41+.35,r=11.9-vary(i)*.7;if(Math.abs(a-4.71)<.35)continue;const p=polar(r,a);person(m,p.x,p.z,{facing:-a-Math.PI/2+(vary(i+4)>.75?2.4:0)});}
  for(const [a,r,h] of [[.95,10.6,6],[2.8,10.8,4.6],[4.1,10.4,5]]){const p=polar(r,a);m.round('white',p.x,h/2,p.z,.12,h);}
  m.caption('Helipad',0,3.9,4);m.caption('Stair',0,-8.4,3);
  return [shot('Beside the rail',[9.4,1.65,5.2],[-4,1.2,-3]),shot('From the stair head',[0,1.65,-8.3],[1,1,8])];
}
const spaces={amphitheatre,ballroom,lobby,office,deck};
export function buildKiccFloor(id,level,eye=false){
  const ring=kiccEnvelope(level),model=new FloorMesh(ring,eye),views=spaces[level.kind](model,level),object=model.finish();
  const bounds=new THREE.Box2().setFromPoints(ring.map(p=>new THREE.Vector2(p.x,p.z))),center=bounds.getCenter(new THREE.Vector2()),size=bounds.getSize(new THREE.Vector2());object.position.set(-center.x,0,-center.y);
  return {object,views,center,size,width:size.length(),counts:{seats:model.seats||0,lifts:model.lifts||0,area:model.area||0,people:model.people},setEye(v){model.enclosure.visible=v;model.captions.visible=!v;},dispose(){model.dispose();}};
}
export {cbdInteriors};
