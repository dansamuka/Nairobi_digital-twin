// Harry Thuku Road precinct and car-park surroundings: engineering buildings,
// Central Police Station, walls, gates and hedges. Features follow photographs
// listed in docs/UON_ARCHITECTURE.md; dimensions are read by proportion.
const P=(x,z)=>({x,z}),BASE=.20;
const BLOCK='900 {}px "Arial Narrow", Impact, Arial, sans-serif';

/** Local frame on a facade line: u runs left to right as seen from outside, d goes into the plan. */
function frame(left,right,inside){
  const U=Math.hypot(right.x-left.x,right.z-left.z),ux=(right.x-left.x)/U,uz=(right.z-left.z)/U;
  let nx=-uz,nz=ux;if((inside.x-left.x)*nx+(inside.z-left.z)*nz<0){nx=-nx;nz=-nz;}
  return {U,ux,uz,nx,nz,q:(u,d=0)=>P(left.x+ux*u+nx*d,left.z+uz*u+nz*d)};
}
/** Facade edge whose t runs left to right and whose offset points outwards. */
function face(m,a,b,centre){
  const e=m.edge(a,b),mid=e.at(e.len/2);
  if((mid.x-centre.x)*e.nx+(mid.z-centre.z)*e.nz>=0)return e;
  const s=m.sign;m.sign=-s;const f=m.edge(a,b);m.sign=s;return f;
}
function volume(m,f,u0,u1,d0,d1,y0,y1,key,opts){
  const ring=[f.q(u0,d0),f.q(u1,d0),f.q(u1,d1),f.q(u0,d1)],c=f.q((u0+u1)/2,(d0+d1)/2);
  m.prism(key,ring,y0,y1,opts);
  return {ring,c,front:face(m,ring[0],ring[1],c),right:face(m,ring[1],ring[2],c),back:face(m,ring[2],ring[3],c),left:face(m,ring[3],ring[0],c),
    get all(){return [this.front,this.right,this.back,this.left];}};
}
const parapet=(m,ring,y,h,t,key)=>m.parapet(ring,y,h,t,key);
/** Regular windows: n across, one row per sill height. */
function windows(e,{from=.6,to=e.len-.6,n,rows,w=1.1,h=1.3,frame='white',o=.05}){
  for(const y of rows)for(let j=0;j<n;j++){const t=from+(to-from)*(j+.5)/n;if(frame)e.put(frame,t,y,w+.18,h+.18,.12,.02);e.pane(t,y,w,h,o+.03);e.put('mullion',t,y,.05,h,.1,o+.06);}
}
function strips(e,{y0,y1,floors,bays,spandrel=.46,column=.3,panel='white',accent=()=>null,columnKey='concrete'}){
  const fh=(y1-y0)/floors,w=e.len/bays;
  for(let f=0;f<floors;f++){
    const y=y0+f*fh;
    for(let j=0;j<bays;j++){
      const key=accent(j,f)||panel;e.put(key,w*(j+.5),y+fh*spandrel/2,w,fh*spandrel,.16,.02);
      for(let k=0;k<3;k++)for(const [c,g] of [[.30,.52],[.80,.36]])e.pane(w*(j+(k+.5)/3),y+fh*(spandrel+(1-spandrel)*c),w/3*.93,fh*(1-spandrel)*g,-.03);
      e.put('mullion',w*(j+.5),y+fh*(spandrel+(1-spandrel)*.59),w,.06,.12,.02);
    }
    e.put('concrete',e.len/2,y+.06,e.len,.14,.34,.08);
  }
  for(let j=0;j<=bays;j++)e.put(columnKey,Math.min(e.len-column/2,Math.max(column/2,w*j)),(y0+y1)/2,column,y1-y0,.42,.10);
}

export function buildMechanical(m){
  const p=m.points,h=m.h,f=frame(p[0],p[10],p[2]),D=Math.hypot(p[1].x-p[0].x,p[1].z-p[0].z),low=6.4,slab=D-15.2;
  // Low hall towards the road: windowless bays between pale fins, rust-stained roof.
  const hall=volume(m,f,0,f.U,0,slab+.2,0,low,'brickGrey',{top:'roofRust'});
  for(const e of [hall.front,hall.left,hall.right]){
    e.put('blueTrim',e.len/2,low-.10,e.len+.5,.16,.5,.18);e.put('concrete',e.len/2,low-.62,e.len+.4,.86,.42,.14);
    const n=Math.round(e.len/1.75);for(let j=0;j<=n;j++)e.put('white',Math.min(e.len-.1,Math.max(.1,e.len*j/n)),(low-1)/2,.20,low-1,.42,.14);
  }
  const door=f.U*.36;for(const s of [-3.1,3.1])hall.front.put('blueTrim',door+s,(low-1)/2,.42,low-1,.6,.22);
  hall.front.put('dark',door,1.35,5.7,2.7,.2,.12);for(let k=0;k<5;k++)hall.front.pane(door-2.3+k*1.15,4.45,1.02,1.5,.22);
  hall.front.put('concrete',door,3.0,7.4,.26,2.7,1.3);hall.front.put('white',door,2.84,7.2,.06,2.6,1.28);
  // Five-storey slab: concrete bands and closely spaced fins in front of the windows.
  const L=46.9,s=volume(m,f,0,L-6.2,slab,D,0,h,'concrete',{top:'roofBlue'}),floors=5,fh=(h-.9)/floors;
  for(const e of [s.front,s.back]){
    for(let k=0;k<floors;k++){
      const y=k*fh;e.put('concreteDark',e.len/2,y+.42,e.len,.95,.30,.06);
      const n=Math.round(e.len/1.28),w=e.len/n;
      for(let j=0;j<n;j++)e.pane(w*(j+.5),y+.9+(fh-.95)/2,w*.96,fh-1.05,-.02);
      for(let j=0;j<=n;j++)e.put('white',w*j,y+.9+(fh-.95)/2,.17,fh-.92,.46,.16);
    }
    for(const t of [.02,.37,.72,.985])e.put('blueTrim',e.len*t,h/2,.16,h,.36,.12);e.put('concreteDark',e.len/2,h-.35,e.len+.3,.75,.55,.12);
  }
  s.left.put('brickGrey',s.left.len/2,h/2,s.left.len,h,.12,.04);parapet(m,s.ring,h,.35,.3,'concreteDark');
  // Brick stair tower at the eastern end, a little taller than the slab.
  const t=volume(m,f,L-6.2,L,slab-.6,D+.3,0,h+1.5,'brickGrey',{top:'concreteDark'});for(let k=1;k<floors;k++)for(const e of [t.right,t.back])e.pane(e.len*.5,k*fh+1.7,.8,1.5,.02);
  for(const [u0,u1,dd,hh,top] of [[7.5,15,4.6,2.6,'roofGrey'],[29,38,5,1.9,'roofBlue']])volume(m,f,u0,u1,slab+5,slab+5+dd,h-.1,h+hh,'white',{top});
}

export function buildAmerican(m){
  const p=m.points,h=m.h,f=frame(p[0],p[1],p[4]),c=f.q(f.U/2,7);
  m.prism('inside',p,0,h-.1,{top:'roofTan'});
  const front=face(m,p[0],p[1],c),bays=13;
  strips(front,{y0:.1,y1:h-1.15,floors:4,bays,accent:j=>j===4||j===10?'brownRed':null});
  m.edges().forEach((e,i)=>{if(i===0||e.len<2)return;strips(e,{y0:.1,y1:h-1.15,floors:4,bays:Math.max(1,Math.round(e.len/3.9))});});
  // Deep blue band below the flat roof on every side.
  for(const e of m.edges())if(e.len>.5){e.put('blueTrim',e.len/2,h-.62,e.len+.3,1.02,.34,.12);e.put('concrete',e.len/2,h+.08,e.len+.5,.38,.62,.10);}
  const w=front.len/bays;front.put('dark',w*4.5,1.35,w*.9,2.6,.2,.12);front.put('white',w*4.5,2.95,w*1.5,.24,2.6,1.3);front.put('blueTrim',w*4.5,2.95,w*1.5,.26,.08,2.62);
  for(const s of [-1,1])front.put('white',w*4.5+s*w*.62,1.4,.22,2.8,.22,2.35);
  m.sign3d('AMERICAN WING',front,w*4.5,3.42,3.6,.42,.32,'#1d3f78');
  for(const [u0,u1] of [[7,13.2],[33.5,39.5]]){
    const b=volume(m,f,u0,u1,3.4,8.2,h,h+2.7,'white',{top:'roofTan'});for(const e of b.all)for(const t of [.18,e.len-.18])e.put('blueTrim',t,h+1.35,.34,2.7,.08,.03);
    b.front.put('dark',1.9,h+1.05,.95,2.05,.08,.04);b.front.pane(4.1,h+1.6,1.1,.9,.06);
  }
  const tank=f.q(17,5);m.column('dark',tank.x,tank.z,h,h+1.7,.9);
  const dish=f.q(27.5,4.2);m.column('steel',dish.x,dish.z,h,h+1.5,.1);m.dish?.(dish.x,h+2.1,dish.z,1.55);
}

export function buildCivil(m){
  const p=m.points,h=m.h,f=frame(p[1],p[2],p[0]),D=Math.hypot(p[0].x-p[1].x,p[0].z-p[1].z),U=f.U,a=U*.40,b=U*.735,back=D*.62,rise=1.75,b1=2.95,b2=6.35;
  const q=(u,d)=>f.q(u,d),bands=(e,t0=0,t1=e.len)=>{for(const y of [b1,b2])e.put('blueTrim',(t0+t1)/2,y,t1-t0+.5,.26,.72,.24);};
  // Left wing: almost blank white wall divided by full-height fins.
  const L=volume(m,f,0,a,0,D,0,h,'white',{top:'white'}),R=volume(m,f,b,U,0,D,0,h,'white',{top:'white'}),K=volume(m,f,a,b,back,D,0,h,'white',{top:'white'});
  for(let j=0;j<=5;j++)L.front.put('white',Math.min(a-.12,.12+j*a/5),h/2,.22,h,.62,.26);
  for(const [t,y,w,hh] of [[1.5,4.6,1.5,1.5],[4.5,4.6,1.5,1.5],[2.5,1.4,1.4,1.1],[.5,1.4,1.4,1.1],[4.5,1.4,1.4,1.1]]){L.front.put('white',a*t/5,y,w+.2,hh+.2,.14,.02);L.front.pane(a*t/5,y,w,hh,.08);L.front.put('mullion',a*t/5,y,.06,hh,.1,.12);}
  bands(L.front);
  // Right wing: three narrow windows on each of three floors.
  for(let j=0;j<=3;j++)R.front.put('white',Math.min(U-b-.1,.1+j*(U-b)/3),h/2,.2,h,.5,.2);
  windows(R.front,{from:.1,to:U-b-.1,n:3,rows:[1.55,4.65,8.35],w:.95,h:1.65});bands(R.front);
  for(const [v,front] of [[L.left,0],[R.right,0],[L.back,1],[R.back,1],[K.back,1]]){const n=Math.max(2,Math.round(v.len/3.2));windows(v,{n,rows:[1.6,4.7,8.35],w:1.5,h:1.45});if(!front)bands(v);}
  // Blue pediments with dark raking lines, and low cream-green roofs behind them.
  for(const [v,u0,u1] of [[L,0,a],[R,b,U]]){
    const w=u1-u0,over=.55;m.gable('roofCream',[q(u0-over,-over),q(u1+over,-over),q(u1+over,D+.4),q(u0-over,D+.4)],h+.02,rise);
    v.front.plate('blueTrim',[[-over,h-.35],[w+over,h-.35],[w+over,h+.12],[w/2,h+rise+.12],[-over,h+.12]],.42,.62);
    for(let k=1;k<=3;k++){const y=.12-k*.26,x=.9+k*.35;for(const s of [0,1]){const A=[s?w-x:x,h+y+(x+over)/(w/2+over)*rise],B=[w/2,h+y+rise];v.front.plate('dark',[A,B,[B[0],B[1]-.09],[A[0],A[1]-.09]],.62,.66);}}
  }
  m.gable('roofCream',[q(a,back-.4),q(a,D+.4),q(b,D+.4),q(b,back-.4)],h+.02,rise*.75);
  // Centre: open galleries with patterned blue railings behind two tall columns.
  const C=face(m,q(a,2.6),q(b,2.6),q((a+b)/2,D)),W=b-a;
  C.put('inside',W/2,h*.42,W,h*.84,.2,-1.9);
  for(const y of [3.05,6.45]){C.put('white',W/2,y,W,.62,2.7,.0);C.put('white',W/2,y-.1,W,.9,.18,1.36);
    C.put('blueTrim',W/2,y+1.35,W,.10,.12,1.38);C.put('blueTrim',W/2,y+.52,W,.08,.10,1.38);
    const n=12,w=W/n;for(let j=0;j<=n;j++)C.put('blueTrim',Math.min(W-.05,Math.max(.05,w*j)),y+.93,.07,.86,.08,1.38);
    for(let j=0;j<n;j++)for(const s of [1,-1])C.plate('blueTrim',[[w*j+.05,y+.93-s*.38],[w*j+.11,y+.93-s*.38],[w*(j+1)-.05,y+.93+s*.38],[w*(j+1)-.11,y+.93+s*.38]],1.36,1.40);
    for(let k=0;k<5;k++)C.pane(W*(k+.5)/5,y+1.75,W/5*.9,1.7,-1.75);
  }
  C.put('tan',W/2,2.55,W,.72,.24,1.5);C.put('blueTrim',W*.60,2.62,2.6,.24,.05,1.64);
  for(const t of [W*.17,W*.83])C.put('tan',t,(h-.9)/2,.42,h-.9,.42,1.95);
  // Pierced block screens either side of the entrance.
  for(const [t0,t1] of [[.4,W*.33],[W*.62,W-.4]]){C.put('white',(t0+t1)/2,1.05,t1-t0,2.1,.2,1.3);const n=Math.round((t1-t0)/.40);for(let r=0;r<5;r++)for(let j=0;j<n;j++)C.put('dark',t0+(t1-t0)*(j+.5)/n,.32+r*.38,.21,.21,.04,1.41);}
  // Hanging-curve canopy: a central peak between two sags.
  const curve=x=>h-.62+6.9*(Math.abs(x)-.55)**2-1,steps=36,pts=[];for(let i=0;i<=steps;i++){const x=-1+2*i/steps;pts.push([W/2+x*(W/2+.35),curve(x)]);}
  C.plate('white',[...pts,...pts.map(([t,y])=>[t,y-.30]).reverse()],-2.2,2.2);C.plate('tan',[...pts.map(([t,y])=>[t,y+.06]),...pts.map(([t,y])=>[t,y-.42]).reverse()],2.2,2.42);
  // Disc-shaped water tank on a stem above the inner court.
  const w=q(a+W*.56,back-3.2);m.column('concrete',w.x,w.z,0,h+3.0,.72);m.column('white',w.x,w.z,h+3,h+4.7,2.75);m.column('white',w.x,w.z,h+4.7,h+6.5,.82);
}

export function buildFaculty(m){
  const p=m.points,h=m.h,f=frame(p[0],p[1],p[2]),D=Math.hypot(p[2].x-p[1].x,p[2].z-p[1].z);
  const v=volume(m,f,0,f.U,0,D,0,h,'white');
  // Workshops and laboratories: a long brown ridge roof over high window bands.
  // The west end stands against the laboratories, so its roof stops at the wall.
  const w0=m.abuts(v.left)?0:-.7;m.gable('roofDark',[f.q(w0,-.8),f.q(w0,D+.8),f.q(f.U+.7,D+.8),f.q(f.U+.7,-.8)],h,3.1);
  for(const e of [v.front,v.back]){
    const n=Math.round(e.len/4.6),w=e.len/n;
    for(let j=0;j<n;j++){for(let k=0;k<3;k++){e.pane(w*(j+.14+(k+.5)*.24),h-1.55,w*.22,1.7,.05);e.pane(w*(j+.14+(k+.5)*.24),2.0,w*.22,1.5,.05);}e.put('concrete',w*(j+.5),h-2.5,w*.8,.12,.3,.1);}
    for(let j=0;j<=n;j++)e.put('concrete',Math.min(e.len-.2,Math.max(.2,w*j)),h/2,.36,h,.4,.14);e.put('brickGrey',e.len/2,.4,e.len+.05,.8,.16,.04);
  }
  for(const e of [v.left,v.right]){if(m.abuts(e))continue;e.put('blueTrim',e.len/2,2.1,4.2,4.2,.12,.03);for(let k=1;k<5;k++)e.put('dark',e.len/2-2.1+k*.84,2.1,.04,4.2,.05,.08);}
}
export function buildLabs(m){
  const h=m.h;m.prism('white',m.points,0,h,{top:'roofGrey'});
  if(m.points.length===4){const p=m.points,flip=Math.hypot(p[1].x-p[0].x,p[1].z-p[0].z)>Math.hypot(p[2].x-p[1].x,p[2].z-p[1].z);m.gable('roofCream',flip?[p[0],p[3],p[2],p[1]]:[p[1],p[0],p[3],p[2]].reverse(),h,1.1);}
  const all=m.edges();for(const [i,e] of all.entries())if(e.len>2&&!m.abuts(e)){const eave=m.reach(all,i,.2);e.put('blueTrim',eave.t,h-.18,eave.w,.3,.5,.16);e.put('brickGrey',e.len/2,.35,e.len+.05,.7,.16,.04);windows(e,{n:Math.max(1,Math.round(e.len/3.1)),rows:h>5?[1.7,h-1.7]:[h*.52],w:1.7,h:1.25});}
}
export function shed(roof,doorKey='blueTrim'){return m=>{
  const p=m.points,h=m.h;m.prism('white',p,0,h);if(p.length===4){const flip=Math.hypot(p[1].x-p[0].x,p[1].z-p[0].z)>Math.hypot(p[2].x-p[1].x,p[2].z-p[1].z);m.gable(roof,flip?[p[0],p[3],p[2],p[1]]:[p[1],p[0],p[3],p[2]].reverse(),h,1.25);}
  else m.prism(roof,p,h,h+.18);
  const list=m.edges().filter(e=>e.len>2&&!m.abuts(e)).sort((a,b)=>a.len-b.len);
  list.forEach((e,i)=>{e.put(doorKey,e.len/2,h-.1,e.len+.5,.2,.5,.14);if(i===0)e.put(doorKey,e.len/2,1.25,Math.min(2.6,e.len*.5),2.5,.1,.04);else windows(e,{n:Math.max(1,Math.round(e.len/3.4)),rows:[1.75],w:1.3,h:1.0});});
};}

export function buildPolice(m){
  const p=m.points,h=m.h,f=frame(p[0],p[3],p[1]),U=f.U,D=Math.hypot(p[1].x-p[0].x,p[1].z-p[0].z),a=U-13,two=7.1,fh=h/3;
  // Three-storey front block beside the gate.
  const A=volume(m,f,a,U,0,12.5,0,h,'cream',{top:'roofGrey'});
  for(const e of A.all){e.put('maroon',e.len/2,h+.06,e.len+1.0,.22,1.0,.22);e.put('cream',e.len/2,h-.12,e.len+.8,.16,.8,.2);e.put('navy',e.len/2,.4,e.len+.04,.8,.1,.03);}
  // Road face: pierced block screens either side of a recessed stair balcony.
  const S=A.front;
  for(const [t0,t1] of [[.5,2.7],[7.1,9.2]]){S.put('screen',(t0+t1)/2,h/2+.6,t1-t0,h-1.8,.18,.03);for(let y=1.5;y<h-.7;y+=.34)for(let t=t0+.2;t<t1-.1;t+=.34)S.put('dark',t,y,.17,.17,.05,.12);}
  S.put('inside',4.9,h/2,4.1,h-.6,.1,.03);for(let k=0;k<3;k++){const y=k*fh;S.put('cream',4.9,y+.62,4.1,1.15,.5,.32);S.put('screen',4.9,y+.66,3.5,.8,.06,.59);S.put('cream',4.9,y+fh-.12,4.1,.24,1.0,.3);}
  for(const t of [2.85,6.95])S.put('cream',t,h/2,.32,h,.9,.36);windows(S,{from:9.8,to:12.6,n:1,rows:[1.8,1.8+fh,1.8+2*fh],w:1.7,h:1.3});
  // Gate side: plain wall with the service name, then paired windows.
  const G=A.right;m.sign3d('KENYA',G,3.3,h-1.5,3.0,.85,.09,'#1d262d',BLOCK);m.sign3d('POLICE',G,3.3,h-2.45,3.3,.85,.09,'#1d262d',BLOCK);G.put('skyPanel',3.3,h-4.3,1.7,2.3,.06,.05);
  windows(G,{from:6.6,to:11.6,n:2,rows:[1.8,1.8+fh,1.8+2*fh],w:1.9,h:1.35});
  G.put('maroon',8.9,2.95,5.2,.2,2.6,1.3);G.put('cream',8.9,2.7,5,.28,2.4,1.2);for(const t of [6.6,11.2])G.put('cream',t,1.3,.26,2.6,.26,2.3);
  for(const t of [5.4,11.9]){const q=G.at(t,1.4);m.column('steel',q.x,q.z,0,h-1.2,.05);}
  // Long two-storey range along the drive, and lower ranges round the yard.
  const B=volume(m,f,U-9.6,U,12.5,D,0,two,'cream');m.gable('maroonRoof',[f.q(U-10.2,12.4),f.q(U+.6,12.4),f.q(U+.6,D+.5),f.q(U-10.2,D+.5)],two,1.5);
  for(const e of [B.right,B.left]){windows(e,{n:Math.round(e.len/2.3),rows:[1.75,1.75+two/2],w:1.55,h:1.3});e.put('cream',e.len/2,two/2,e.len+.05,.18,.3,.1);}windows(B.back,{n:3,rows:[1.75,1.75+two/2],w:1.5,h:1.3});
  const C=volume(m,f,0,a,0,8.6,0,two,'cream');m.gable('maroonRoof',[f.q(-.5,-.6),f.q(-.5,9.2),f.q(a,9.2),f.q(a,-.6)],two,1.6);for(const e of [C.front,C.back])windows(e,{n:7,rows:[1.75,1.75+two/2],w:1.45,h:1.3});windows(C.left,{n:2,rows:[1.75,1.75+two/2]});
  const E=volume(m,f,0,U-9.6,D-8.4,D,0,3.6,'cream');m.gable('maroonRoof',[f.q(-.5,D-9),f.q(-.5,D+.5),f.q(U-9.6,D+.5),f.q(U-9.6,D-9)],3.6,1.5);for(const e of [E.front,E.back])windows(e,{n:7,rows:[1.8],w:1.4,h:1.2});
  const F=volume(m,f,0,7.4,8.6,D-8.4,0,3.6,'cream');m.gable('maroonRoof',[f.q(-.5,8.6),f.q(7.9,8.6),f.q(7.9,D-8.4),f.q(-.5,D-8.4)],3.6,1.3);for(const e of [F.left,F.right])windows(e,{n:5,rows:[1.8],w:1.4,h:1.2});
}

/** Point and heading at a distance along a route, moved sideways by offset. */
function along(route,s,offset=0){
  for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(s<=l||i===route.length-1){const ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;return {x:a.x+ux*s-uz*offset,z:a.z+uz*s+ux*offset,ux,uz};}s-=l;}
}
const length=r=>r.slice(1).reduce((n,b,i)=>n+Math.hypot(b.x-r[i].x,b.z-r[i].z),0);
// Walls and hedges as polylines in campus metres (x east, z south).
export const policeWall=[P(177.4,.6),P(181.9,10.4),P(187.6,22.6),P(196.5,25.4),P(206,21.4),P(214,17.8),P(233,10.2),P(262,10.8),P(290,16.6)];
export const policeWallNorth=[P(167.9,-20.5),P(163.4,-28.6),P(162.2,-32),P(166.2,-42.5),P(170.6,-52.6),P(181.8,-76.5),P(191.6,-96.5)];
export function buildFrontages(m,ways){
  const face2=(a,b)=>{const s=m.sign;m.sign=1;const e=m.edge(a,b);m.sign=s;return e;};
  // ---- Central Police Station wall, lettering and covered gate
  function policeRun(points,signs){
    points.slice(1).forEach((b,i)=>{
      const e=face2(points[i],b),n=Math.max(1,Math.round(e.len/5.5));
      e.put('cream',e.len/2,1.3,e.len,2.6,.2);
      for(let y=.75;y<2.5;y+=.42)e.put('creamLine',e.len/2,y,e.len,.02,.215);
      for(const [k,y,hh] of [['navy',.35,.7],['policeYellow',.81,.22],['policeRed',1.03,.22]])e.put(k,e.len/2,y,e.len+.01,hh,.225);
      for(let j=0;j<=n;j++){e.put('cream',e.len*j/n,1.42,.36,2.84,.36);e.put('white',e.len*j/n,2.9,.46,.12,.46);}
      if(signs.includes(i))for(const side of [1,-1]){m.sign=side;const g=m.edge(points[i],b);m.sign3d('CENTRAL POLICE STATION',g,e.len/2,1.78,Math.min(8.6,e.len*.8),.86,.2,'#17191c',BLOCK);}m.sign=1;
    });
  }
  policeRun(policeWall,[0,3,5,6]);policeRun(policeWallNorth.slice(0,3),[0]);
  policeWallNorth.slice(3).forEach((b,i)=>{const a=policeWallNorth[i+2],e=face2(a,b),n=Math.round(e.len/3);e.put('concrete',e.len/2,1.15,e.len,2.3,.12);for(let j=0;j<=n;j++)e.put('concreteDark',e.len*j/n,1.25,.22,2.5,.24);});
  {const e=face2(policeWallNorth.at(-2),policeWallNorth.at(-1)),n=Math.round(e.len/3);e.put('concrete',e.len/2,1.15,e.len,2.3,.12);for(let j=0;j<=n;j++)e.put('concreteDark',e.len*j/n,1.25,.22,2.5,.24);}
  const drive=ways.police;
  if(drive){
    const g=along(drive,7.4),W=3.9,A=P(g.x+g.uz*W,g.z-g.ux*W),B=P(g.x-g.uz*W,g.z+g.ux*W),e=face2(A,B),L=e.len;
    // Open leaves in red, yellow and black bars.
    for(const s of [0,1])for(let i=0;i<9;i++){const q=e.at(s?L:0,.35+i*.36);m.box(['policeRed','policeYellow','dark'][i%3],[q.x,1.15,q.z],[.07,2.1,.07],e.angle);}
    for(const s of [0,1])for(const y of [.25,2.15]){const q=e.at(s?L:0,1.8);m.box('dark',[q.x,y,q.z],[.06,.07,3.3],e.angle);}
    // Large ridged canopy over the drive on dark posts.
    const over=1.2,d0=-1.5,d1=7.6,c=(t,o)=>e.at(t,o);m.gable('maroonRoof',[c(-over,d0),c(L+over,d0),c(L+over,d1),c(-over,d1)],3.7,2.1,'inside');
    for(const t of [-.25,L+.25])for(const o of [.2,6.3]){e.put('cream',t,1.85,.32,3.7,.32,o);}for(const o of [-1.4,7.5])e.put('dark',L/2,3.66,L+2*over,.14,.12,o);
  }
  // ---- Engineering gate at the mapped lane off Harry Thuku Road (position inferred)
  function plainGate(route,at,half,label){
    const g=along(route,at),e=face2(P(g.x+g.uz*half,g.z-g.ux*half),P(g.x-g.uz*half,g.z+g.ux*half));
    for(const s of [0,1]){const t=s?e.len+.45:-.45;e.put('rubble',t,1.3,.9,2.6,.9);e.put('white',t,2.68,1.1,.16,1.1);
      for(let i=0;i<=14;i++){const q=e.at(s?e.len-.05:.05,.15+i*.21);m.box('blueTrim',[q.x,1.15,q.z],[.045,2.0,.045],e.angle);}
      for(const y of [.2,1.15,2.15]){const q=e.at(s?e.len-.05:.05,1.65);m.box('blueTrim',[q.x,y,q.z],[.06,.08,3.1],e.angle);}}
    if(label)for(const side of [1,-1]){m.sign=side;m.sign3d(label,m.edge(e.a,e.b),side>0?-.45:-.45,1.75,.8,.18,.47,'#1d3f78');}m.sign=1;return e;
  }
  if(ways.engineering)plainGate(ways.engineering,10.5,2.7);
  if(ways.exit)plainGate(ways.exit,length(ways.exit)*.62,2.6);
  // ---- Kerbside: painted bollards, clipped hedges and the car-park boundary
  const hedge=(a,b,w=1,h=.95)=>{const e=face2(a,b);e.put('hedge',e.len/2,h/2,e.len,h,w);};
  if(ways.road){
    const r=ways.road;
    for(let s=52;s<150;s+=3){const q=along(r,s,4.6);if(Math.hypot(q.x-151,q.z+38)<8)continue;m.box('white',[q.x,.62,q.z],[.16,.36,.16]);m.box('dark',[q.x,.22,q.z],[.16,.44,.16]);}
    for(let s=2;s<46;s+=2.6){const q=along(r,s,-4.7);if(Math.hypot(q.x-174,q.z+2)<6)continue;m.box('policeYellow',[q.x,.62,q.z],[.16,.36,.16]);m.box('dark',[q.x,.22,q.z],[.16,.44,.16]);}
  }
  const front=frame(P(129,-69.6),P(157.8,-55.3),P(142,-95.4));
  for(const [u0,u1,d] of [[1,12,-3.4],[20,31,-3.4],[1,12,-7.2],[20,31,-7.2]]){hedge(front.q(u0,d),front.q(u1,d));}
  const park=[P(-51,147.2),P(41,103.4)],e=face2(...park);
  for(const [t0,t1] of [[2,e.len*.36],[e.len*.60,e.len-2]]){e.put('hedge',(t0+t1)/2,.62,t1-t0,1.24,1.1,.4);e.put('concrete',(t0+t1)/2,.42,t1-t0,.84,.16,-.5);
    const n=Math.round((t1-t0)/2.6);for(let j=0;j<=n;j++)e.put('blueTrim',t0+(t1-t0)*j/n,1.2,.07,1.6,.07,-.5);for(const y of [1.05,1.9])e.put('blueTrim',(t0+t1)/2,y,t1-t0,.06,.06,-.5);}
}
/** Palms, not street trees, stand in front of the Civil Block in photographs. */
export function civilForecourt(p){const f=frame(P(129,-69.6),P(157.8,-55.3),P(142,-95.4)),x=p.x-129,z=p.z+69.6,u=x*f.ux+z*f.uz,d=x*f.nx+z*f.nz;return u>-3&&u<f.U+1&&d>-24&&d<0;}
/** Angled cars parked beside the engineering lane, as in the campus aerial. */
export function lanesideParking(route,random){
  const out=[];for(let s=20;s<Math.min(80,length(route));s+=2.9){if(random()<.12)continue;const q=along(route,s,5.3);out.push({x:q.x,z:q.z,angle:Math.atan2(q.ux,q.uz)+1.15});}return out;
}
