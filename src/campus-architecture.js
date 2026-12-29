// Building-specific architectural models for the UoN Main Campus.
// Each builder follows published photographs (see docs/UON_ARCHITECTURE.md).
// Plans come from the mapped outlines. Storey heights, bay widths and setbacks
// are read by proportion from photographs and are not surveyed.
import * as THREE from 'three';
import {roofFrame,foldedRoofGeometry,clip} from './campus-roofs.js';
import {enhance,seededRandom} from './realism.js';
import {buildMechanical,buildAmerican,buildCivil,buildFaculty,buildLabs,buildPolice,buildFrontages,shed} from './campus-precinct.js';

const BASE=.20;
export const architecture={
  towers:{summary:'Two pale panel-clad slabs flank a recessed centre of blue glass strips and balconied floors; curved podium front with an orange terrace, taller east core and octagonal helipad.',confidence:'Photo-referenced south front and roof; north front adapted from an aerial'},
  admin:{summary:'Eight folded gables on tapered pebble-faced piers, hexagonal glazed bays, green soffits, cantilevered sunshades and a continuous entrance canopy.',confidence:'Photo-referenced court front; rear front assumed to repeat it'},
  gandhi:{summary:'Five storeys of white spandrel bands and ribbon windows, terracotta-panelled wing ends, ochre stair blocks, fin clerestory and low pale gabled roofs.',confidence:'Photo-referenced from the court, the lawn and two aerials'},
  education:{summary:'Three white storeys on an open ground-floor arcade, projecting fins with horizontal louvres, perforated end panels, light-blue roof.',confidence:'Photo-referenced east and south fronts; west front assumed similar'},
  library:{summary:'Three concrete wings around a triangular atrium with a white saw-tooth roof; deep blank bands over narrow ribbon windows, raised on columns above red-framed glazing.',confidence:'Photo-referenced aerials and entrance; wing thickness estimated'},
  taifa:{summary:'Plain rendered hall volume with a flat brown roof behind a low parapet.',confidence:'Aerial photographs only; walls facing the court are partly hidden'},
  podium:{summary:'Pale panelled lecture-theatre podium with coping bands.',confidence:'Partly photo-referenced'},
  link:{summary:'Three-storey link with ribbed white spandrels and ribbon windows.',confidence:'Photo-referenced court front'},
  stone:{summary:'Windowless block faced in mixed coursed stone.',confidence:'Photo-referenced court front'},
  'eight44':{summary:'Three-storey concrete block with rounded corner drums and strip windows.',confidence:'Photo-referenced entrance front'},
  mechanical:{summary:'Five storeys of windows behind close-set pale fins, blue roof and brick end tower, with a low windowless hall and blue-framed entrance towards the road.',confidence:'Photo-referenced road front and roof; rear front assumed to repeat it'},
  american:{summary:'Four storeys of white panels and ribbon windows between slim columns, a deep blue roof band and white roof rooms.',confidence:'Photo-referenced road front, partly hidden by trees; entrance position and rear assumed'},
  civil:{summary:'White gabled wings with blue pediments either side of open galleries under a hanging-curve canopy, with a disc-shaped water tank behind.',confidence:'Photo-referenced road front and roof; depth of the inner court and rear assumed'},
  faculty:{summary:'Long range of laboratories, offices and conference hall under a brown ridge roof.',confidence:'Roof from satellite imagery; walls and height assumed'},
  labs:{summary:'Low laboratory and office range.',confidence:'Mapped outline; elevations and roof assumed'},
  police:{summary:'Cream three-storey block with pierced screens beside a covered gate, two-storey range along the drive and maroon ridge roofs round a yard.',confidence:'Photo-referenced gate side; the other ranges follow satellite roofs, elevations assumed'},
  redshed:{summary:'Small white building with a red roof and blue doors beside the car park.',confidence:'Photo-referenced aerial'},
  blueshed:{summary:'Small building with a blue roof.',confidence:'Roof colour from satellite imagery; walls assumed'},
  greyshed:{summary:'Small single-storey building.',confidence:'Mapped outline; appearance assumed'}
};
// Mapped neighbours that photographs identify clearly enough to model.
export const contextArchitecture={1408833838:'podium',1302548201:'link',1302548202:'stone',79418625:'eight44',
  244282966:'mechanical',248965456:'american',125224209:'civil',248966938:'faculty',248966923:'labs',248966962:'labs',244282776:'labs',248965907:'labs',
  239939615:'police',445860811:'redshed',1302554836:'blueshed',445860804:'greyshed',1199232523:'greyshed',1199232524:'redshed'};
export const contextNames={239939615:'Central Police Station',125224209:'Civil Engineering Block',1408833838:'UoN Towers podium'};

const palette={
  white:['render',0xffffff,.72],panel:['cladding',0xe9eae8,.5],concrete:['cladding',0xc9c3b6,.88],terracotta:['cladding',0xc88468,.7],
  ochre:['render',0xf6cb84,.85],pebble:['pebble',0xffffff,.96],rubble:['rubble',0xffffff,.95],render:['render',0xa9abac,.92],brown:['stone',0x80624f,.9],
  soffit:['render',0x2f5a4c,.75],timber:['stone',0x7b4c33,.7],ribbed:['roofMetal',0xf4f1e8,.7],
  roofZinc:['roofMetal',0xd2ccbf,.8],roofBlue:['roofBlue',0xd6e8ee,.75],roofCream:['roofMetal',0xe0d8ae,.85],roofBrown:['roofMetal',0x9a8470,.95],
  roofWhite:['roofMetal',0xffffff,.6],roofGrey:['roof',0xd6d2ca,.95],terrace:['terracotta',0xf07a45,.85],
  brickGrey:['cladding',0xa2927f,.95],concreteDark:['cladding',0x9d988c,.92],roofRed:['roofMetal',0xb0503f,.9],roofBlueStrong:['roofMetal',0x6f9fc6,.85],roofRust:['roofMetal',0xc09a7c,.95],roofTan:['roof',0xfff0da,.95],roofDark:['roofMetal',0x6d5a4b,.95],
  maroonRoof:['roofMetal',0x96463b,.9],cream:['render',0xfff0c4,.85],screen:['render',0xc9b896,.95],tan:['render',0xc79c78,.9],inside:['stone',0x3c3a37,1]
};
const paints={mullion:0x5d5142,red:0x9a2230,blue:0x58b4d6,steel:0xb9bdbd,dark:0x2b2f31,letters:0x3b3f42,hedge:0x4a6530,blueTrim:0x3f9fc9,brownRed:0x6e3a30,maroon:0x7a2c28,navy:0x232f4b,policeRed:0xc4242b,policeYellow:0xf0bd1a,creamLine:0xb9ad8a,skyPanel:0x9cc6da,brass:0xb08a3e};

export class Model{
  constructor(points,height,surfaces,seed,neighbours=[]){
    this.neighbours=neighbours;
    this.group=new THREE.Group();this.points=points;this.h=height;this.surfaces=surfaces;this.random=seededRandom(seed);
    this.materials=new Map();this.surface=new Map();this.instances=new Map();this.frame=roofFrame(points);
    let s=0;points.forEach((a,i)=>{const b=points[(i+1)%points.length];s+=a.x*b.z-b.x*a.z;});this.sign=s>=0?1:-1;
  }
  material(key){
    if(!this.materials.has(key)){
      let m;
      if(key==='glass')m=enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.08,metalness:.35,envMapIntensity:1.1}),'plain');
      else if(key==='blueGlass')m=enhance(new THREE.MeshStandardMaterial({color:0x3a84bd,roughness:.10,metalness:.5,envMapIntensity:1.2,side:THREE.DoubleSide}),'plain');
      else if(paints[key]!==undefined)m=enhance(new THREE.MeshStandardMaterial({color:paints[key],roughness:.6}),'plain');
      else{const [map,color,roughness]=palette[key];m=this.surfaces.base(map,{color,roughness,side:THREE.DoubleSide});}
      this.materials.set(key,m);
    }
    return this.materials.get(key);
  }
  // Loose triangles in world space with uv in metres.
  quad(key,a,b,c,d,uv){
    if(!this.surface.has(key))this.surface.set(key,{p:[],uv:[]});
    const s=this.surface.get(key);
    for(const [v,t] of [[a,uv[0]],[b,uv[1]],[c,uv[2]],[a,uv[0]],[c,uv[2]],[d,uv[3]]]){s.p.push(v[0],v[1],v[2]);s.uv.push(t[0],t[1]);}
  }
  tri(key,a,b,c,uv){
    if(!this.surface.has(key))this.surface.set(key,{p:[],uv:[]});
    const s=this.surface.get(key);[[a,uv[0]],[b,uv[1]],[c,uv[2]]].forEach(([v,t])=>{s.p.push(...v);s.uv.push(...t);});
  }
  box(key,p,s,angle=0,color){
    if(s.some(v=>!(v>0)))return;
    if(!this.instances.has(key))this.instances.set(key,[]);
    this.instances.get(key).push({p:[p[0],p[1]+BASE,p[2]],s,angle,color});
  }
  prism(key,points,y0,y1,{top=key,bottom=null}={}){
    let along=0;
    points.forEach((a,i)=>{const b=points[(i+1)%points.length],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.01)return;
      this.quad(key,[a.x,y0+BASE,a.z],[b.x,y0+BASE,b.z],[b.x,y1+BASE,b.z],[a.x,y1+BASE,a.z],[[along,y0],[along+l,y0],[along+l,y1],[along,y1]]);along+=l;});
    const flat=points.map(p=>new THREE.Vector2(p.x,p.z));
    for(const ids of THREE.ShapeUtils.triangulateShape(flat,[]))for(const [k,y] of [[top,y1],[bottom,y0]])if(k){
      const v=ids.map(i=>[points[i].x,y+BASE,points[i].z]);this.tri(k,v[0],v[1],v[2],v.map(q=>[q[0],q[2]]));}
  }
  parapet(points,y,height,thickness,key){
    points.forEach((a,i)=>{const e=this.edge(a,points[(i+1)%points.length]);if(e.len>.2)e.put(key,e.len/2,y+height/2,e.len+thickness*.6,height,thickness,-thickness*.3);});
  }
  /** A facade plane: t runs along the edge, y up, offset outwards. */
  edge(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len,nx=this.sign*uz,nz=-this.sign*ux,angle=-Math.atan2(dz,dx),model=this;
    const at=(t,o=0)=>({x:a.x+ux*t+nx*o,z:a.z+uz*t+nz*o});
    return {a,b,len,nx,nz,angle,at,
      put(key,t,y,w,h,d=.14,o=0,color){const p=at(t,o);model.box(key,[p.x,y,p.z],[w,h,d],angle,color);},
      pane(t,y,w,h,o=.05,tint=[.055,.085,.10]){const r=model.random(),k=.6+model.random()*.65,p=at(t,o);
        model.box('glass',[p.x,y,p.z],[w,h,.10],angle,r<.14?new THREE.Color(.30,.285,.25).multiplyScalar(k):new THREE.Color(...tint).multiplyScalar(k));},
      /** Extrude a flat outline [[t,y]...] outwards between two offsets. */
      plate(key,outline,o0,o1){
        const v=(q,o)=>{const p=at(q[0],o);return [p.x,q[1]+BASE,p.z];};
        for(const ids of THREE.ShapeUtils.triangulateShape(outline.map(q=>new THREE.Vector2(...q)),[]))for(const o of [o0,o1]){const c=ids.map(i=>outline[i]);model.tri(key,v(c[0],o),v(c[1],o),v(c[2],o),c);}
        outline.forEach((q,i)=>{const r=outline[(i+1)%outline.length],l=Math.hypot(r[0]-q[0],r[1]-q[1]),d=o1-o0;model.quad(key,v(q,o0),v(r,o0),v(r,o1),v(q,o1),[[0,0],[l,0],[l,d],[0,d]]);});
      }};
  }
  /** True where a neighbour stands within half a metre: party walls carry no projections. */
  abuts(e){return this.neighbours.some(ring=>[.15,.5,.85].some(t=>insideRing(e.at(e.len*t,.5),ring)));}
  /** Extent of a band along edge i: past the corners, or just short of them where the next side is a party wall. */
  reach(edges,i,past){const n=edges.length,end=k=>this.abuts(edges[(i+k+n)%n])?-.12:past,a=end(-1),b=end(1);return {t:edges[i].len/2+(b-a)/2,w:edges[i].len+a+b};}
  clearance(e,t){const q=e.at(t);return this.neighbours.reduce((d,ring)=>ring.reduce((d,a,i)=>{const b=ring[(i+1)%ring.length],x=b.x-a.x,z=b.z-a.z,k=Math.min(1,Math.max(0,((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z||1)));return Math.min(d,Math.hypot(q.x-a.x-x*k,q.z-a.z-z*k));},d),1e9);}
  edges(points=this.points){return points.map((a,i)=>this.edge(a,points[(i+1)%points.length]));}
  /** Gabled roof over a rectangle of four corners; ridge joins the midpoints of the short sides. */
  gable(key,corners,y,rise,end='white'){
    const data=foldedRoofGeometry(corners,'v',1,rise,y+BASE);if(!data)return;
    for(const [k,p,uv] of [[key,data.roof,data.roofUV],[end,data.side,data.sideUV]])for(let i=0;i<p.length;i+=9)
      this.tri(k,p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9),[0,1,2].map(j=>[uv[(i/3+j)*2],uv[(i/3+j)*2+1]]));
  }
  sign3d(text,edge,t,y,width,height,offset,color='#3a3f42',font='600 {}px Georgia, "Times New Roman", serif'){
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=Math.max(64,Math.round(2048*height/width));
    const c=canvas.getContext('2d');c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    let size=canvas.height*.86;do{c.font=font.replace('{}',size);size*=.96;}while(c.measureText(text).width>canvas.width*.97&&size>12);
    c.fillText(text,canvas.width/2,canvas.height/2);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),enhance(new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:.12,roughness:.6}),'plain'));
    const p=edge.at(t,offset);mesh.position.set(p.x,y+BASE,p.z);mesh.rotation.y=Math.atan2(edge.nx,edge.nz);mesh.name='sign: '+text;this.group.add(mesh);
  }
  column(key,x,z,y0,y1,r){
    if(!this.instances.has('column:'+key))this.instances.set('column:'+key,[]);
    this.instances.get('column:'+key).push({p:[x,(y0+y1)/2+BASE,z],s:[r,y1-y0,r],angle:0});
  }
  /** Shallow satellite dish tilted towards the equator. */
  dish(x,y,z,r){const g=new THREE.SphereGeometry(r*1.25,20,8,0,Math.PI*2,0,.92);g.translate(0,-r*1.25,0).rotateX(Math.PI+.55).translate(x,y+BASE,z);const mesh=new THREE.Mesh(g,this.material('white'));mesh.castShadow=true;this.group.add(mesh);}
  finish(id){
    for(const [key,s] of this.surface){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(s.uv,2));g.computeVertexNormals();
      const m=new THREE.Mesh(g,this.material(key));m.name=key;m.castShadow=m.receiveShadow=true;this.group.add(m);
    }
    const o=new THREE.Object3D();
    for(const [k,items] of this.instances){
      const round=k.startsWith('column:'),key=round?k.slice(7):k;
      const m=new THREE.InstancedMesh(round?new THREE.CylinderGeometry(1,1,1,18):new THREE.BoxGeometry(1,1,1),this.material(key),items.length);
      items.forEach((it,i)=>{o.position.set(...it.p);o.rotation.set(0,it.angle,0);o.scale.set(...it.s);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(it.color)m.setColorAt(i,it.color.isColor?it.color:new THREE.Color(it.color));});
      m.name=k;m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();this.group.add(m);
    }
    this.group.name=id+' architectural model';this.group.traverse(n=>{n.userData.id=id;});return this.group;
  }
}
const P=(x,z)=>({x,z});
function meet(p,d,q,e){const c=d.x*e.z-d.z*e.x,t=((q.x-p.x)*e.z-(q.z-p.z)*e.x)/c;return P(p.x+d.x*t,p.z+d.z*t);}
const nearest=(edges,x,z)=>edges.reduce((best,e)=>{const m=e.at(e.len/2),d=Math.hypot(m.x-x,m.z-z);return !best||d<best.d?{e,d}:best;},null).e;

/** White spandrels alternating with continuous windows. */
function ribbons(m,e,{y0,y1,floors,spandrel=.42,bay=1.6,key='white',trim=null,mullion='mullion',depth=.34}){
  const fh=(y1-y0)/floors,n=Math.max(1,Math.round(e.len/bay)),w=e.len/n;
  for(let f=0;f<floors;f++){
    const y=y0+f*fh;
    e.put(key,e.len/2,y+fh*spandrel/2,e.len+.04,fh*spandrel,depth,depth*.35);
    if(trim)e.put(trim,e.len/2,y+.07,e.len+.05,.14,depth+.05,depth*.36);
    for(let j=0;j<n;j++){
      e.pane(w*(j+.5),y+fh*(spandrel+1)/2,w*.95,fh*(1-spandrel)*.98,-.02);
      e.put(mullion,w*j+.04,y+fh*(spandrel+1)/2,.07,fh*(1-spandrel),.10,.05);
    }
    e.put(mullion,e.len/2,y+fh*(spandrel+(1-spandrel)*.62),e.len,.06,.09,.05);
  }
}

function buildAdmin(m){
  const sides=m.edges(); // Mapped walls, before the frame winding is applied.
  m.sign=1; // Frame rectangles run u then v, whatever the source winding.
  const {frame:f,h}=m,{u0,v0,v1,world}=f,V=v1-v0,bays=8,rise=1.75,over=1.7,thick=.26;
  // The Towers stand just beyond the west end, so nothing projects from that wall.
  const plan=f.local.map(p=>({u:p.u-u0,v:p.v-v0})),onFront=p=>p.v<.3,onRear=p=>p.v>V-.3;
  const west=Math.max(...plan.filter(p=>onFront(p)||onRear(p)).map(p=>p.u)),s0=.15,U=west-.3,B=U/bays;
  const c=(u,v)=>world(u0+s0+u,v0+v),q=(p,y)=>{const w=world(u0+p.u,v0+p.v);return [w.x,y+BASE,w.z];};
  for(const v of [1.5,V-1.5]){const l=c(.3,v),k=c(U-.3,v);m.quad('inside',[l.x,BASE,l.z],[k.x,BASE,k.z],[k.x,h-.3+BASE,k.z],[l.x,h-.3+BASE,l.z],[[0,0],[U,0],[U,h],[0,h]]);}
  const profile=u=>{const t=Math.min(bays,Math.max(0,u/B));return h+rise*(1-Math.abs(t%1*2-1));},top=p=>profile(p.u-s0);
  const folds=Array.from({length:bays*2+1},(_,k)=>s0+k*B/2),split=(a,b)=>{const d=b.u-a.u,t=[0,1];if(Math.abs(d)>1e-6)for(const k of folds){const x=(k-a.u)/d;if(x>1e-5&&x<1-1e-5)t.push(x);}
    return t.sort((x,y)=>x-y).map(t=>({u:a.u+d*t,v:a.v+(b.v-a.v)*t}));};
  // Zig-zag concrete roof with a white fascia and green soffit. It oversails both
  // fronts, but draws in over the two western rear bays beside the Towers podium.
  const clearRear=2,step=s0+U-clearRear*B,near=.45,roof=[];
  plan.forEach((p,i)=>{
    roof.push(onFront(p)?{u:p.u,v:-over}:onRear(p)?{u:p.u,v:V+(p.u>step?near:over)}:p);
    const n=plan[(i+1)%plan.length];if(onRear(p)&&onRear(n)&&(p.u>step)!==(n.u>step)){const out=p.u>step?[near,over]:[over,near];for(const o of out)roof.push({u:step,v:V+o});}
  });
  for(const ids of THREE.ShapeUtils.triangulateShape(roof.map(p=>new THREE.Vector2(p.u,p.v)),[]))for(let k=0;k<=folds.length;k++){
    let piece=ids.map(i=>roof[i]);if(k)piece=clip(piece,'u',folds[k-1],true);if(k<folds.length&&piece.length)piece=clip(piece,'u',folds[k],false);
    for(let j=1;j+1<piece.length;j++){const t=[piece[0],piece[j],piece[j+1]],uv=t.map(p=>[p.v,p.u]);m.tri('roofZinc',...t.map(p=>q(p,top(p))),uv);m.tri('soffit',...t.map(p=>q(p,top(p)-thick)),uv);}
  }
  roof.forEach((a,i)=>{const line=split(a,roof[(i+1)%roof.length]);for(let j=1;j<line.length;j++){const [k,l]=[line[j-1],line[j]],w=Math.hypot(l.u-k.u,l.v-k.v);
    m.quad('white',q(k,top(k)-thick-.06),q(l,top(l)-thick-.06),q(l,top(l)+.05),q(k,top(k)+.05),[[0,0],[w,0],[w,.4],[0,.4]]);}});
  for(const [front,first] of [[m.edge(c(0,0),c(U,0)),0],[m.edge(c(U,V),c(0,V)),clearRear]]){ // first: bays kept free of canopies
    const yc=3.75,yk=5.15,band=.85,yt=4.35,out=.35;
    for(let j=0;j<=bays;j++){
      // Tapered pier flaring into the zig-zag transfer band.
      const x=j*B,L=j===0?0:1,R=j===bays?0:1;
      front.plate('pebble',[[x-L*.62,h],[x+R*.62,h],[x+R*1.02,yk],[x+R*B/2,yc],[x+R*B/2,yc-band],[x+R*1.75,yt],[x-L*1.75,yt],[x-L*B/2,yc-band],[x-L*B/2,yc],[x-L*1.02,yk]],-.55,out);
      if(j===bays)continue;
      const mid=x+B/2;
      front.plate('pebble',[[mid-.55,0],[mid+.55,0],[mid+.72,yc-band+.14],[mid,yc-band-.02],[mid-.72,yc-band+.14]],-.5,out-.05);
      // Recessed glazing: five vertical divisions with panes that follow the gable.
      const cols=5,span=B-1.5,cw=span/cols,rows=[[yc+.2,6.3],[6.4,8.25],[8.6,10.4],[10.5,12.3],[12.4,h-.12]];
      const at=front.at(mid),solid=Math.hypot(at.x-57.4,at.z+7.5)<14&&front.nz>0; // The two eastern bays are largely brown panels with small windows.
      for(let i=0;i<cols;i++){
        const t=x+.75+cw*(i+.5),gableTop=profile(t)-.32;
        for(const [lo,hi] of rows){
          const small=solid&&lo>8;
          if(solid)front.put('brown',t,(lo+hi)/2,cw*.94,hi-lo,.1,-1.32);
          if(!solid||hi-lo<1.86)front.pane(t,(lo+hi)/2,cw*(small?.80:.92),(hi-lo)*(small?.62:.96),small?-1.22:-1.28,[.030,.042,.046]);
        }
        front.pane(t,(h-.05+gableTop)/2,cw*.9,Math.max(.1,gableTop-h+.05),-1.28,[.035,.05,.055]);
        front.put('mullion',t-cw/2,(yc+gableTop)/2,.16,gableTop-yc,.34,-1.12);
      }
      front.put('mullion',x+B-.75,(yc+h)/2,.16,h-yc,.34,-1.12);
      for(const y of [6.35,8.42,10.45,12.35])front.put('mullion',mid,y,span,.12,.2,-1.18);
      // Library windows behind the ground-floor columns.
      for(let i=0;i<4;i++)front.pane(x+B*(i+.5)/4,1.75,B/4*.9,3.1,-1.3,[.028,.036,.04]);
    }
    // Cantilevered sunshades across every other pier, then the long canopy.
    for(let j=1;j<bays;j+=2)if(j>first||!first){front.put('white',j*B,8.45,B*1.24,.17,1.75,1.05);front.put('soffit',j*B,8.33,B*1.2,.10,1.68,1.02);}
    const from=first?first*B:-1.5,run=U+1.5-from;
    front.put('white',from+run/2,2.72,run,.20,3.1,1.75);front.put('soffit',from+run/2,2.59,run-.2,.08,3,1.72);
    for(let j=first;j<=bays;j++)front.put('pebble',Math.min(U-.3,Math.max(.3,(j+.0)*B)),1.32,.34,2.6,.34,2.75);
  }
  // Side walls follow every mapped corner and rise to the folded roof.
  plan.forEach((a,i)=>{
    const b=plan[(i+1)%plan.length],e=sides[i];if(onFront(a)&&onFront(b)||onRear(a)&&onRear(b))return;
    const line=split(a,b);let t=0;for(let j=1;j<line.length;j++){const [k,l]=[line[j-1],line[j]],w=Math.hypot(l.u-k.u,l.v-k.v);m.quad(k.u>U/2?'pebble':'brown',q(k,0),q(l,0),q(l,top(l)-.1),q(k,top(k)-.1),[[t,0],[t+w,0],[t+w,h],[t,h]]);t+=w;}
    if(a.u<U/2&&e.len>2&&!m.abuts(e))for(let t=.6;t<e.len-.3;t+=1.05)e.put('timber',t,h/2+1.3,.10,h-2.8,.16,.06);
    // The west wall is pebble-faced with small scattered openings.
    if(a.u>U/2)for(let n=0;n<34;n++)e.put('glass',1.2+(n*7.31)%Math.max(1,e.len-2.4),4.8+(n*3.37)%(h-6.2),.34,.34,.08,.0,new THREE.Color(.5,.52,.5));
  });
  for(const [u,v] of [[0,.45],[0,V-.45],[U,.45],[U,V-.45]]){const p=c(u,v);m.box('pebble',[p.x,h/2,p.z],[.6,h-.3,.9],f.angle);}
  const court=nearest([m.edge(c(0,0),c(U,0)),m.edge(c(U,V),c(0,V))],15,12);
  m.sign3d('MAHATMA GANDHI GRADUATE LIBRARY',court,U*.46,3.0,13,.42,3.34,'#23282a');
}

function buildEducation(m){
  const north={sign:m.sign,edges:m.edges()};m.sign=1;
  const {frame:f,h}=m,{u0,u1,v0,v1,world}=f,U=u1-u0,V=v1-v0,c=(u,v)=>world(u0+u,v0+v),ground=4.1,fh=(h-1.2-ground)/3;
  // The stepped north end is mapped; the Towers stand half a metre beyond it.
  const plan=m.points,local=f.local.map(p=>({u:p.u-u0,v:p.v-v0})),starts=v=>Math.min(...local.filter(p=>Math.abs(p.v-v)<.3).map(p=>p.u)),nc=starts(0),nw=starts(V);
  m.prism('white',plan,ground-.35,h,{top:'roofBlue',bottom:'white'});
  m.prism('white',[c(nc+.3,3.4),c(U-.6,3.4),c(U-.6,V-1.2),c(nc+.3,V-1.2)],0,ground);
  m.gable('roofBlue',plan,h+.02,.55);m.sign=north.sign;m.parapet(plan,h,.72,.24,'white');m.sign=1;
  const lift=c(U*.80,V*.42);m.box('white',[lift.x,h+1.5,lift.z],[4.6,2.7,3.6],f.angle);
  for(const [e,court] of [[m.edge(c(nc,0),c(U,0)),true],[m.edge(c(U,V),c(nw,V)),false]]){
    const U=e.len;
    // Along the court front, t runs from the north end to the south end.
    const T=t=>court?t:U-t,screen=U*.735,plain=U*.655;
    const n=Math.round(plain/2.72),bw=plain/n;
    for(let fl=0;fl<3;fl++){
      const y=ground+fl*fh;
      e.put('white',U/2,y+.36,U,.72,.5,.12);
      for(let j=0;j<n;j++){
        const t=T(bw*(j+.5));e.pane(t,y+fh*.42,bw*.86,fh*.40,-.02);e.pane(t,y+fh*.76,bw*.86,fh*.3,-.02,[.04,.05,.055]);
        e.put('steel',t,y+fh*.42,.06,fh*.4,.1,.06);
        // Horizontal louvres shade the upper part of every bay.
        for(let k=0;k<7;k++)e.put('white',t,y+fh*.60+k*.205,bw*.9,.065,.34,.50);
      }
      for(let j=0;j<=n;j++)e.put('white',T(Math.max(.13,bw*j)),y+fh*.6,.22,fh*.82,.95,.40);
      for(let j=0;j<3;j++){const t=T(plain+(screen-plain)*(j+.5)/3);for(const s of [-.42,.42])e.pane(t+s,y+fh*.56,.72,fh*.62,.0);e.put('white',t+(screen-plain)/6*(court?1:-1),y+fh*.56,.34,fh*.75,.5,.2);}
      // Pierced block screens towards the south end.
      const s0=screen+.5,s1=U-.8,cols=Math.floor((s1-s0)/.62);
      for(let r=0;r<4;r++)for(let j=0;j<cols;j++)if((j+r)%2===0||j%5===0)e.put('dark',T(s0+(j+.5)*(s1-s0)/cols),y+1.02+r*.56,.17,.40,.08,.015);
      for(const yy of [y+.74,y+fh-.12])e.put('white',T((s0+s1)/2),yy,s1-s0+.6,.12,.3,.10);
    }
    for(let j=0;j<=n;j+=2)e.put('white',T(Math.max(.2,bw*j)),h-.62,.22,.22,1.5,.6);
    const cols=Math.round(U/5.45);for(let j=0;j<=cols;j++)e.put('white',Math.min(U-.3,Math.max(.3,U*j/cols)),ground/2,.46,ground,.46,-.45);
    for(let j=0;j<cols*2;j++){const p=e.at(U*(j+.5)/cols/2,-3.32);m.box('glass',[p.x,1.7,p.z],[U/cols/2*.86,2.3,.1],e.angle,new THREE.Color(.05,.07,.08).multiplyScalar(.7+m.random()*.6));}
    if(court)m.sign3d('EDUCATION BUILDING',e,U*.42,ground+.36,7,.46,.41,'#1d57a0');
  }
  // South gable: three tiers of close vertical fins and a blue band below.
  for(const e of [m.edge(c(U,0),c(U,V))]){
    for(let fl=0;fl<3;fl++){const y=ground+fl*fh,n=Math.round(V/.82);e.put('dark',V/2,y+fh*.60,V-1.2,fh*.52,.08,.02);for(let j=0;j<=n;j++)e.put('white',.5+(V-1)*j/n,y+fh*.60,.24,fh*.6,.5,.2);}
    e.put('blue',V/2,ground-.05,V+.05,.32,.12,.05);
  }
  // Shallow fins on the longer walls of the stepped north end.
  for(const e of north.edges){const u=(e.a.x+e.b.x)/2*f.ux+(e.a.z+e.b.z)/2*f.uz-u0;if(u>U/3||e.len<4)continue;
    for(let fl=0;fl<3;fl++){const y=ground+fl*fh,n=Math.round(e.len/.82);e.put('dark',e.len/2,y+fh*.60,e.len-1,fh*.52,.08,.0);for(let j=0;j<=n;j++)e.put('white',.4+(e.len-.8)*j/n,y+fh*.60,.24,fh*.6,.2,.06);}}
}

function buildLibrary(m){
  const p=m.points,h=m.h,ground=4.2,fh=(h-ground-.6)/4;
  const inward=(a,b,d)=>{const e=m.edge(a,b);return {p:P(a.x-e.nx*d,a.z-e.nz*d),d:P((b.x-a.x)/e.len,(b.z-a.z)/e.len)};};
  // Outer walls of the three wings in the mapped outline.
  const west=inward(p[3],p[4],17.5),east=inward(p[8],p[9],15.5),north=inward(p[13],p[14],14.5);
  const A=meet(west.p,west.d,north.p,north.d),Bp=meet(north.p,north.d,east.p,east.d),C=meet(east.p,east.d,west.p,west.d);
  m.prism('concrete',m.points,ground,h-.5,{top:'roofBrown',bottom:'timber'});
  // Ground floor set back behind round columns with red-framed glazing.
  const cx=p.reduce((s,q)=>s+q.x,0)/p.length,cz=p.reduce((s,q)=>s+q.z,0)/p.length,shrink=.86,core=p.map(q=>P(cx+(q.x-cx)*shrink,cz+(q.z-cz)*shrink));
  m.prism('inside',core,0,ground);
  for(const e of m.edges(core)){if(e.len<2)continue;const n=Math.max(1,Math.round(e.len/2.3)),w=e.len/n;
    for(let j=0;j<n;j++){for(const [y,k] of [[.95,1.7],[2.55,1.3],[3.7,.85]])e.pane(w*(j+.5),y,w*.95,k*.95,.06,[.045,.055,.058]);e.put('red',w*j,ground/2,.11,ground,.16,.14);}
    for(const y of [.08,1.85,3.24])e.put('red',e.len/2,y,e.len,.10,.15,.14);}
  m.edges().forEach((e,i)=>{
    if(e.len<1)return;
    const blank=i===4||(e.len<9&&i!==6); // Wing ends are blank concrete with small slots.
    const n=Math.max(1,Math.round(e.len/6));
    if(e.len>6)for(let j=0;j<=n;j++){const q=e.at(Math.min(e.len-1.2,Math.max(1.2,e.len*j/n)),-1.25);m.column('white',q.x,q.z,0,ground,.42);}
    if(blank){for(let f=0;f<4;f++)e.put('dark',.6,ground+fh*(f+.35),.7,.5,.1,.02);return;}
    for(let f=0;f<4;f++){
      const y=ground+f*fh,sill=fh*.68;
      e.put('dark',e.len/2,y+sill+(fh-sill)/2,e.len-.6,fh-sill,.08,.03);
      const k=Math.max(1,Math.round(e.len/2.6)),w=(e.len-.6)/k;for(let j=0;j<k;j++)e.pane(.3+w*(j+.5),y+sill+(fh-sill)/2,w*.93,(fh-sill)*.8,.05,[.04,.045,.05]);
      // Deep upstand bands stand proud, so each window strip sits in shadow.
      e.put('concrete',e.len/2,y+sill/2,e.len+.1,sill,.95,.40);
    }
    e.put('concrete',e.len/2,h-.35,e.len+.1,.95,.95,.40);
  });
  m.parapet(m.points,h-.5,.95,.4,'concrete');
  // Shallow brown sheeted roofs over the wings; pale upstand round the atrium.
  const wing=(a,b,c,d,rise)=>m.gable('roofBrown',[a,b,c,d],h-.42,rise);
  const along=(o,s)=>P(o.p.x+o.d.x*s,o.p.z+o.d.z*s);
  wing(P(p[3].x+.9,p[3].z+1.6),P(p[4].x+1,p[4].z-.7),along(west,64),along(west,1.5),.95);
  wing(P(p[8].x-.9,p[8].z-1.6),P(p[9].x-.9,p[9].z+1.6),along(east,41),along(east,1.5),.95);
  m.prism('white',[A,Bp,C],h-.6,h+.9,{top:'inside'});
  // Saw-tooth atrium: ridges run back from the east side to the west side.
  const folds=5,y=h+.9+BASE,lerp=(a,b,t)=>P(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t),v=(q,yy)=>[q.x,yy,q.z];
  for(let k=0;k<folds;k++){
    const t0=k/folds,t1=(k+1)/folds,tm=(t0+t1)/2,E0=lerp(Bp,C,t0),E1=lerp(Bp,C,t1),Em=lerp(Bp,C,tm),W0=lerp(A,C,t0),W1=lerp(A,C,t1),Wm=lerp(A,C,tm),peak=y+4.6*(1-.42*tm);
    const L=Math.hypot(E0.x-W0.x,E0.z-W0.z),s=5;
    m.quad('roofWhite',v(W0,y),v(E0,y),v(Em,peak),v(Wm,peak),[[0,0],[0,L],[s,L],[s,0]]);
    m.quad('roofWhite',v(Wm,peak),v(Em,peak),v(E1,y),v(W1,y),[[0,0],[0,L],[s,L],[s,0]]);
    m.tri('ribbed',v(E0,y),v(E1,y),v(Em,peak),[[0,0],[8,0],[4,5]]);m.tri('ribbed',v(W0,y),v(W1,y),v(Wm,peak),[[0,0],[8,0],[4,5]]);
  }
  const tank=P(-63,75);for(const [dx,dz] of [[0,0],[2.3,.6],[.9,2.3]])m.column('dark',tank.x+dx-6,tank.z+dz-3,h-.4,h+1.7,.95);
  // Entrance portal on the front that faces the Great Court side.
  const entry=m.edge(core[8],core[9]);const t=entry.len*.62;
  for(const s of [-1,1])entry.put('white',t+s*3.3,1.55,.5,3.1,.6,.4);entry.put('white',t,2.95,7.1,.62,.6,.4);
  m.sign3d('JOMO KENYATTA MEMORIAL LIBRARY',entry,t,2.96,6.2,.32,.73,'#4a4a48');
}

function buildGandhi(m){
  const p=m.points,h=m.h,low=h-1.55,floors=5,edges=m.edges(),f=m.frame,c=(u,v)=>f.world(f.u0+u,f.v0+v);
  m.prism('white',p,0,h-.2,{top:'roofCream'});
  edges.forEach((e,i)=>{
    if(e.len<1.2)return;
    const west=[3,4,6,7].includes(i),end=e.len<11.5&&!west;
    if(west){
      // Ochre stair and lavatory blocks with small grouped windows.
      e.put('ochre',e.len/2,h/2+.25,e.len+.1,h+.5,.34,.06);
      const list=i===7?[.52]:i===3?[.30,.68]:i===6?[.38,.52,.66]:[.5];
      for(let fl=0;fl<floors;fl++)for(const u of list){const t=e.len*u,yy=2.35+fl*(low/floors),w=i===7?.62:1.15;if(i===7&&fl===0)continue;e.put('white',t,yy,w+.2,.86,.12,.24);e.pane(t,yy,w,.66,.30);}
    }else if(end){
      // Square terracotta panels close the ends of the wings.
      e.put('dark',e.len/2,.35,e.len,.7,.3,.02);
      const o=.22,q0=e.at(-.12,o),q1=e.at(e.len+.12,o);m.quad('terracotta',[q0.x,.6+BASE,q0.z],[q1.x,.6+BASE,q1.z],[q1.x,h+.35+BASE,q1.z],[q0.x,h+.35+BASE,q0.z],[[0,0],[e.len+.24,0],[e.len+.24,h],[0,h]]);
      for(const t of [-.12,e.len+.12])e.put('terracotta',t,h/2+.47,.12,h-.25,.5,0);
    }else{
      ribbons(m,e,{y0:.25,y1:low,floors,spandrel:.44,bay:1.45,trim:'blue'});
      // Top band: closely spaced pale fins under the eaves.
      e.put('white',e.len/2,low+.18,e.len+.05,.40,.5,.14);e.put('dark',e.len/2,low+.75,e.len,.85,.08,.02);
      const n=Math.round(e.len/.95);for(let j=0;j<=n;j++)e.put('white',e.len*j/n,low+.76,.24,.82,.34,.12);
      e.put('white',e.len/2,h-.16,e.len+.3,.34,.75,.20);
      const spacing=e.len/Math.max(1,Math.round(e.len/7.2));for(let t=0;t<=e.len+.1;t+=spacing)e.put('white',t,low/2,.22,low,.30,.05);
    }
  });
  // Full-height terracotta slab over the entrance on the court-facing wing.
  const court=edges[16],t=court.len*.42;
  court.put('terracotta',t,h/2+1.9,8.2,h+1.4,1.1,.62);
  {const o=1.2,a=court.at(t-4.1,o),b=court.at(t+4.1,o);m.quad('terracotta',[a.x,3.3,a.z],[b.x,3.3,b.z],[b.x,h+2.8,b.z],[a.x,h+2.8,a.z],[[0,0],[8.2,0],[8.2,h],[0,h]]);}
  court.put('white',t,3.05,10.4,.28,3.0,1.5);for(const s of [-4.4,4.4])court.put('brown',t+s,1.45,.6,2.9,.6,2.6);
  // One low ridge along each wing.
  const roof=(u0,u1,v0,v1)=>m.gable('roofCream',[c(u0,v0),c(u1,v0),c(u1,v1),c(u0,v1)],h-.02,.95);
  roof(-.4,75.4,19.2,30.9);roof(64,101.9,53.4,65);
  m.gable('roofCream',[c(75.4,28),c(75.4,56),c(63.3,56),c(63.3,28)],h,.95);
  m.gable('roofCream',[c(35.7,-.3),c(35.7,20),c(29.1,20),c(29.1,-.3)],h-.02,.55);
}

function towerFront(m,e,{y0,y1,floors,strips=4}){
  // Blue glass strips alternate with recessed, balustraded floors.
  const W=e.len,s=W*.082,b=(W-s*strips)/(strips-1),fh=(y1-y0)/floors;
  e.put('dark',W/2,(y0+y1)/2,W,y1-y0,.1,.04);
  for(let i=0;i<strips;i++){
    const t=s/2+i*(s+b),a0=e.at(t-s/2,1.15),a1=e.at(t,1.6),a2=e.at(t+s/2,1.15),H=y1-y0;
    for(const [q,r,k] of [[a0,a1,0],[a1,a2,1]])m.quad('blueGlass',[q.x,y0+BASE,q.z],[r.x,y0+BASE,r.z],[r.x,y1+BASE,r.z],[q.x,y1+BASE,q.z],[[k,0],[k+1,0],[k+1,H],[k,H]]);
    for(const o of [t-s/2,t+s/2])e.put('panel',o,(y0+y1)/2,.12,H,1.15,.6);
    for(let y=y0;y<y1;y+=1.5)e.put('steel',t,y,s*.96,.03,.05,1.42);
    if(i===strips-1)continue;
    const c=t+s/2+b/2;
    for(let fl=0;fl<floors;fl++){
      const y=y0+fl*fh;
      e.put('panel',c,y+.12,b,.26,1.15,.58);
      for(let k=0;k<4;k++)e.pane(c-b/2+b*(k+.5)/4,y+fh*.72,b/4*.95,fh*.44,.14,[.07,.20,.31]);
      e.put('panel',c,y+fh*.36,b*.99,fh*.20,.10,1.08);
      for(let k=0;k<3;k++)e.put('panel',c,y+fh*.50+k*.17,b*.99,.06,.10,1.08);
    }
  }
}
function buildTowers(m){
  const p=m.points,h=m.h,podium=19.5,crown=h-4;
  // Plan corners run clockwise from the north-west; 10–15 are the low curved front.
  const inner=[P(8.4,-43.9),P(8.1,-45.4),P(-20.6,-45.9)],shaft=[...p.slice(0,10),...inner,p[16],p[17]],low=[...p.slice(10,16),P(-20.5,-47),P(8.2,-47)];
  const west=[p[0],p[1],p[2],p[3],inner[2],p[16],p[17]],east=[...p.slice(4,10),inner[0],inner[1]],core=[P(10.5,-58.4),P(16.1,-55.4),p[7],p[8],P(14.4,-45.8),P(7.9,-48.8)];
  m.prism('panel',shaft,0,h,{top:'roofGrey'});
  const front=m.edge(inner[1],inner[2]),back=m.edge(p[3],p[4]);
  front.put('brown',front.len/2,podium+2.2,front.len,4.4,.6,-.25);for(let k=0;k<3;k++)for(let j=0;j<4;j++)front.pane(front.len*(.155+k*.295+(j-.5)*.055),podium+2.1,front.len*.052,3.7,.1,[.05,.18,.30]);
  towerFront(m,front,{y0:podium+4.4,y1:crown,floors:14});
  towerFront(m,back,{y0:podium+4.4,y1:crown,floors:14});
  for(const e of [front,back]){
    e.put('panel',e.len/2,h-1.9,e.len+.4,4,1.7,.75);
    for(const t of [.17,.5,.83])e.pane(e.len*t,h-1.0,2,1.25,1.58,[.03,.035,.04]);
  }
  m.sign3d('UNIVERSITY OF NAIROBI TOWERS',front,front.len/2,h-2.75,front.len*.92,1.25,1.64);
  // Slim side slabs: small square windows in regular columns.
  for(const slab of [west,east])for(const e of m.edges(slab)){
    const mid=e.at(e.len/2,.6);if(e.len<3.4||insideRing(mid,shaft))continue;
    const cols=e.len>12?3:e.len>5.5?2:1,floor=m.abuts(e)?podium+1.6:podium-14; // No windows into the podium.
    for(let j=0;j<cols;j++)for(let y=floor;y<h-4;y+=2.95){const t=cols===1?e.len/2:1.3+(e.len-2.6)*j/(cols-1);e.put('dark',t,y,1.05,1.15,.10,.02);e.pane(t,y,.88,.98,.05,[.06,.17,.27]);}
  }
  m.prism('panel',core,h-.2,h+3.8,{top:'roofGrey'});m.parapet(shaft,h,.9,.3,'panel');
  // Curved three-tier front with coping bands and an orange terrace.
  m.prism('panel',low,4.4,podium,{top:'terrace',bottom:'panel'});m.parapet(low,podium,.9,.35,'panel');
  for(let i=0;i<5;i++){
    const e=m.edge(low[i],low[i+1]);if(e.len<1)continue;
    // Coping bands turn nearly flush where Administration and Education stand close by.
    const cells=Math.ceil((e.len+.8)/.5),cw=(e.len+.8)/cells,tight=Array.from({length:cells},(_,k)=>m.clearance(e,-.4+cw*(k+.5))<1.5);
    for(let k=0;k<cells;k++)if(!tight[k]&&tight.slice(Math.max(0,k-5),k).some(Boolean)&&tight.slice(k+1,k+6).some(Boolean))tight[k]=true; // No short stubs.
    for(let k=0,k0=0;k<cells;k++){if(k+1<cells&&tight[k+1]===tight[k])continue;const w=(k+1-k0)*cw,t=-.4+(k0+k+1)*cw/2,near=tight[k];k0=k+1;
      const lo=near?Math.max(0,t-w/2):t-w/2,hi=near?Math.min(e.len,t+w/2):t+w/2;for(const y of [4.7,11.2,podium-.4])e.put('panel',(lo+hi)/2,y,hi-lo,.75,near?.3:1.1,near?-.09:.32);}
    const n=e.len>10?3:1;
    for(let j=0;j<n;j++)for(const y of [8.1,15.2]){const t=e.len*(j+.5)/n,w=Math.min(3,e.len/n*.55);e.put('brown',t,y,w,4.6,.08,.05);e.pane(t,y-1.35,w*.8,1.5,.12);}
    for(let t=.6;t<e.len;t+=3.4){const q=e.at(t,-.7);m.column('panel',q.x,q.z,0,4.4,.42);}
  }
  // Helipad: octagonal deck, brown soffit and blue mesh edge.
  const hx=-10.3,hz=-54.6,R=9.6,ring=r=>Array.from({length:8},(_,i)=>P(hx+Math.cos((i+.5)*Math.PI/4+.03)*r,hz+Math.sin((i+.5)*Math.PI/4+.03)*r));
  m.prism('panel',ring(4.2),h,h+2.6);m.prism('timber',ring(R),h+2.7,h+3.5,{top:'roofGrey',bottom:'timber'});
  const deck=ring(R),rail=ring(R+1.5);deck.forEach((a,i)=>{const j=(i+1)%8,b=deck[j],ra=rail[i],rb=rail[j];m.quad('steel',[a.x,h+3.5+BASE,a.z],[b.x,h+3.5+BASE,b.z],[rb.x,h+4.25+BASE,rb.z],[ra.x,h+4.25+BASE,ra.z],[[0,0],[1,0],[1,1],[0,1]]);
    const e=m.edge(ra,rb);e.put('blue',e.len/2,h+4.25,e.len,.14,.14,0);});
}
function insideRing(q,ring){let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.z>q.z)!==(b.z>q.z)&&q.x<(b.x-a.x)*(q.z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes;}

function buildPodium(m){
  podiumBlock(m);const h=m.h;m.prism('panel',m.points,0,h,{top:'roofGrey'});
  const all=m.edges();
  for(const [i,e] of all.entries()){
    if(m.abuts(e))continue; // The Towers rise straight from this side.
    const cap=m.reach(all,i,.1),band=m.reach(all,i,.15);if(e.len>.2)e.put('panel',cap.t,h+.45,cap.w,.9,.32,-.096);
    if(e.len<3)continue;const n=Math.max(1,Math.round(e.len/5.2)),fl=Math.max(2,Math.round(h/4));
    for(let f=0;f<fl;f++){
      const y=(h-1)*(f+.55)/fl;
      for(let j=0;j<n;j++){const t=e.len*(j+.5)/n,w=e.len/n*.52;e.put('brown',t,y,w,1.9,.08,.02);for(const s of [-.5,.5])e.pane(t+s*w/2,y,w/2*.9,1.65,.07);}
      e.put('panel',band.t,(h-1)*(f+1)/fl,band.w,.42,.5,.16);
    }
  }
}
function podiumBlock(m){
  // Taller east block, seen above Administration's roof from the Great Court.
  const ring=[P(23.6,-76.4),P(31.8,-72.3),P(29.2,-60.8),P(21.6,-61.8)],top=25,sign=m.sign;m.prism('panel',ring,m.h,top,{top:'roofGrey'});
  m.sign=ring.reduce((s,a,i)=>{const b=ring[(i+1)%4];return s+a.x*b.z-b.x*a.z;},0)>=0?1:-1;m.parapet(ring,top,.6,.3,'panel');
  for(const e of m.edges(ring)){e.put('brown',e.len*.3,top-3,1.9,1.9,.08,.02);e.pane(e.len*.3,top-3.2,1.5,1.3,.07);}m.sign=sign;
}
function buildLink(m){
  m.prism('inside',m.points,0,m.h,{top:'roofGrey'});
  for(const e of m.edges())if(e.len>1){ribbons(m,e,{y0:3.6,y1:m.h,floors:3,spandrel:.46,bay:1.2,key:'ribbed',depth:.45});e.put('white',e.len/2,m.h+.05,e.len+.6,.3,.9,.2);for(let t=.5;t<e.len;t+=4.4)e.put('pebble',t,1.75,.6,3.5,.6,.1);}
}
function buildStone(m){
  m.prism('rubble',m.points,0,m.h,{top:'roofGrey'});m.parapet(m.points,m.h,.5,.4,'rubble');
  const c=m.points.reduce((s,q)=>P(s.x+q.x/m.points.length,s.z+q.z/m.points.length),P(0,0));m.box('white',[c.x,m.h+1.2,c.z],[5.2,2.4,4],m.frame.angle);
}
function buildTaifa(m){
  const h=m.h;m.prism('render',m.points,0,h,{top:'roofBrown'});m.parapet(m.points,h,.65,.35,'white');
  for(const e of m.edges()){
    if(e.len<6)continue;const n=Math.round(e.len/3.6);
    e.put('white',e.len/2,3.7,e.len*.98,.24,.5,.18);
    for(let j=0;j<n;j++){const t=e.len*(j+.5)/n;e.pane(t,2.1,e.len/n*.68,2.2,.06);e.put('dark',t,h-1.6,e.len/n*.6,.55,.08,.03);}
    for(let j=0;j<=n;j++)e.put('render',Math.min(e.len-.2,Math.max(.2,e.len*j/n)),h/2,.36,h,.42,.12);
  }
}
function build844(m){
  const h=m.h;m.prism('concrete',m.points,0,h,{top:'roofGrey'});m.parapet(m.points,h,.7,.3,'concrete');
  for(const e of m.edges()){
    if(e.len<8)continue;const n=Math.round(e.len/3.9);
    for(let f=0;f<3;f++)for(let j=0;j<n;j++){const y=(h-1)*(f+.62)/3,t=2+(e.len-4)*(j+.5)/n,w=(e.len-4)/n;for(let k=-1;k<=1;k++)e.pane(t+k*w*.3,y,w*.27,1.25,.04);e.put('timber',t,y-.95,w*.92,.4,.12,.05);}
    for(let j=0;j<=n;j++)e.put('concrete',2+(e.len-4)*j/n,h/2,.42,h,.45,.12);
  }
  // Rounded corner drums on the main front.
  for(const i of [0,1])m.column('concrete',m.points[i].x*.985+m.frame.world((m.frame.u0+m.frame.u1)/2,(m.frame.v0+m.frame.v1)/2).x*.015,m.points[i].z+(i?-1:1),0,h+.6,2.1);
}

const builders={towers:buildTowers,admin:buildAdmin,gandhi:buildGandhi,education:buildEducation,library:buildLibrary,taifa:buildTaifa,podium:buildPodium,link:buildLink,stone:buildStone,eight44:build844,
  mechanical:buildMechanical,american:buildAmerican,civil:buildCivil,faculty:buildFaculty,labs:buildLabs,police:buildPolice,redshed:shed('roofRed'),blueshed:shed('roofBlueStrong'),greyshed:shed('roofGrey')};
export function addArchitecture(parent,points,{id,model:type=id,height,neighbours=[]},surfaces){
  const build=builders[type];if(!build)return null;
  const model=new Model(points,height,surfaces,1000+Object.keys(builders).indexOf(type)*37,neighbours);build(model);
  const group=model.finish(id);parent.add(group);return group;
}
/** Walls, gates and hedges that have no mapped building outline. */
export function addFrontages(parent,ways,surfaces){
  const model=new Model([{x:0,z:0},{x:1,z:0},{x:1,z:1}],3,surfaces,9001);buildFrontages(model,ways);
  const group=model.finish('frontages');group.traverse(n=>{delete n.userData.id;});parent.add(group);return group;
}
