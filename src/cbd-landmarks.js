// Architectural models of the CBD landmarks, fitted to their mapped outlines.
// Plans come from OpenStreetMap; storey heights, bays, finishes and roof shapes are
// read by proportion from the photographs named in docs/CBD.md, not surveyed.
import * as THREE from 'three';
import {Model} from './campus-architecture.js';
import {enhance} from './realism.js';

/** What each model shows and how far the evidence goes. */
export const profiles={
  kicc:{summary:'Eighteen-sided terracotta-banded tower under a flared bronze saucer, a separate ribbed cone over the amphitheatre and the low plenary block.',confidence:'Photo-referenced from City Square and Kencom; plenary roof assumed'},
  times_tower:{summary:'Pale precast corner piers around recessed dark-glass bays, tied together by a stepped concrete crown.',confidence:'Photo-referenced south and west fronts; the others assumed alike'},
  parliament:{summary:'Sandstone ranges round a court, slim clock tower, square-columned portico and rubble-stone chamber with a cantilevered white relief box.',confidence:'Photo-referenced street fronts and aerial; the relief is an abstract pattern'},
  bunge_tower:{summary:'Glazed office slab with pale vertical fins and a stylised shield on its long front, above a five-storey podium.',confidence:'Height and outline mapped; elevations follow published descriptions, not a photograph'},
  city_hall:{summary:'White classical front with a pedimented portico, tile roofs and a dark stone clock tower with a white lantern.',confidence:'Photo-referenced City Hall Way front and roof; courtyard side assumed'},
  supreme_court:{summary:'Ashlar sandstone front to City Square with a pedimented six-column portico, recessed balconies, arched first-floor windows and tile-roofed ranges round two courts.',confidence:'Photo-referenced City Square front; roofs from imagery; other fronts repeat it'},
  teleposta:{summary:'Three cream slabs with dark finned window walls meeting at a core, the south-west one tallest beside the lattice mast, over a banded podium.',confidence:'Photo-referenced; which rear arm is taller is read from two views'},
  kencom:{summary:'Eleven storeys of ribbon windows in a pale frame around a mapped light well.',confidence:'Outline and storeys mapped; elevations assumed'},
  nyayo_house:{summary:'Two ochre slabs with half-round corner shafts and brown gridded window walls, joined by a core.',confidence:'Photo-referenced from Uhuru Park; rear assumed to repeat it'},
  national_archives:{summary:'Cream classical bank front with red-brown columns, deep entablature and set-back attic.',confidence:'Photo-referenced front; sides simplified'},
  nairobi_station:{summary:'Rubble-stone front with a row of tile gables, three entrance arches and a lettered canopy.',confidence:'Photo-referenced front and roofscape; number of gables estimated'},
  railway_museum:{summary:'Low museum shed under a corrugated roof.',confidence:'Mapped outline; elevations assumed'},
  holy_family:{summary:'Cross-shaped church with its main front to the west: a pentagonal frame of timber slats and pierced screens on every arm, a slender bell tower and a round baptistery on splayed struts.',confidence:'Photo-referenced west front and south-east aerial; published size 71.6 by 40.2 m, walls 18.3 m, tower 61 m'},
  im_bank_tower:{summary:'Blue glass tower with rounded flanks, close vertical ribs and four corner shafts ending in spires, on a mapped podium.',confidence:'Mapped building parts and heights; ribs photo-referenced'},
  afya_centre:{summary:'Slim office tower with pale bands and window strips.',confidence:'Outline and 21 storeys mapped; elevations assumed'},
  harambee_house:{summary:'Government offices with deep horizontal bands and recessed windows.',confidence:'Outline and 13 storeys mapped; elevations assumed'},
  hilton:{summary:'Round tower of cream ribs and window bands with a glass lift shaft, above a finned podium with roof court.',confidence:'Photo-referenced from KICC'},
  cbk_pension:{summary:'Twin blue-glass blades framed in white, their sloping tops covered by gold lattice.',confidence:'Photo-referenced from the south; plan split between the blades estimated'},
  coop_house:{summary:'Waisted stone side walls either side of black glass fronts.',confidence:'Photo-referenced from KICC and the south'},
  treasury:{summary:'Pair of ochre gridded blocks with solid end shafts and teal roof edges.',confidence:'Photo-referenced from KICC'},
  central_bank:{summary:'Cluster of grey pavilions with pyramid roofs around pale service towers.',confidence:'Photo-referenced from KICC; pavilion positions estimated within the outline'},
  national_bank:{summary:'Dark brown gridded slab between tall cream end walls.',confidence:'Photo-referenced from KICC'}
};

const finishes={ // surface map, colour, roughness
  terra:['render',0xb4807a,.85],bronze:['cladding',0x4a3d35,.75],bronzeLight:['cladding',0x6b594c,.8],courtConcrete:['cladding',0x97877a,.92],
  precast:['cladding',0xd3d2ca,.85],precastDark:['cladding',0xa9aaa5,.9],sand:['cladding',0xd9ba8c,.88],sandDark:['cladding',0xc39f70,.9],tan:['cladding',0xc8a986,.88],ochre:['render',0xdcc394,.85],ochreDark:['render',0xc2a56f,.88],
  brownGrid:['render',0x5b4231,.85],butter:['render',0xf0d8aa,.85],cream:['render',0xe9dfc4,.85],creamBand:['render',0xddd0ae,.85],pure:['render',0xffffff,.8],tile:['terracotta',0xdbb49f,.92],darkStone:['rubble',[.62,.72,.86],.95],stoneBlock:['rubble',[.95,1.08,1.26],.95],
  redBrown:['render',0xa35b4d,.8],sage:['render',0xcecbb0,.88],timber:['roofMetal',0x8a5638,.8],screenGrey:['render',0x9aa08a,.9],strut:['cladding',0x8b9199,.8],greyRoof:['roofMetal',0xaeb4b8,.8],teal:['roofMetal',0x6fa3a6,.7],
  bankGrey:['cladding',0x9a9ea2,.88],gold:['roofMetal',0xe0b63c,.5],flat:['roof',0xcfcac0,.95],mustard:['render',0xdcc083,.85],stoneFace:['cladding',0xe0d3bc,.85],museumRoof:['roofMetal',0xa05a48,.9],maroon:['cladding',0x8a4a42,.85],pinkWall:['render',0xe3b2a4,.85],louvre:['cladding',0xc9bfa6,.85],brickRed:['render',0xb0563c,.88],greyWall:['cladding',0xc3c6c7,.85],greenRoof:['roofMetal',0x4f8f7f,.7],greenCourt:['grass',0xffffff,1],whiteRoof:['roofMetal',0xf3f4f3,.6],deckTop:['render',0xcbbba4,.95]
};
const glazing={blueGlass:[0x2d6ea6,.08],nightGlass:[0x1a2b38,.07],blackGlass:[0x12161b,.06],greyGlass:[0x5b7482,.1],skyGlass:[0x4f8fb8,.09],greenGlass:[0x2f6a63,.08],deepBlue:[0x3a6c9c,.07]};
const plains={ink:0x23272a,rail:0x55595b,white:0xf4f2ec,steel:0xb9bdbd,blueRib:0x2f6f9f,green:0x2f6b57,whiteFrame:0xe9ecee,lattice:0x9b968a,frame:0x3b3e40,cross:0xc8c29a,red:0xa3332c};

export class CityModel extends Model{
  material(key){
    if(this.materials.has(key))return this.materials.get(key);
    let m;
    if(key==='glass')m=enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.08,metalness:.35,envMapIntensity:1.1}),'pane');
    else if(finishes[key]){const [map,color,roughness]=finishes[key];m=this.surfaces.base(map,{roughness,side:THREE.DoubleSide});if(Array.isArray(color))m.color.setRGB(...color);else m.color.set(color);}
    else if(glazing[key])m=enhance(new THREE.MeshStandardMaterial({color:glazing[key][0],roughness:glazing[key][1],metalness:.5,envMapIntensity:1.25,side:THREE.DoubleSide}),'plain');
    else if(plains[key]!==undefined)m=enhance(new THREE.MeshStandardMaterial({color:plains[key],roughness:.6}),'plain');
    else return super.material(key);
    this.materials.set(key,m);return m;
  }
}

// ------------------------------------------------------------- helpers
const P=(x,z)=>({x,z}),mix=(a,b,t)=>P(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t),far=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const signOf=r=>{let s=0;r.forEach((a,i)=>{const b=r[(i+1)%r.length];s+=a.x*b.z-b.x*a.z;});return s>=0?1:-1;};
/** Edges of any ring with outward normals, whatever its winding. */
const sides=(m,r)=>m.edges(signOf(r)===m.sign?r:[...r].reverse());
const middle=r=>P(r.reduce((s,p)=>s+p.x,0)/r.length,r.reduce((s,p)=>s+p.z,0)/r.length);
/** Move every side of a ring inwards by d. */
function shrink(r,d){
  const s=signOf(r),n=r.length;
  return r.map((p,i)=>{
    const a=r[(i+n-1)%n],b=r[(i+1)%n],u=[p.x-a.x,p.z-a.z],v=[b.x-p.x,b.z-p.z],lu=Math.hypot(...u)||1,lv=Math.hypot(...v)||1;
    const n1=[-s*u[1]/lu,s*u[0]/lu],n2=[-s*v[1]/lv,s*v[0]/lv],k=1+n1[0]*n2[0]+n1[1]*n2[1],q=d/Math.max(.35,k);
    return P(p.x+(n1[0]+n2[0])*q,p.z+(n1[1]+n2[1])*q);
  });
}
const strip=(e,t0,t1,d0,d1)=>[e.at(t0,-d0),e.at(t1,-d0),e.at(t1,-d1),e.at(t0,-d1)];
const circle=(c,r,n,turn=0)=>Array.from({length:n},(_,i)=>P(c.x+Math.cos(turn+i/n*Math.PI*2)*r,c.z+Math.sin(turn+i/n*Math.PI*2)*r));
const LIFT=.20; // Model.quad takes world heights; prisms and boxes add this base
const v3=(p,y)=>[p.x,y+LIFT,p.z];
function frustum(m,key,a,ya,b,yb){a.forEach((p,i)=>{const j=(i+1)%a.length,l=far(p,a[j]),h=Math.hypot(yb-ya,far(p,b[i]));m.quad(key,v3(p,ya),v3(a[j],ya),v3(b[j],yb),v3(b[i],yb),[[0,0],[l,0],[l,h],[0,h]]);});}
function lid(m,key,r,y){for(const ids of THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(p.x,p.z)),[])){const t=ids.map(i=>r[i]);m.tri(key,...t.map(p=>v3(p,y)),t.map(p=>[p.x,p.z]));}}
/** Ridge from the middle of a–b to the middle of d–c. */
function gable(m,key,[a,b,c,d],y,rise,end){
  const r=mix(a,b,.5),s=mix(d,c,.5),l=far(a,d),w=Math.hypot(far(a,r),rise);
  m.quad(key,v3(a,y),v3(r,y+rise),v3(s,y+rise),v3(d,y),[[0,0],[w,0],[w,l],[0,l]]);m.quad(key,v3(b,y),v3(c,y),v3(s,y+rise),v3(r,y+rise),[[0,0],[0,l],[w,l],[w,0]]);
  if(end)for(const [p,q,t] of [[a,b,r],[d,c,s]]){const k=far(p,q);m.tri(end,v3(p,y),v3(q,y),v3(t,y+rise),[[0,0],[k,0],[k/2,rise]]);}
}
/** Hipped roof over four corners, longest pair a–b, with an oversailing eave. */
function hip(m,key,corners,y,rise,over=.6,fascia='pure'){
  let [a,b,c,d]=shrink(corners,-over);if(far(b,c)>far(a,b))[a,b,c,d]=[b,c,d,a];
  const L=far(a,b),D=far(b,c),k=Math.min(.499,D/2/L),r=mix(mix(a,d,.5),mix(b,c,.5),k),s=mix(mix(a,d,.5),mix(b,c,.5),1-k),w=Math.hypot(D/2,rise);
  m.quad(key,v3(a,y),v3(b,y),v3(s,y+rise),v3(r,y+rise),[[0,0],[0,L],[w,L*(1-k)],[w,L*k]]);m.quad(key,v3(c,y),v3(d,y),v3(r,y+rise),v3(s,y+rise),[[0,L],[0,0],[w,L*k],[w,L*(1-k)]]);
  m.tri(key,v3(b,y),v3(c,y),v3(s,y+rise),[[0,0],[0,D],[w,D/2]]);m.tri(key,v3(d,y),v3(a,y),v3(r,y+rise),[[0,0],[0,D],[w,D/2]]);
  m.prism(fascia,[a,b,c,d],y-.32,y-.02);
}
/** True where a neighbour leaves no room for trim along an edge. */
const tight=(m,e,gap=1.2)=>[0,.25,.5,.75,1].some(t=>m.clearance(e,e.len*t)<gap);
/** A gridded window wall: spandrel bands, panes and optional full-height fins. */
function grid(m,e,{y0,y1,floors,bay=2.4,key='precast',spandrel=.4,out=.24,fin=null,finW=.26,finOut=.42,tint,end=0,glass=true,sill}={}){
  if(m.abuts(e)||e.len<1.2)return;
  const fh=(y1-y0)/floors,L=e.len-end*2,n=Math.max(1,Math.round(L/bay)),w=L/n;
  for(let f=0;f<floors;f++){
    const y=y0+f*fh;if(spandrel>0)e.put(key,e.len/2,y+fh*spandrel/2,L,fh*spandrel,out,out/2-.03);
    if(glass)for(let j=0;j<n;j++)e.pane(end+w*(j+.5),y+fh*(1+spandrel)/2,w*.95,fh*(1-spandrel)*.97,.01,tint);
    if(sill)e.put(sill,e.len/2,y+fh*spandrel+.06,L,.12,out+.12,out/2);
  }
  if(fin)for(let j=0;j<=n;j++)e.put(fin,end+w*j,(y0+y1)/2,finW,y1-y0,finOut,finOut/2-.03);
}
/** Separate windows with a surround; heads may be round. */
function punched(m,e,{y,w,h,bay,frame='pure',arch=false,from=0,to=e.len,skip=()=>false,tint=[.05,.055,.06]}){
  const n=Math.max(1,Math.floor((to-from)/bay)),g=(to-from)/n;
  for(let j=0;j<n;j++){
    const t=from+g*(j+.5);if(skip(t)||m.clearance(e,t)<1.2)continue;
    e.put(frame,t,y,w+.36,h+.3,.12,.03);e.pane(t,y,w,h,.08,tint);e.put(frame,t,y,.07,h,.1,.12);e.put(frame,t,y+h*.12,w,.07,.1,.12);e.put(frame,t,y-h/2-.2,w+.6,.16,.32,.1);
    if(arch){const r=w/2+.18,o=[];for(let k=0;k<=10;k++)o.push([t-Math.cos(k/10*Math.PI)*r,y+h/2+Math.sin(k/10*Math.PI)*r]);e.plate(frame,o,0,.1);const q=o.map(([a,b])=>[t+(a-t)*.8,y+h/2+(b-y-h/2)*.8]);e.plate('ink',q,.1,.13);}
  }
}
/** Square clock face on an edge: white dial, bars for the hours, two hands. */
function clock(e,t,y,r,o){
  const dial=[];for(let k=0;k<24;k++)dial.push([t+Math.cos(k/12*Math.PI)*r,y+Math.sin(k/12*Math.PI)*r]);e.plate('white',dial,o,o+.08);
  for(let k=0;k<12;k++){const a=k/6*Math.PI;e.put('ink',t+Math.cos(a)*r*.84,y+Math.sin(a)*r*.84,k%3?r*.09:r*.16,k%3?r*.09:r*.16,.05,o+.1);}
  e.put('ink',t,y+r*.3,r*.1,r*.66,.05,o+.13);e.put('ink',t+r*.2,y,r*.5,r*.11,.05,o+.13);
}
const pediment=(e,key,t,y,w,h,o0,o1)=>e.plate(key,[[t-w/2,y],[t+w/2,y],[t,y+h]],o0,o1);
/** Longest run of an outline turned into a frame: u along it, v into the building. */
const box=(m,key,e,t,y,w,h,d,o)=>e.put(key,t,y,w,h,d,o);
function railing(m,ring,y,h=1.1,key='rail'){for(const e of sides(m,ring)){e.put(key,e.len/2,y+h,e.len,.07,.07,-.2);e.put(key,e.len/2,y+h*.55,e.len,.05,.05,-.2);const n=Math.max(1,Math.round(e.len/1.8));for(let j=0;j<=n;j++)e.put(key,e.len*j/n,y+h/2,.06,h,.06,-.2);}}

// ------------------------------------------------------------- KICC
function buildKicc(m,{rings:[base,cone,plenary],parts}){
  const c=circleFit(parts[123414928]),N=18,turn=.09,R=16.9,at=(r,t=turn)=>circle(c,r,N,t);
  // Open undercroft: a glazed lobby, a ring of columns and the notched podium slab.
  m.prism('courtConcrete',base,0,.55);m.prism('nightGlass',circle(c,13.6,36),.5,5.2,{top:null});
  for(const p of circle(c,19.4,18))m.column('bronzeLight',p.x,p.z,.5,5.2,.42);
  m.prism('bronzeLight',base,5.2,6.9);m.prism('courtConcrete',shrink(base,.8),6.9,7.3);
  const y0=8.2,floors=26,top=93.4,fh=(top-y0)/floors,core=at(R-1.05);
  m.prism('bronzeLight',circle(c,R-1.6,N,turn),7.2,y0,{top:null});m.prism('nightGlass',core,y0,top,{top:'flat'});
  const cs=sides(m,core);
  for(let f=0;f<floors;f++){
    const y=y0+f*fh;m.prism('terra',at(R),y,y+1.32,{bottom:'terra'});
    // Sill nosing and the blocks that mark each facet joint.
    m.prism('bronzeLight',at(R-.3),y+1.32,y+1.44);
    for(const p of at(R+.05))m.box('bronze',[p.x,y+.78,p.z],[.62,.5,.62],-Math.atan2(p.z-c.z,p.x-c.x));
    for(const e of cs)for(let j=0;j<3;j++){const w=e.len/3;e.pane(w*(j+.5),y+(1.44+fh)/2,w*.93,fh-1.5,.04,[.10,.12,.125]);}
  }
  for(const e of cs)for(let j=0;j<=3;j++)e.put('bronze',e.len*j/3,(y0+top)/2,.16,top-y0,.26,.12);
  // Observation floor, then eighteen separate wedges flaring to the saucer rim.
  m.prism('terra',at(R+.25),top,top+1.25,{bottom:'terra'});m.prism('greyGlass',at(R-.35),top+1.25,top+3.1);m.prism('mustard',at(R+.1),top+3.1,top+3.5,{bottom:'terra'});
  const y1=top+3.5,rim=20.9;
  for(let i=0;i<N;i++){
    const a=turn+(i+.02)/N*Math.PI*2,b=turn+(i+.98)/N*Math.PI*2,p=(r,t)=>P(c.x+Math.cos(t)*r,c.z+Math.sin(t)*r),[i0,i1,o0,o1]=[p(R-1.4,a),p(R-1.4,b),p(rim,a),p(rim,b)],h0=y1,h1=y1+3.7,l=far(o0,o1);
    m.quad('bronze',v3(i0,h0),v3(i1,h0),v3(o1,h1),v3(o0,h1),[[0,0],[l,0],[l,5],[0,5]]);m.quad('bronzeLight',v3(o0,h1+.55),v3(o1,h1+.55),v3(i1,h0+2.6),v3(i0,h0+2.6),[[0,0],[l,0],[l,5],[0,5]]);
    m.quad('bronze',v3(o0,h1),v3(o1,h1),v3(o1,h1+.55),v3(o0,h1+.55),[[0,0],[l,0],[l,.55],[0,.55]]);
    for(const [q,r] of [[i0,o0],[i1,o1]])m.quad('bronze',v3(q,h0),v3(r,h1),v3(r,h1+.55),v3(q,h0+2.6),[[0,0],[5,0],[5,.6],[0,2.6]]);
  }
  m.prism('bronze',at(R-1.2),y1,y1+3.4);m.prism('bronzeLight',at(12.6),y1+3.4,103.4);const deck=at(13.2);m.prism('flat',deck,103.4,103.8);railing(m,deck,103.8);
  for(const [r,t,h] of [[11,.4,6],[11,2.2,4.5],[11.4,3.9,5]])m.column('steel',c.x+Math.cos(t)*r,c.z+Math.sin(t)*r,103.8,103.8+h,.07);
  for(const t of [.9,2.9,4.6])m.dish(c.x+Math.cos(t)*12.2,104.9,c.z+Math.sin(t)*12.2,.8);
  // Amphitheatre: a ribbed cone oversailing a bowl on splayed piers.
  const k=circleFit(cone),M=24,ring=(r,t=0)=>circle(k,r,M,t),rc=21.7;
  m.prism('courtConcrete',ring(15.5),0,3.4);m.prism('nightGlass',ring(12.2),3.4,4.8,{top:null});frustum(m,'bronzeLight',ring(12.4),4.6,ring(rc-.5),9.2);m.prism('bronze',ring(rc),9.2,10.1,{bottom:'bronzeLight'});
  for(let s=0;s<7;s++){const r=(s0=>rc-(rc-1.5)*s0/7),y=s0=>10.1+17.2*s0/7,a=ring(r(s)),b=ring(r(s+1));frustum(m,'bronze',a,y(s)+.22,b,y(s+1));if(s)frustum(m,'bronzeLight',ring(r(s)),y(s),a,y(s)+.22);}
  ring(rc).forEach((p,i)=>{ // standing ribs that run past the apex
    const q=ring(1.1)[i],l=Math.hypot(far(p,q),17.6),n=9;for(let j=0;j<n;j++){const t=(j+.5)/n,s=mix(p,q,t);m.box('bronzeLight',[s.x,10.45+17.6*t,s.z],[.2,17.6/n+.35,far(p,q)/n+.1],Math.atan2(q.x-p.x,q.z-p.z));}
  });
  m.prism('bronze',circle(k,1.5,12),27,28.3);ring(16.8,.13).filter((_,i)=>i%2===0).forEach(p=>m.column('courtConcrete',p.x,p.z,0,7.2,.38));
  // Plenary block: deep fascia bands over recessed glazing.
  for(const e of sides(m,plenary)){grid(m,e,{y0:.6,y1:11,floors:3,bay:3.2,key:'courtConcrete',spandrel:.46,out:.7,tint:[.05,.05,.05]});}
  m.prism('bronzeLight',shrink(plenary,.05),0,11,{top:null});m.prism('courtConcrete',plenary,11,12.6);const hall=shrink(plenary,7);m.prism('bronzeLight',hall,12.6,15.4);lid(m,'flat',shrink(hall,.3),15.45);
}
function circleFit(r){const n=r.length;let c=middle(r);for(let k=0;k<30;k++){let x=0,z=0,R=r.reduce((s,p)=>Math.max(s,far(p,c)),0);for(const p of r){const d=far(p,c)||1;if(d<R*.9)continue;x+=(p.x-c.x)*(1-R/d);z+=(p.z-c.z)*(1-R/d);}c=P(c.x+x/n,c.z+z/n);}return c;}

// -------------------------------------------------------- Times Tower
function buildTimes(m,{rings:[ring],parts}){
  const crown=parts[1436349700],top=131,recess=new Set([4,5,12,19,26]),edges=sides(m,ring);
  m.prism('precast',ring,0,top,{top:null});
  edges.forEach(e=>{
    const k=ring.findIndex(p=>far(p,e.a)<.05),q=ring.findIndex(p=>far(p,e.b)<.05),i=(k+1)%ring.length===q?k:q;
    if(recess.has(i))grid(m,e,{y0:4,y1:top-1,floors:35,bay:2.5,key:'precastDark',spandrel:.24,out:.5,fin:'ink',finW:.16,finOut:.3,tint:[.03,.06,.09]});
    else if(e.len>7){ // corner piers: ribbed precast with narrow slit windows
      const n=Math.max(2,Math.round(e.len/1.5));for(let j=0;j<=n;j++)e.put('precastDark',e.len*j/n,top/2,.28,top-2,.3,.1);
      for(let f=0;f<35;f++){const y=4+f*3.62;e.put('precastDark',e.len/2,y,e.len,.22,.2,.05);for(let j=0;j<n;j++)if(j%2===f%1)e.pane(e.len*(j+.5)/n,y+1.75,.5,1.9,.02,[.05,.06,.07]);}
    }
  });
  m.prism('precastDark',shrink(ring,-.35),0,1.2);
  m.prism('precastDark',crown,top-.8,top+1.4,{bottom:'precastDark'});m.prism('precast',shrink(crown,-.7),top+1.4,top+4.2,{bottom:'precast'});m.prism('precastDark',crown,top+4.2,137);
  for(const e of sides(m,crown))if(e.len>7)for(let j=0;j<4;j++)e.pane(e.len*(j+.5)/4,top+2.8,e.len*.14,1.5,.72,[.04,.05,.06]);
  const pent=parts[1429682196];m.prism('precast',pent,137,139.4);m.prism('precastDark',shrink(pent,-.3),139.4,140);
  const c=middle(pent);m.column('steel',c.x-4,c.z+3,140,149,.09);m.column('steel',c.x+5,c.z-2,140,147,.07);m.dish(c.x+2,141,c.z+5,1.3);
}

// --------------------------------------------------------- Parliament
function buildParliament(m,{rings:[r],holes}){
  const h=11.2,rect=(a,b,d)=>{const e=m.edge(a,b);return strip(e,0,e.len,0,d);};
  m.prism('tan',r,0,h,{top:null});
  { // flat roof around the mapped court
    const out=r.map(p=>new THREE.Vector2(p.x,p.z)),hole=(holes[0]||[]).map(p=>new THREE.Vector2(p.x,p.z)),all=[...r,...(holes[0]||[])];
    for(const ids of THREE.ShapeUtils.triangulateShape(out,hole.length?[hole]:[])){const t=ids.map(i=>all[i]);m.tri('greyRoof',...t.map(p=>v3(p,h)),t.map(p=>[p.x,p.z]));}
    if(holes[0]){for(const e of m.edges(signOf(holes[0])===m.sign?[...holes[0]].reverse():holes[0])){m.quad('tan',v3(e.a,0),v3(e.b,0),v3(e.b,h),v3(e.a,h),[[0,0],[e.len,0],[e.len,h],[0,h]]);if(e.len>6)grid(m,e,{y0:.4,y1:h-.5,floors:3,bay:1.9,key:'tan',spandrel:.42,out:.18,fin:'sandDark',finW:.22,finOut:.26});}lid(m,'greenCourt',holes[0],.05);}
  }
  const E=m.edges();
  E.forEach((e,i)=>{if(e.len<5||i===24||i===31||i===0)return;if(i===23)return;
    grid(m,e,{y0:.4,y1:h-.5,floors:3,bay:1.9,key:'tan',spandrel:.42,out:.18,fin:'sandDark',finW:.22,finOut:.26,end:i===25?.4:.2});e.put('sand',e.len/2,h+.1,e.len+.2,.55,.5,.05);});
  // Square-columned portico at the north-east corner.
  const front=E[31],deep=9,hall=strip(front,0,front.len,0,16);m.prism('sand',hall,h,h+2.1);lid(m,'greyRoof',shrink(hall,-.7),h+2.12);m.prism('sand',shrink(hall,-.7),h+1.5,h+2.1,{bottom:'pure'});
  for(let j=0;j<=5;j++)front.put('sand',front.len*j/5*.96+front.len*.02,(h+1.5)/2,.7,h+1.5,.7,.35);for(let j=0;j<5;j++)front.put('ink',front.len*(j+.5)/5,5.2,front.len/5*.66,9.4,.08,.03);
  // Clock tower just inside the main entrance corner.
  const o=r[27],ux=(r[26].x-r[27].x)/far(r[26],r[27]),uz=(r[26].z-r[27].z)/far(r[26],r[27]),wx=(r[28].x-r[27].x),wz=(r[28].z-r[27].z),wl=Math.hypot(wx,wz)||1;
  const w=6.4,a=P(o.x+ux*.2,o.z+uz*.2),b=P(a.x+ux*w,a.z+uz*w),c=P(b.x+wx/wl*w,b.z+wz/wl*w),d=P(a.x+wx/wl*w,a.z+wz/wl*w),tower=[a,b,c,d];
  m.prism('sand',tower,h-.2,38.6);m.prism('pure',shrink(tower,-.45),38.6,39.3,{bottom:'pure'});
  for(const e of sides(m,tower)){for(const t of [.09,.91])e.put('sandDark',e.len*t,h+13.6,.7,27.6,.3,.1);for(let k=0;k<12;k++)e.put('ink',e.len/2,h+2.4+k*1.7,1.4,.9,.06,.04);clock(e,e.len/2,34.8,2.15,.14);e.put('sandDark',e.len/2,31.8,e.len+.2,.3,.3,.1);}
  const lantern=shrink(tower,1.1);for(const e of sides(m,lantern))for(let j=0;j<=3;j++)e.put('sand',e.len*j/3,42.2,.34,5.8,.34,-.1);m.prism('ink',shrink(lantern,1.2),39.3,44.8);m.prism('sand',shrink(lantern,-.35),45.0,45.7,{bottom:'pure'});m.column('steel',middle(tower).x,middle(tower).z,45.7,51.2,.07);
  // Rubble-stone chamber with a low vaulted roof and the cantilevered relief box.
  const s=E[24],body=strip(s,.3,s.len-.3,.3,33);m.prism('stoneBlock',strip(s,-.25,s.len+.25,-.25,33.2),0,h-1.6,{top:null});
  {const n=10,L=33,arc=k=>h-1.6+3.6*Math.sin(Math.PI*(.12+.76*k/n));for(let k=0;k<n;k++){const p=s.at(s.len*k/n,.4),q=s.at(s.len*(k+1)/n,.4),t=s.at(s.len*(k+1)/n,-L),u=s.at(s.len*k/n,-L);m.quad('pure',v3(p,arc(k)),v3(q,arc(k+1)),v3(t,arc(k+1)),v3(u,arc(k)),[[0,0],[2.5,0],[2.5,L],[0,L]]);for(const [f,g] of [[p,q],[u,t]])m.quad('pure',v3(f,h-1.7),v3(g,h-1.7),v3(g,arc(k+1)),v3(f,arc(k)),[[0,0],[2.5,0],[2.5,2],[0,2]]);}
    for(const [t,k] of [[0,0],[s.len,n]]){const p=s.at(t,.4),u=s.at(t,-L);m.quad('pure',v3(p,h-1.7),v3(u,h-1.7),v3(u,arc(k)),v3(p,arc(k)),[[0,0],[L,0],[L,1],[0,1]]);}}
  const mid=s.len/2,bw=15;s.plate('pure',[[mid-bw/2,h-3.4],[mid+bw/2,h-3.4],[mid+bw/2,h+3.1],[mid-bw/2,h+3.1]],.2,3.6);
  s.put('ink',mid,h-.1,bw-1.6,4.7,.08,3.62);for(let j=0;j<13;j++){const t=mid-bw/2+1.6+j*(bw-3.2)/12,y=h-.4+(j%3)*.16;s.put('pure',t,y-.5,.62,2.6,.24,3.74);s.put('pure',t,y+1.35,.46,.5,.26,3.74);s.put('pure',t+.35,y+.3,.6,.22,.2,3.74);}
  s.put('ink',mid,3.4,bw*.8,5.6,.08,.33);for(let j=0;j<9;j++)s.put('sandDark',mid-bw*.4+j*bw*.1,3.4,.14,5.6,.16,.4);
}

function buildBunge(m,{rings:[r]}){
  const H=m.h,pod=19;m.prism('precast',r,0,pod);for(const e of m.edges())grid(m,e,{y0:1,y1:pod-.6,floors:5,bay:2.6,key:'precast',spandrel:.36,out:.3,fin:'precastDark',tint:[.05,.075,.09]});railing(m,shrink(r,.5),pod);
  const e0=m.edges().reduce((a,b)=>b.len>a.len?b:a),body=strip(e0,5,e0.len-5,3.2,26.5);m.prism('skyGlass',body,pod,H-5);m.prism('precast',shrink(body,1.5),H-5,H-1);m.prism('precastDark',shrink(body,1.2),H-1,H);
  sides(m,body).forEach(e=>{const long=e.len>30;grid(m,e,{y0:pod+.4,y1:H-5,floors:23,bay:long?3:2.6,key:'precast',spandrel:.22,out:.22,fin:'whiteFrame',finW:.24,finOut:.7,tint:[.06,.12,.16]});e.put('precast',e.len/2,H-4.6,e.len+.8,.9,.9,.1);for(const t of [.35,e.len-.35])e.put('precast',t,(pod+H-5)/2,1.1,H-5-pod,1.1,.2);});
  // A plain pointed-oval shield in relief; the emblem's own artwork is not copied.
  for(const e of sides(m,body).filter(e=>e.len>30)){const y=74,hh=24,w=8.6,oval=k=>Array.from({length:40},(_,i)=>{const a=i/40*Math.PI*2,s=Math.sin(a);return [e.len/2+Math.cos(a)*w*k*Math.sqrt(Math.max(0,1-Math.abs(s)*.55)),y+s*hh*k];});e.plate('whiteFrame',oval(1),.72,1.05);e.plate('greyGlass',oval(.9),1.05,1.1);for(const k of [-.42,0,.42])e.put('whiteFrame',e.len/2+k*w,y,.3,hh*(k?1.25:1.7),.1,1.14);}
  const c=middle(body);m.column('steel',c.x,c.z,H,H+9,.1);
}

function buildCityHall(m,{rings:[r,towerRing]}){
  const h=m.h-3.4,E=m.edges(),front=m.edge(r[0],r[9]),L=front.len,deep=8.2;m.prism('pure',r,0,h);
  const windows=(e,from=0,to=e.len,skip)=>{punched(m,e,{y:2.1,w:1.25,h:2,bay:3.3,from,to,skip});punched(m,e,{y:6,w:1.2,h:2.1,bay:3.3,from,to,skip});punched(m,e,{y:9.3,w:1.15,h:1.1,bay:3.3,from,to,skip});};
  E.forEach((e,i)=>{if(e.len<5)return;windows(e,.8,e.len-.8);for(let k=0;k<6;k++)e.put('creamBand',e.len/2,.35+k*.6,e.len,.05,.06,.03);if(tight(m,e))return;e.put('pure',e.len/2,4.05,e.len+.1,.28,.34,.08);e.put('pure',e.len/2,h-.35,e.len+.2,.6,.7,.15);});
  hip(m,'tile',strip(front,.5,L-.5,-.5,deep),h+.05,3,.02);
  hip(m,'tile',[r[17],r[16],r[15],r[20]],h+.04,2.7,-.4);
  if(far(r[12],r[13])>6)hip(m,'tile',[r[12],r[13],r[14],r[11]],h+.03,2.4,-.5);
  // Portico on the mapped projection: three arches carry four columns and a pediment.
  const p=m.edge(r[4],r[5]),W=p.len+.9,t0=p.len/2,o=1.5,z=(k)=>t0+k*(W-1.7)/3;
  p.plate('pure',[[t0-W/2,0],[t0+W/2,0],[t0+W/2,4.4],[t0-W/2,4.4]],-.2,o);p.put('ink',t0,(4.6+h-.9)/2,W-1.4,h-5.4,.06,.05);for(const k of [-1,0,1]){p.pane(t0+k*(W-1.7)/3,6.4,1.3,2.5,.12);p.pane(t0+k*(W-1.7)/3,9.3,1.2,1.2,.12);}
  for(const k of [-1,0,1]){const t=t0+k*W*.3,q=[];for(let j=0;j<=10;j++)q.push([t-Math.cos(j/10*Math.PI)*1.25,2.5+Math.sin(j/10*Math.PI)*1.25]);p.plate('ink',[[t+1.25,.1],[t-1.25,.1],...q],o,o+.05);}
  for(const k of [-1.5,-.5,.5,1.5]){const q=p.at(z(k),o-.55);m.column('pure',q.x,q.z,4.6,h-.9,.45);for(const y of [4.55,h-.75])p.put('pure',z(k),y,1.15,.36,1.15,o-.55);}
  for(let j=0;j<19;j++)p.put('pure',t0-W/2+.8+j*(W-1.6)/18,4.95,.15,.75,.15,o-.2);p.put('pure',t0,5.4,W-1,.14,.3,o-.2);
  p.plate('pure',[[t0-W/2,h-.6],[t0+W/2,h-.6],[t0+W/2,h+.55],[t0-W/2,h+.55]],-.3,o+.15);pediment(p,'pure',t0,h+.55,W+1.2,3.2,-.4,o+.3);pediment(p,'cream',t0,h+.95,W-2.4,2.2,o+.3,o+.34);
  gable(m,'tile',[p.at(t0-W/2-.6,o+.25),p.at(t0+W/2+.6,o+.25),p.at(t0+W/2+.6,-11),p.at(t0-W/2-.6,-11)],h+.56,3.22,null);for(let j=0;j<4;j++)p.put('courtConcrete',t0,.1+j*.17,W*.8,.2,.5*(4-j),o+.2*(4-j));
  // Clock tower on its own mapped outline.
  const T=shrink(towerRing,.25);m.prism('darkStone',T,0,41.6);for(const e of sides(m,T)){clock(e,e.len/2,34.6,1.75,.06);for(const y of [14,19,24,29])e.put('ink',e.len/2,y,.5,1.5,.06,.03);e.put('white',e.len/2,38.9,2.1,3.2,.5,.2);e.put('ink',e.len/2,39.2,1.3,2.2,.1,.46);e.put('white',e.len/2,37.2,2.6,.5,1,.4);e.put('white',e.len/2,41.8,e.len+1,.6,1,.1);for(let j=0;j<4;j++)e.put('white',.5+(e.len-1)*j/3,45,.55,5.8,.55,-.5);e.put('white',e.len/2,48.3,e.len+.7,.7,.9,0);}
  lid(m,'white',shrink(T,-.3),48.7);frustum(m,'white',shrink(T,.4),48.7,shrink(T,2.6),50.3);const tc=middle(T);m.column('steel',tc.x,tc.z,50,56,.07);
}

function buildCourt(m,{rings:[r]}){
  // Main front looks west-south-west across City Square; the mapped step in that side is its portico.
  const h=11.4,c=[r[0],r[5],r[6],r[7]],front=m.edge(r[0],r[5]),L=front.len,mid=L/2,d=10,inner=shrink(c,d),all=[front,m.edge(r[5],r[6]),m.edge(r[6],r[7]),m.edge(r[7],r[0])];
  // Four ranges round two courts, with a spine corridor and low tiled courtrooms between them.
  m.prism('sand',c,0,h,{top:null});
  for(const e of sides(m,inner)){const a=e.a,b=e.b;m.quad('sand',v3(a,0),v3(b,0),v3(b,h),v3(a,h),[[0,0],[e.len,0],[e.len,h],[0,h]]);}
  lid(m,'courtConcrete',inner,.06);
  {const a=inner[0],b=inner[1],q=inner[2],w=inner[3],pt=(u,v)=>mix(mix(a,b,u),mix(w,q,u),v),block=(u0,u1,v0,v1,y,key)=>{const k=[pt(u0,v0),pt(u1,v0),pt(u1,v1),pt(u0,v1)];if(key){m.prism('cream',k,0,y);hip(m,key,k,y+.02,2,.2,'cream');}else m.prism('cream',k,0,y,{top:'flat'});};
    block(.02,.98,.46,.54,5.2);block(.26,.45,.02,.44,6,'tile');block(.76,.97,.02,.44,6,'tile');block(.03,.24,.56,.98,6,'tile');block(.6,.82,.56,.98,6,'tile');}
  const win=(e,t)=>{for(const o of [{y:2.9,w:1.25,h:1.75},{y:6.5,w:1.2,h:1.25,arch:true},{y:9.6,w:1.2,h:1.35}])punched(m,e,{...o,bay:3.4,from:t-1.7,to:t+1.7});};
  all.forEach((e,i)=>{
    if(i)for(let n=Math.floor((e.len-3)/3.7),j=0;j<n;j++)win(e,1.5+(e.len-3)*(j+.5)/n);
    else for(const k of [-1,1])for(const t of [35.1,31.2,27.4,17.4,13.8,10.2])win(e,mid+k*Math.min(t,mid-2));
    for(let k=0;k<4;k++)e.put('sandDark',e.len/2,.6+k*.75,e.len,.05,.05,.02);for(const [y,w,o] of [[.35,.7,.35],[4.6,.24,.3],[h-.3,.5,.7]])e.put('sand',e.len/2,y,e.len+.2,w,o,.1);
  });
  // Two recessed balconies with a column pair on either side of the portico.
  for(const k of [-1,1]){const t=mid+k*22.3;front.put('ink',t,8,3.9,5.6,.06,.03);for(const x of [-1.35,1.35]){const q=front.at(t+x,.12);m.column('sandDark',q.x,q.z,5.1,10.7,.33);}front.pane(t,6.6,1.3,2.2,.09,[.05,.055,.06]);front.pane(t,9.7,1.1,1.1,.09,[.05,.055,.06]);front.put('sand',t,4.95,3.8,.3,.8,.35);for(let j=0;j<8;j++)front.put('sand',t-1.5+j*3/7,5.45,.13,.7,.13,.6);front.put('sand',t,5.85,3.4,.12,.2,.6);}
  // Tile roofs on the four ranges.
  const outer=shrink(c,-.9),ridge=shrink(c,d/2);outer.forEach((p,i)=>{const j=(i+1)%4,l=far(p,outer[j]);m.quad('tile',v3(p,h),v3(outer[j],h),v3(ridge[j],h+2.8),v3(ridge[i],h+2.8),[[0,0],[0,l],[6.5,l-6],[6.5,6]]);m.quad('tile',v3(ridge[i],h+2.8),v3(ridge[j],h+2.8),v3(inner[j],h),v3(inner[i],h),[[6.5,6],[6.5,l-6],[0,l-11],[0,11]]);});
  for(const e of sides(m,outer))e.put('cream',e.len/2,h-.18,e.len,.3,.9,-.45);
  // Portico: three arches carry a balcony, two single and two paired columns, and a pediment.
  const W=12.4,D=5,t0=mid-W/2,t1=mid+W/2,p=m.edge(front.at(t0,D),front.at(t1,D));
  m.prism('sand',strip(front,t0,t1,-D,.2),0,4.7,{top:'courtConcrete'});for(const t of [t0+.5,t1-.5])for(const o of [.5])front.put('sand',t,7.6,.9,5.8,.9,o);
  for(const k of [-1,0,1]){const t=W/2+k*3.45,q=[];for(let j=0;j<=10;j++)q.push([t-Math.cos(j/10*Math.PI)*1.25,2.45+Math.sin(j/10*Math.PI)*1.25]);p.plate('ink',[[t+1.25,.1],[t-1.25,.1],...q],.02,.08);front.pane(mid+k*3.1,6.6,1.5,2.5,.12);front.pane(mid+k*3.1,9.5,1.1,1.1,.12);}
  for(const t of [.75,1.85,W/2-1.55,W/2+1.55,W-1.85,W-.75]){const q=p.at(t,-.75);m.column('sandDark',q.x,q.z,4.9,10.5,.4);p.put('sand',t,4.8,1.05,.3,1.05,-.75);p.put('sand',t,10.6,1.05,.3,1.05,-.75);}
  p.put('sand',W/2,4.6,W+.4,.4,.7,.1);for(let j=0;j<20;j++)p.put('sand',2.6+(W-5.2)*j/19,5.2,.14,.7,.14,-.35);p.put('sand',W/2,5.6,W-4.6,.14,.3,-.35);
  m.prism('sand',strip(front,t0-.2,t1+.2,-D-.2,.2),10.75,h+.5,{bottom:'cream'});
  pediment(p,'sand',W/2,h+.5,W+1.2,3,-.5,.4);pediment(p,'cream',W/2,h+.85,W-1.8,2.1,.4,.46);{const disc=[];for(let k=0;k<20;k++)disc.push([W/2+Math.cos(k/10*Math.PI)*.62,h+1.6+Math.sin(k/10*Math.PI)*.62]);p.plate('white',disc,.46,.56);}
  gable(m,'tile',[p.at(-.8,.5),p.at(W+.8,.5),p.at(W+.8,-10),p.at(-.8,-10)],h+.52,3.1,null);
  m.sign3d('THE JUDICIARY',p,W/2,4.1,5.4,.5,.12,'#e8c86a','700 {}px Georgia, serif');
  for(let j=0;j<6;j++)p.put('courtConcrete',W/2,.1+j*.16,9.6,.2,.45*(6-j),.22*(6-j));
}

function buildTeleposta(m,{parts}){
  const t=parts[1189974687],low=parts[1189974689],mid=parts[1189974690],link=parts[1189974688];
  // Banded podium with pale parapets, one volume per mapped part.
  for(const [ring,h,n] of [[low,19,5],[mid,25.5,7],[link,5,1]]){m.prism('precastDark',ring,0,h,{top:'flat'});for(const e of sides(m,ring)){if(t.concat(low,mid,link).filter(p=>far(p,e.a)<.1).length>1&&t.concat(low,mid,link).filter(p=>far(p,e.b)<.1).length>1)continue;grid(m,e,{y0:.5,y1:h,floors:n,bay:3,key:'courtConcrete',spandrel:.44,out:.9,tint:[.05,.055,.06]});}}
  // Three slabs share a core. Arms are cut from the mapped tower part.
  const core=[t[1],t[4],t[5],t[9]],arms=[[[t[1],t[2],t[3],t[4]],120,1],[[t[0],t[1],t[9],t[10]],103,0],[[t[9],t[5],t[6],t[7],t[8]],103,2]];
  m.prism('butter',core,4,110);
  for(const [ring,H,which] of arms){
    m.prism('butter',ring,4,H,{top:'flat'});m.prism('butter',shrink(ring,.7),H,H+2.2);
    for(const e of sides(m,ring)){
      const joint=[e.a,e.b].every(p=>core.some(q=>far(p,q)<.1));if(joint)continue;
      const end=e.len<17&&!core.some(q=>far(q,e.a)<.1||far(q,e.b)<.1);
      if(end){for(let k=1;k<9;k++)e.put('creamBand',e.len/2,24+(H-26)*k/9,e.len,.12,.06,.02);continue;}
      grid(m,e,{y0:which?20:26,y1:H-4,floors:which?25:28,bay:1.7,key:'brownGrid',spandrel:.3,out:.16,fin:'butter',finW:.24,finOut:.6,end:.7,tint:[.045,.045,.045]});
    }
  }
  // Lattice mast.
  const c=middle([t[1],t[4],t[9]]),y0=112,y1=164;for(let s=0;s<3;s++){const w=[3,2.1,1.2][s],a=y0+s*(y1-y0)/3,b=a+(y1-y0)/3,q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>P(c.x+x*w/2,c.z+z*w/2));for(const p of q)m.box('lattice',[p.x,(a+b)/2,p.z],[.2,b-a,.2]);const n=9;for(let k=0;k<=n;k++)for(let i=0;i<4;i++){const u=q[i],v=q[(i+1)%4],g=mix(u,v,.5);m.box('lattice',[g.x,a+(b-a)*k/n,g.z],[Math.abs(v.x-u.x)+.12,.13,Math.abs(v.z-u.z)+.12]);}}
}

function buildKencom(m,{rings:[r],holes}){
  const h=m.h;m.prism('cream',r,0,h,{top:null});const all=[...r,...(holes[0]||[])],V=p=>new THREE.Vector2(p.x,p.z);
  for(const ids of THREE.ShapeUtils.triangulateShape(r.map(V),holes[0]?[holes[0].map(V)]:[])){const t=ids.map(i=>all[i]);m.tri('flat',...t.map(p=>v3(p,h)),t.map(p=>[p.x,p.z]));}
  if(holes[0])for(const e of m.edges(signOf(holes[0])===m.sign?[...holes[0]].reverse():holes[0])){m.quad('cream',v3(e.a,0),v3(e.b,0),v3(e.b,h),v3(e.a,h),[[0,0],[e.len,0],[e.len,h],[0,h]]);grid(m,e,{y0:4.5,y1:h-1,floors:10,bay:3,key:'cream',spandrel:.42,out:.16});}
  for(const e of m.edges()){if(e.len>18)grid(m,e,{y0:4.8,y1:h-1.4,floors:10,bay:2.6,key:'cream',spandrel:.4,out:.34,fin:'creamBand',finW:.34,finOut:.5,end:.8,tint:[.05,.08,.10]});else for(let k=0;k<10;k++)e.put('creamBand',e.len/2,6+k*3.1,e.len,.14,.08,.03);if(e.len>4&&!m.abuts(e)){e.pane(e.len/2,2.3,e.len*.9,3.6,.03,[.06,.07,.075]);e.put('brownGrid',e.len/2,4.4,e.len,.7,1.4,.65);}}
  m.parapet(r,h,1.1,.35,'cream');
}

function buildNyayo(m,{rings:[r]}){
  const H=m.h,podium=5;m.prism('ochreDark',r,0,H,{top:'flat'});
  m.edges().forEach(e=>{
    if(e.len>9&&e.len<18){ // solid ends: fluted ochre shafts
      const n=Math.max(2,Math.round(e.len/3.2));for(let j=0;j<n;j++){const p=e.at(e.len*(j+.5)/n,-.25);if(m.clearance(e,e.len*(j+.5)/n)>e.len/n*.55)m.column('ochre',p.x,p.z,0,H+1.2,e.len/n*.5);}
      if(!tight(m,e,2.2))for(let f=1;f<27;f++)e.put('ochreDark',e.len/2,f*H/27,e.len,.1,.2,.95);
    }else if(e.len>=18){
      grid(m,e,{y0:podium,y1:H-1.5,floors:26,bay:1.75,key:'brownGrid',spandrel:.36,out:.5,fin:'ochre',finW:.3,finOut:.85,end:1.6,tint:[.04,.04,.04]});
      for(const t of [.9,e.len-.9]){if(m.clearance(e,t)<1.4)continue;const p=e.at(t,-.15);m.column('ochre',p.x,p.z,0,H+1.2,1.05);}
      e.put('ochre',e.len/2,H-.4,e.len-1,1.9,.95,.35);
    }else if(e.len>2)grid(m,e,{y0:podium,y1:H-1.5,floors:26,bay:2.2,key:'brownGrid',spandrel:.45,out:.18,tint:[.04,.04,.04]});
  });
  m.parapet(r,H,1,.3,'ochre');const c=middle([r[5],r[8],r[14],r[17]]),q=shrink([r[5],r[8],r[14],r[17]],1);m.prism('brownGrid',q,H,H+6.5);m.column('steel',c.x+2,c.z,H+6.5,H+24,.12);m.column('steel',c.x-4,c.z+2,H+6.5,H+20,.09);
}

function buildArchives(m,{rings:[r]}){
  const h=11.6,E=m.edges(),front=E[5],L=front.len;m.prism('cream',r,0,h);m.prism('cream',shrink(r,2.6),h,m.h);
  E.forEach((e,i)=>{if(e.len<8)return;e.put('cream',e.len/2,h-.2,e.len+.8,.6,1.1,.35);e.put('creamBand',e.len/2,h-2.9,e.len+.3,.35,.5,.12);punched(m,e,{y:h-1.5,w:1.7,h:1.35,bay:4,frame:'creamBand',from:1,to:e.len-1});if(i!==5){punched(m,e,{y:5.9,w:1.4,h:2.3,bay:4,frame:'creamBand',from:1,to:e.len-1});punched(m,e,{y:2.3,w:1.5,h:2.2,bay:4,frame:'creamBand',from:1,to:e.len-1});}for(let k=0;k<5;k++)e.put('creamBand',e.len/2,.4+k*.7,e.len,.06,.06,.03);});
  for(const e of sides(m,shrink(r,2.6))){e.put('mustard',e.len/2,h+1.1,e.len+.3,.5,.5,.1);e.put('cream',e.len/2,m.h-.2,e.len+.4,.5,.6,.1);}
  // Colonnade between end pavilions.
  front.put('ink',L/2,4.4,L-11,7.6,.06,.04);for(let j=0;j<8;j++){const p=front.at(6.2+(L-12.4)*j/7,.62);m.column('redBrown',p.x,p.z,.7,8.2,.56);front.put('cream',6.2+(L-12.4)*j/7,.5,1.5,.5,1.5,.62);front.put('cream',6.2+(L-12.4)*j/7,8.35,1.45,.35,1.45,.62);}
  for(let j=0;j<7;j++){const t=6.2+(L-12.4)*(j+.5)/7;for(const y of [2.6,6.4])if(j!==3||y>5)front.pane(t,y,1.6,2.1,.1,[.05,.05,.05]);}
  front.put('cream',L/2,h-2.9,L-9,1.5,1.9,.7);for(const t of [2.9,L-2.9]){front.put('cream',t,4.2,5.4,8.4,1.6,.4);front.put('ink',t,5,1.5,3,.05,1.23);}for(let j=0;j<3;j++)front.put('courtConcrete',L/2,.12+j*.2,L-12,.24,1.1*(3-j),.7*(3-j));
  m.sign3d('KENYA NATIONAL ARCHIVES',front,L/2,h-2.9,13.5,.72,1.68,'#3c342c');const c=middle(r);m.column('steel',c.x,c.z,m.h,m.h+6,.06);
}

function buildStation(m,{rings:[r]}){
  const h=m.h,long=m.edges().filter(x=>x.len>100).sort((a,b)=>(a.at(a.len/2).z)-(b.at(b.len/2).z)),front=long[0],rear=long[1],L=front.len,n=11,w=L/n,D=far(r[0],r[1]);
  m.prism('stoneBlock',r,0,h,{top:'flat'});
  for(let j=0;j<n;j++){const a=front.at(w*j,.45),b=front.at(w*(j+1),.45),c=front.at(w*(j+1),-D-.45),d=front.at(w*j,-D-.45);gable(m,'tile',[a,b,c,d],h,4.1,null);for(const x of [front,rear]){x.plate('stoneBlock',[[w*j+.1,h-.1],[w*(j+1)-.1,h-.1],[w*(j+.5),h+4]],-.25,.28);for(const k of [-1,0,1])x.put('green',w*(j+.5)+k*.85,h+1.25+(k?0:.18),.62,k?1.25:1.6,.08,.32);}}
  front.put('sandDark',L/2,h-.35,L,.22,.3,.1);const gate=5,g0=w*gate;
  for(let j=0;j<n;j++)for(const k of [.25,.75]){const t=w*(j+k);if(j>=gate-1&&j<=gate+1&&Math.abs(t-g0-w/2)<w*.95)continue;front.put('white',t,2.7,1.75,2.4,.1,.03);front.pane(t,2.7,1.5,2.1,.07,[.06,.07,.07]);front.put('white',t,2.7,.07,2.1,.1,.1);rear.pane(t,2.7,1.5,2.1,.07,[.06,.07,.07]);}
  for(const k of [-1,0,1]){const t=g0+w/2+k*3.7,q=[];for(let i=0;i<=12;i++)q.push([t-Math.cos(i/12*Math.PI)*1.35,2.7+Math.sin(i/12*Math.PI)*1.35]);front.plate('ink',[[t+1.35,.05],[t-1.35,.05],...q],.02,.09);const o=q.map(([a,b])=>[t+(a-t)*1.22,2.7+(b-2.7)*1.22]);front.plate('sandDark',[...o,...[...q].reverse()],.02,.14);}
  front.put('white',g0+w/2,5.35,15.5,1.25,2.6,1.3);m.sign3d('NAIROBI RAILWAY STATION',front,g0+w/2,5.36,14.8,.95,2.63,'#33406b','700 {}px Arial, sans-serif');
}
function buildMuseum(m,{rings:[r]}){
  const h=4.6;m.prism('cream',r,0,h,{top:'museumRoof'});for(const e of m.edges()){if(e.len<6)continue;punched(m,e,{y:2.2,w:1.6,h:1.5,bay:4.4,frame:'pure',from:.8,to:e.len-.8});e.put('museumRoof',e.len/2,h+.1,e.len+.6,.3,.9,.2);}
  gable(m,'museumRoof',[r[0],r[1],r[2],mix(r[0],r[7],Math.min(1,far(r[1],r[2])/far(r[0],r[7])))],h+.05,2.4,'cream');
}

function buildBasilica(m,{rings:[r,towerRing,font]}){
  // Cruciform: the nave runs from the west front (r11–r0) to the east end, crossed by two transepts.
  const eave=18.3,ridge=23.6,axis=k=>{const a=mix(r[0],r[11],.5),b=mix(r[5],r[6],.5),l=far(a,b),t=((k.x-a.x)*(b.x-a.x)+(k.z-a.z)*(b.z-a.z))/l/l;return mix(a,b,t);};
  m.prism('sage',r,0,eave,{top:null});
  const roof=[[r[0],r[11],r[6],r[5]],[r[2],r[3],axis(r[3]),axis(r[2])],[r[8],r[9],axis(r[9]),axis(r[8])]];for(const q of roof)gable(m,'greyRoof',q,eave,ridge-eave,null);
  // Side walls: broad ribs with tall window strips between them.
  const at=(a,b)=>m.edge(r[a],r[b]);
  for(const [a,b] of [[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[9,10],[10,11]]){const e=at(a,b);grid(m,e,{y0:.8,y1:eave-.7,floors:1,bay:2.35,key:'sage',spandrel:.03,out:.2,fin:'sage',finW:1.35,finOut:tight(m,e)?.2:.75,end:.3,tint:[.09,.085,.06]});e.put('strut',e.len/2,eave-.15,e.len+.2,.5,.6,.1);}
  // Each arm ends in a pentagonal frame round pierced screens and timber slats.
  const gableEnd=(e,main)=>{
    const L=e.len,b=main?2.7:1.9,y0=main?4.6:1.4,out=tight(m,e)?.3:1.1,lean=(ridge-eave)/(L/2),top=t=>eave-1.9+lean*(Math.min(t,L-t)-b)+.4,n=main?30:24,w=(L-2*b)/n,k=main?7:5;
    e.plate('sage',[[-.15,0],[b,0],[b,top(b)],[L/2,top(L/2)],[L-b,top(b)],[L-b,0],[L+.15,0],[L+.15,eave+.2],[L/2,ridge+.35],[-.15,eave+.2]],-.4,out);
    e.plate('ink',[[b,.1],[L-b,.1],[L-b,top(b)],[L/2,top(L/2)],[b,top(b)]],.0,.04);
    for(let j=0;j<n;j++){const t=b+w*(j+.5),H=top(t)-y0,screen=j<k||j>=n-k;e.put(screen?'screenGrey':'timber',t,y0+H/2,w*(screen?.96:.8),H,.18,screen?.12:j%2?.3:.14);if(screen)for(let y=y0+.6;y<y0+H-.4;y+=.95)e.put('ink',t,y,w*.55,.5,.08,.2);}
    for(const j of [k,n-k]){const t=b+w*j;e.put('pure',t,(y0+top(t))/2,.26,top(t)-y0,.4,.28);}
    if(!main)return;
    e.put('timber',L/2,4.25,L-2*b,.4,2.6,1.2);for(let j=0;j<7;j++)e.pane(b+1.3+j*(L-2*b-2.6)/6,2.05,1.9,3.8,.1,[.05,.05,.045]);for(let j=0;j<8;j++)e.put('timber',b+.2+j*(L-2*b-.4)/7,2.05,.2,4.1,.2,2.3);
    for(let j=0;j<3;j++)e.put('courtConcrete',L/2,.08+j*.14,L-2,.18,1.1*(3-j),1.3+.6*(2-j));
  };
  const west=at(11,0);gableEnd(west,true);for(const [a,b] of [[2,3],[5,6],[8,9]])gableEnd(at(a,b),false);
  m.box('white',[mix(west.a,west.b,.5).x,ridge+1.6,mix(west.a,west.b,.5).z],[.22,3,.22],west.angle);m.box('white',[mix(west.a,west.b,.5).x,ridge+2.2,mix(west.a,west.b,.5).z],[1.5,.22,.22],west.angle);
  // Bell tower on its mapped outline beside the north-west corner.
  const T=shrink(towerRing,.2),H=61;m.prism('sage',T,0,H-6,{top:'sage'});for(const e of sides(m,T)){const wide=e.len>5;for(const q of [.1,.9])e.put('strut',e.len*q,(H-6)/2,.42,H-6,.35,.1);if(wide){e.put('timber',e.len/2,(H-4)/2,e.len*.2,H-8,.2,.12);for(const s of [.3,.7])for(let y=2;y<H-9;y+=1.5)e.put('screenGrey',e.len*s,y,e.len*.2,1.15,.12,.08);}for(let y=8;y<H-6;y+=8)e.put('strut',e.len/2,y,e.len,.14,.3,.08);
    for(let j=0;j<=6;j++)e.put('timber',e.len*(.06+.88*j/6),H-3.4,.3,5.4,.34,-.1);e.put('white',e.len/2,H-3,.26,3.8,.1,.16);e.put('white',e.len/2,H-2.3,1.7,.26,.1,.16);}
  m.prism('ink',shrink(T,.7),H-6,H-.8,{top:null});m.prism('strut',shrink(T,-.6),H-.7,H,{bottom:'strut'});
  // Baptistery: glass drum, floating band, splayed struts and a cross beam.
  const c=circleFit(font),ring=(q,n=32)=>circle(c,q,n);m.prism('courtConcrete',ring(5.9),0,.5);m.prism('nightGlass',ring(4.6,20),.5,3.4,{top:null});m.prism('timber',ring(5.3),3.4,4.2,{top:null});m.prism('sage',ring(6.4),4.2,5.7,{bottom:'sage'});frustum(m,'strut',ring(6.1),5.7,ring(.7),7.6);
  for(const p of ring(6.1,8))m.box('strut',[p.x,2.2,p.z],[.5,4.4,1.3],Math.atan2(p.x-c.x,p.z-c.z));m.box('cross',[c.x,10,c.z],[.36,5.6,.36],west.angle);m.box('cross',[c.x,11,c.z],[5.2,.36,.36],west.angle);
}

function buildIM(m,{rings:[r],parts}){
  m.prism('blueGlass',r,0,20,{top:'flat'});for(const e of m.edges())if(e.len>1)grid(m,e,{y0:.4,y1:20,floors:4,bay:2.2,key:'blueRib',spandrel:.16,out:.2,fin:'blueRib',tint:[.03,.08,.13]});
  for(const [id,h] of [[1410579607,72],[1411102752,72],[1410721844,82]]){const g=parts[id];m.prism('nightGlass',g,20,h,{top:'flat'});for(const e of sides(m,g)){if(e.len<.8)continue;const n=Math.max(1,Math.round(e.len/1.25));for(let j=0;j<=n;j++)e.put('blueRib',e.len*j/n,(20+h)/2,.2,h-20,.3,.1);if(h>75)for(const y of [73.5,77.5,81.6])e.put('blueRib',e.len/2,y,e.len,.4,.36,.12);else for(let f=0;f<14;f++)e.put('blueRib',e.len/2,21+f*3.65,e.len,.1,.14,.04);}}
  for(const [a,b] of [[1410579601,1410579600],[1410579602,1410579599],[1410579605,1410579603],[1410579606,1410579604]]){const p=middle(parts[a]);m.column('blueRib',p.x,p.z,0,92,.85);m.column('steel',p.x,p.z,92,99,.14);}
}
function buildAfya(m,{rings:[r]}){
  const h=m.h;m.prism('cream',r,0,h);for(const e of m.edges()){if(e.len>10)grid(m,e,{y0:7.2,y1:h-1.2,floors:19,bay:2.2,key:'cream',spandrel:.44,out:.3,fin:'creamBand',finW:.4,finOut:.45,end:.6,tint:[.045,.07,.085]});else for(let f=0;f<19;f++)e.put('creamBand',e.len/2,8+f*3.2,e.len,.12,.08,.02);if(!m.abuts(e)){e.pane(e.len/2,2.2,e.len*.9,3.6,.04,[.06,.065,.07]);e.put('red',e.len/2,4.5,e.len+.2,.8,.7,.3);}}
  m.parapet(r,h,1.2,.3,'cream');m.prism('cream',strip(m.edges().reduce((a,b)=>b.len>a.len?b:a),6,16,3,8),h,h+3.6);
}
function buildHarambee(m,{rings:[r]}){
  const h=m.h;m.prism('precastDark',r,0,h);for(const e of m.edges())if(e.len>3)grid(m,e,{y0:4,y1:h-1.4,floors:12,bay:3,key:'precast',spandrel:.46,out:.95,tint:[.045,.05,.055],end:.1});
  for(const e of m.edges()){if(m.abuts(e))continue;const n=Math.max(1,Math.round(e.len/6));for(let j=0;j<=n;j++)e.put('precast',Math.min(e.len-.4,Math.max(.4,e.len*j/n)),2,.8,4,.8,.3);e.put('nightGlass',e.len/2,2,e.len*.95,3.6,.06,.03);}m.parapet(r,h,1.3,.4,'precast');m.prism('precast',strip(m.edges()[0],20,42,9,18),h,h+4);
}
function buildHilton(m,{rings:[r],parts}){
  const pod=16;m.prism('creamBand',r,0,pod,{top:'flat'});for(const e of m.edges())if(e.len>5)grid(m,e,{y0:4.4,y1:pod-1.6,floors:3,bay:1.9,key:'brownGrid',spandrel:.12,out:.12,fin:'creamBand',finW:.34,finOut:.7,tint:[.04,.045,.05]});for(const e of m.edges()){e.put('creamBand',e.len/2,pod-.5,e.len+.6,1.5,1.3,.2);e.pane(e.len/2,2.2,e.len*.92,3.2,.03,[.05,.05,.05]);}
  const c=circleFit(parts[239055333]),R=13.4,N=40,ring=q=>circle(c,q,N),H=m.h-3;m.prism('nightGlass',ring(R-.45),pod,H,{top:'flat'});const floors=20,fh=(H-pod-4)/floors;
  for(let f=0;f<floors;f++){const y=pod+2+f*fh;m.prism('cream',ring(R),y,y+1.05,{bottom:'cream'});}m.prism('cream',ring(R+.15),H-2.4,H+.6,{bottom:'cream'});m.prism('cream',ring(R),pod,pod+1.6);
  const out=ring(R+.02);out.forEach((p,i)=>{const a=-Math.atan2(p.z-c.z,p.x-c.x);m.box('creamBand',[p.x,(pod+H)/2,p.z],[.5,H-pod,.42],a);});
  // External glass lift on the City Hall side.
  const l=P(c.x+Math.sin(.42+Math.PI)*-1*(R+.9),c.z+Math.cos(.42)*(R+.9));m.box('green',[l.x,(pod+H)/2+.5,l.z],[2.6,H-pod+3,2],Math.atan2(l.x-c.x,l.z-c.z));m.prism('courtConcrete',circle(c,7,24),H,H+2.6);m.prism('flat',circle(c,8.4,24),H+2.6,H+3);m.dish(c.x-4,H+4.6,c.z+2,2.2);
  const q=shrink(r,9);m.prism('green',strip(m.edge(r[0],r[1]),12,24,16,30),pod,pod+.12);
}
function buildPension(m,{rings:[r]}){
  const e=m.edges()[0],L=e.len,D=far(r[1],r[2]),pod=14,H=m.h;m.prism('greyGlass',r,0,pod);for(const x of m.edges())grid(m,x,{y0:.5,y1:pod,floors:4,bay:2.8,key:'whiteFrame',spandrel:.3,out:.3,tint:[.04,.08,.12]});
  // Two blades side by side, their tops rising towards the middle line.
  for(const [a,b,rise] of [[1.2,L*.47,1],[L*.53,L-1.2,-1]]){
    const lo=H-14,hi=H,body=strip(e,a,b,3.4,D-3.4),yl=rise>0?lo:hi-3,yr=rise>0?hi:lo-3;m.prism('blueGlass',body,pod,lo-3,{top:null});
    for(const x of sides(m,body))grid(m,x,{y0:pod+.3,y1:lo-3,floors:22,bay:2.9,key:'whiteFrame',spandrel:.2,out:.25,fin:'blueRib',finW:.12,tint:[.03,.09,.16]});
    for(const o of [-3.2,-D+3.2]){e.plate('blueGlass',[[a,lo-3],[b,lo-3],[b,yr],[a,yl]],o-.2,o+.2);}
    const s0=e.at(a,-3.3),s1=e.at(b,-3.3),s2=e.at(b,-D+3.3),s3=e.at(a,-D+3.3);m.quad('gold',v3(s0,yl),v3(s1,yr),v3(s2,yr),v3(s3,yl),[[0,0],[17,0],[17,34],[0,34]]);for(const [p,q,y] of [[s0,s3,yl],[s1,s2,yr]])m.quad('blueGlass',v3(p,lo-3),v3(q,lo-3),v3(q,y),v3(p,y),[[0,0],[34,0],[34,12],[0,12]]);
    for(let k=0;k<=9;k++){const t=k/9,p=mix(s0,s1,t),q=mix(s3,s2,t),y=yl+(yr-yl)*t;m.box('gold',[(p.x+q.x)/2,y+.4,(p.z+q.z)/2],[.3,.7,far(p,q)],Math.atan2(q.x-p.x,q.z-p.z));}
    for(const t of [a,b])for(const o of [-2.6,-D+2.6])e.put('whiteFrame',t,(pod+(t===a?yl:yr))/2+1,1,(t===a?yl:yr)-pod+3,2.2,o);
  }
  m.prism('nightGlass',strip(e,L*.46,L*.54,6,D-6),pod,H-10);
}
function buildCoop(m,{rings:[r]}){
  const E=m.edges(),H=m.h,long=E.filter(e=>e.len>30),short=E.filter(e=>e.len<=30),pod=9;m.prism('stoneFace',r,0,pod);
  // Waisted section: the ends narrow to mid-height and flare again at the top.
  const half=y=>{const t=(y-pod)/(H-pod);return 1-.14*Math.sin(Math.PI*Math.min(1,t*1.05));},n=16;
  for(const e of short){const L=e.len,o=[];for(let k=0;k<=n;k++){const y=pod+(H-pod)*k/n;o.push([L/2-L/2*half(y),y]);}for(let k=n;k>=0;k--){const y=pod+(H-pod)*k/n;o.push([L/2+L/2*half(y),y]);}e.plate('stoneFace',o,-3.4,-.05);for(let k=1;k<20;k++){const y=pod+(H-pod)*k/20,w=L*half(y);e.put('creamBand',L/2,y,w,.09,.06,0);}}
  const ends=short[0].len;for(const e of long){const L=e.len;for(let f=0;f<22;f++){const y0=pod+(H-pod-2)*f/22,y1=pod+(H-pod-2)*(f+1)/22,in0=(1-half(y0))*ends/2+.5,in1=(1-half(y1))*ends/2+.5,p=e.at(3,-in0),q=e.at(L-3,-in0),s=e.at(L-3,-in1),t=e.at(3,-in1);m.quad('blackGlass',v3(p,y0),v3(q,y0),v3(s,y1),v3(t,y1),[[0,y0],[L,y0],[L,y1],[0,y1]]);e.put('frame',L/2,y0+.1,L-6,.16,.2,-in0+.08);}for(let j=0;j<=10;j++)for(let f=0;f<22;f+=2){const y=pod+(H-pod-2)*(f+1)/22;e.put('frame',3+(L-6)*j/10,y,.12,(H-pod)/11,.2,-(1-half(y))*ends/2-.42);}grid(m,e,{y0:.4,y1:pod,floors:2,bay:3,key:'stoneFace',spandrel:.34,out:.3});}
  m.prism('flat',shrink(r,.9),H-2.2,H-1.6);m.prism('stoneFace',strip(long[0],8,20,7,14),H-1.6,H+2.2);
}
function buildTreasury(m,{rings:[r]}){
  // Two blocks meet at the mapped step; both share one podium.
  const h=m.h;m.prism('mustard',r,0,h,{top:'flat'});for(const e of m.edges()){if(e.len>12)grid(m,e,{y0:5,y1:h-2.2,floors:13,bay:1.7,key:'mustard',spandrel:.36,out:.2,fin:'mustard',finW:.34,finOut:.62,end:.9,tint:[.05,.05,.045]});if(!m.abuts(e)){e.put('mustard',e.len/2,h-1.5,e.len+.3,1.4,.7,.15);e.put('teal',e.len/2,h+.3,e.len+.3,.9,.6,0);if(e.len>6){e.put('nightGlass',e.len/2,2.4,e.len*.92,4,.06,.03);}}if(e.len>18&&e.len<27)for(const t of [2,e.len-2]){const p=e.at(t,0);m.column('ochre',p.x,p.z,0,h+1.8,1.5);}}
  lid(m,'teal',shrink(r,.6),h+.12);const c=m.edge(r[4],r[5]);m.prism('butter',strip(m.edges().reduce((a,b)=>b.len>a.len?b:a),22,34,3,9),h+.1,h+5.4);
}
function buildCentral(m,{rings:[r]}){
  const e=m.edges().reduce((a,b)=>b.len>a.len?b:a),L=e.len,D=far(r[0],r[1])<L-5?far(r[0],r[1]):far(r[1],r[2]),nx=4,nz=3,w=L/nx,d=D/nz,pod=5;m.prism('bankGrey',r,0,pod,{top:'flat'});
  for(const x of m.edges())grid(m,x,{y0:.3,y1:pod,floors:1,bay:3.4,key:'bankGrey',spandrel:.2,out:.4,tint:[.05,.055,.06]});
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const q=strip(e,w*i+1,w*(i+1)-1,d*j+1,d*(j+1)-1),tall=m.h-5+((i*2+j)%3)*1.4,c=middle(q);m.prism('nightGlass',shrink(q,.5),pod,tall,{top:null});for(const s of sides(m,q)){grid(m,s,{y0:pod+3.2,y1:tall,floors:5,bay:1.5,key:'bankGrey',spandrel:.3,out:.3,fin:'bankGrey',finW:.55,finOut:.6,glass:false});}m.prism('bankGrey',q,tall,tall+.9,{bottom:'bankGrey'});frustum(m,'greyRoof',shrink(q,.1),tall+.9,shrink(q,Math.min(w,d)/2-1.6),tall+4.6);lid(m,'greyRoof',shrink(q,Math.min(w,d)/2-1.6),tall+4.6);}
  for(let i=1;i<nx;i++)for(let j=0;j<=nz;j+=1){const p=e.at(w*i,-Math.min(D-1.9,Math.max(1.9,d*j)));m.box('cream',[p.x,(m.h+6)/2,p.z],[3.2,m.h+6,3.2],e.angle);m.box('bankGrey',[p.x,m.h+5.6,p.z],[4,.8,4],e.angle);}
}
function buildNational(m,{rings:[r]}){
  const E=m.edges(),pod=9,H=m.h;m.prism('courtConcrete',r,0,pod,{top:'flat'});for(const e of E)grid(m,e,{y0:.4,y1:pod,floors:2,bay:3,key:'courtConcrete',spandrel:.36,out:.4});
  const e=m.edge(r[0],r[1]),body=strip(e,3,e.len-3,1.2,Math.min(14,far(r[1],r[2])));m.prism('brownGrid',body,pod,H,{top:'flat'});
  for(const x of sides(m,body)){if(x.len>18)grid(m,x,{y0:pod+1,y1:H-2,floors:20,bay:1.8,key:'brownGrid',spandrel:.34,out:.22,fin:'ochreDark',finW:.2,finOut:.42,end:.5,tint:[.035,.03,.028]});else{x.put('cream',x.len/2,(pod+H)/2+1.6,x.len+.6,H-pod+3.4,1.6,.4);for(let k=1;k<18;k++)x.put('creamBand',x.len/2,pod+k*4,x.len+.6,.1,.05,1.22);for(const q of [.35,.65])for(const y of [H-5,H-8])x.put('ink',x.len*q,y,1.6,1.8,.05,1.22);}}
  m.prism('cream',strip(e,8,18,3,9),H,H+4);
}

/** Shared drawing helpers for the district landmarks. */
export const kit={P,mix,far,signOf,sides,middle,shrink,strip,circle,circleFit,v3,frustum,lid,gable,hip,grid,punched,railing,tight,LIFT};
const builders={kicc:buildKicc,times_tower:buildTimes,parliament:buildParliament,bunge_tower:buildBunge,city_hall:buildCityHall,supreme_court:buildCourt,teleposta:buildTeleposta,kencom:buildKencom,nyayo_house:buildNyayo,national_archives:buildArchives,nairobi_station:buildStation,railway_museum:buildMuseum,holy_family:buildBasilica,im_bank_tower:buildIM,afya_centre:buildAfya,harambee_house:buildHarambee,hilton:buildHilton,cbk_pension:buildPension,coop_house:buildCoop,treasury:buildTreasury,central_bank:buildCentral,national_bank:buildNational};
export function addLandmark(parent,lm,resolved,neighbours,surfaces){
  const model=new CityModel(resolved.rings[0],lm.height,surfaces,2000+Object.keys(builders).indexOf(lm.id)*41,neighbours);
  builders[lm.id](model,resolved);const group=model.finish(lm.id);parent.add(group);return group;
}
