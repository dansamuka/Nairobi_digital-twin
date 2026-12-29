// Named buildings of Upper Hill, Westlands and Parklands. Each stands on its mapped outline
// or building parts. Heights come from the map or a published list; storey rhythm, colours
// and crowns are read from the photographs named here, or assumed where none is named.
import {CityModel,kit} from './cbd-landmarks.js';
import {addTurbine} from './district-turbine.js';
import {twoRivers,riversHotel,mallSolids} from './two-rivers.js';
import {villageMarket,marketWays,courts} from './village-market.js';
const {mix,far,sides,middle,shrink,strip,v3,frustum,lid,hip,grid,punched,railing,tight,circle}=kit;

/** One mapped volume as a gridded slab: wall panels, windows, fins and a parapet. */
function slab(m,v,{key='precast',spandrel=.36,bay=2.8,fin=null,finW=.3,finOut=.45,tint=[.05,.08,.1],out=.24,fh=3.4,solid=0,top='flat',lift=0,parapet=true,cornice=null}={}){
  const r=v.points,y0=v.base+lift,y1=v.height;m.prism(key,r,v.base,y1,{top});
  for(const e of sides(m,r)){
    if(e.len<1.4)continue;const shy=tight(m,e)?.12:1;
    if(e.len>=solid)grid(m,e,{y0,y1:y1-.6,floors:Math.max(1,Math.round((y1-.6-y0)/fh)),bay,key,spandrel,out:out*shy,fin,finW,finOut:finOut*shy,tint,end:Math.min(.5,e.len*.08)});
    else for(let y=y0+fh;y<y1-1;y+=fh)e.put(key,e.len/2,y,e.len,.12,.08*shy,.02);
    if(cornice)e.put(cornice,e.len/2,y1-.3,e.len+.3*shy,.7,.7*shy,.1);
  }
  if(parapet&&!tight(m,sides(m,r)[0]))m.prism(key,shrink(r,.05),y1,y1+.9,{top});
}
const stack=style=>(m,vols)=>{for(const v of vols)slab(m,v,typeof style==='function'?style(v):style);};
/** Flat roof with plant, tanks or a stair head. */
function plant(m,r,y,h=3.2,key='greyWall'){const q=shrink(r,Math.min(6,Math.sqrt(Math.abs(area(r)))*.24));if(area(q)>12)m.prism(key,q,y,y+h);}
const area=r=>Math.abs(r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a.x*b.z-b.x*a.z;},0))/2;
/** The four corners of the smallest rectangle around some points, in order. */
function corners(r){
  let best=null;for(let k=0;k<180;k++){const a=k*Math.PI/360,x=Math.cos(a),z=Math.sin(a);let u0=1e9,u1=-1e9,w0=1e9,w1=-1e9;for(const p of r){const u=p.x*x+p.z*z,w=p.z*x-p.x*z;u0=Math.min(u0,u);u1=Math.max(u1,u);w0=Math.min(w0,w);w1=Math.max(w1,w);}
    const size=(u1-u0)*(w1-w0);if(!best||size<best.size)best={size,x,z,box:[[u0,w0],[u1,w0],[u1,w1],[u0,w1]]};}
  return best.box.map(([u,w])=>({x:u*best.x-w*best.z,z:u*best.z+w*best.x}));
}

function britam(m,vols){
  // A square plan turns through 45 degrees on the way up, so its faces are eight tall triangles.
  const all=vols.filter(v=>v.base<1).flatMap(v=>v.points),base=corners(all),c=middle(base),H=133,N=33;
  const B=base,T=base.map((p,i)=>mix(mix(p,base[(i+1)%4],.5),c,.05)),slice=t=>B.flatMap((p,i)=>[mix(p,T[(i+3)%4],t),mix(p,T[i],t)]);
  m.prism('darkStone',shrink(slice(.0).filter((_,i)=>i%2===0),-.1),0,.5);
  for(let f=0;f<N;f++){const y0=.5+(H-.5)*f/N,y1=.5+(H-.5)*(f+1)/N,a=slice(f/N),b=slice((f+1)/N);
    frustum(m,'greenGlass',shrink(a,.7),y0,shrink(b,.7),y1);
    // Louvre bands wrap each storey; the inclined seams stay clear glass.
    a.forEach((p,i)=>{const q=a[(i+1)%8],p1=b[i],q1=b[(i+1)%8],l=far(p,q);if(l<2.6)return;const k=1.1/l,n=4;for(let j=0;j<n;j++){const s=(j+.12)/n,e=(j+.62)/n,A=mix(mix(p,q,k),mix(p1,q1,k),s),C=mix(mix(p,q,1-k),mix(p1,q1,1-k),s),D=mix(mix(p,q,1-k),mix(p1,q1,1-k),e),E=mix(mix(p,q,k),mix(p1,q1,k),e),h=y1-y0;m.quad('louvre',v3(A,y0+h*s),v3(C,y0+h*s),v3(D,y0+h*e),v3(E,y0+h*e),[[0,0],[l,0],[l,.6],[0,.6]]);}});}
  const top=slice(1).filter((_,i)=>i%2),in1=shrink(top,1);lid(m,'flat',in1,H-1.6);for(const e of sides(m,in1)){for(let j=0;j<=6;j++)e.put('steel',e.len*j/6,H+1.2,.16,5,.16,-.2);e.put('steel',e.len/2,H+3.6,e.len,.2,.2,-.2);}
  m.prism('greyWall',circle(c,4.6,4,Math.PI/4+Math.atan2(top[0].z-c.z,top[0].x-c.x)),H-1.6,H+3.4);
  m.column('steel',c.x,c.z,H+3,152,1.15);m.column('steel',c.x,c.z,152,178,.75);m.column('steel',c.x,c.z,178,196,.5);m.column('steel',c.x,c.z,196,200,.85);addTurbine(m,c,154,176,3.4);
}
function uap(m,vols){
  for(const v of vols){
    const low=v.height<=50,tall=v.height>150,H=tall?133:v.height,key=low?'maroon':'stoneFace',r=v.points;m.prism(key,r,v.base,H,{top:'flat'});if(v.height<21){for(const e of sides(m,r))if(e.len>3)grid(m,e,{y0:1,y1:H-1,floors:5,bay:3.2,key,spandrel:.5,out:.2,tint:[.04,.05,.06]});continue;}
    for(const e of sides(m,r)){if(e.len<2)continue;for(let y=v.base+4;y<H-3;y+=3.8){const n=Math.max(1,Math.floor(e.len/3));for(let j=0;j<n;j++){const t=e.len*(j+.5)/n;if(e.len>8&&Math.abs(t-e.len/2)<1.6)continue;e.pane(t,y,1,1.5,.06,[.05,.07,.09]);}}
      if(e.len>8)for(const s of [-.7,.7])e.pane(e.len/2+s,(v.base+H)/2,.55,H-v.base-5,.08,[.05,.08,.11]);if(e.len>14)e.pane(e.len/2,(v.base+H)/2,3,H-v.base-6,.05,[.07,.13,.17]);
      e.put(key,e.len/2,H-.4,e.len+.5,.9,.8,.15);e.put('green',e.len/2,H+.6,e.len,1,.06,-.2);}
    if(tall){const q=corners(r),c=middle(q);frustum(m,'greenRoof',shrink(q,.4),133,shrink(q,far(q[0],q[1])/2-1),152.5);m.prism('steel',circle(c,1.9,12),152,154.5);m.column('steel',c.x,c.z,154,163,.35);}
  }
}
function prism(m,[v]){
  // White slabs with green glazing below, a faceted hourglass of dark glass above.
  const q=corners(v.points),low=86,H=v.height;slab(m,{...v,points:q,height:low},{key:'pure',spandrel:.42,bay:3.1,fin:'pure',finW:.7,tint:[.05,.10,.09],parapet:false});
  for(const e of sides(m,q))for(const t of [.16,.84])e.put('pure',e.len*t,low/2,e.len*.16,low,.8,.2);
  const at=k=>shrink(q,k),levels=[[low,1.2],[low+15,4.6],[low+31,1.6],[H,3.4]];
  for(let i=1;i<levels.length;i++){const [y0,a]=levels[i-1],[y1,b]=levels[i],A=at(a),B=at(b);A.forEach((p,j)=>{const k=(j+1)%4,M=mix(A[j],A[k],.5),N=mix(B[j],B[k],.5),[P0,P1,Q0,Q1]=[A[j],A[k],B[j],B[k]];const W=y1-y0;
    if(i%2){m.tri('nightGlass',v3(P0,y0),v3(P1,y0),v3(N,y1),[[0,0],[9,0],[4,W]]);m.tri('blueGlass',v3(P0,y0),v3(N,y1),v3(Q0,y1),[[0,0],[4,W],[0,W]]);m.tri('blueGlass',v3(P1,y0),v3(Q1,y1),v3(N,y1),[[0,0],[4,W],[0,W]]);rib(m,P0,y0,N,y1);rib(m,P1,y0,N,y1);}
    else{m.tri('nightGlass',v3(Q0,y1),v3(Q1,y1),v3(M,y0),[[0,0],[9,0],[4,W]]);m.tri('blueGlass',v3(P0,y0),v3(M,y0),v3(Q0,y1),[[0,0],[4,W],[0,W]]);m.tri('blueGlass',v3(M,y0),v3(P1,y0),v3(Q1,y1),[[0,0],[4,W],[0,W]]);rib(m,Q0,y1,M,y0);rib(m,Q1,y1,M,y0);}
    rib(m,P0,y0,Q0,y1);rib(m,Q0,y1,Q1,y1);});}
  lid(m,'flat',at(3.4),H);plant(m,at(3.4),H,3);
}
/** A slim white edge between two points, built from short blocks. */
function rib(m,a,ya,b,yb,w=.42,key='whiteFrame'){const l=Math.hypot(far(a,b),yb-ya),n=Math.max(1,Math.ceil(l/1.4));for(let i=0;i<n;i++){const t=(i+.5)/n,p=mix(a,b,t);m.box(key,[p.x,ya+(yb-ya)*t,p.z],[w,Math.max(w,Math.abs(yb-ya)/n+.08),Math.max(w,far(a,b)/n+.08)],Math.atan2(b.x-a.x,b.z-a.z));}}
function gtcOffice(m,vols){
  for(const v of vols){const main=v.height>170;if(!main){slab(m,v,{key:'pure',solid:12,spandrel:.5,bay:3,parapet:false});continue;}
    m.prism('pure',v.points,v.base,v.height,{top:'flat'});for(const e of sides(m,v.points)){if(e.len<4)continue;if(e.len>14){const n=Math.round(e.len/2.1),a=e.len*.06;e.put('nightGlass',e.len/2,(v.height+12)/2,e.len-2*a,v.height-14,.16,.05);for(let j=0;j<=n;j++)e.put('whiteFrame',a+(e.len-2*a)*j/n,(v.height+10)/2,.42,v.height-16,.6,.2);e.put('deepBlue',e.len/2,v.height-14,e.len-2*a,15,.5,.4);}else for(let y=8;y<v.height;y+=4.3)e.put('greyWall',e.len/2,y,e.len,.14,.08,.02);}
    plant(m,v.points,v.height,3);}
}
function gtcHotel(m,vols){for(const v of vols)if(v.height>130){slab(m,v,{key:'greyWall',spandrel:.18,bay:2.2,fin:'ink',finW:.18,tint:[.03,.04,.05]});plant(m,v.points,v.height,3);}else slab(m,v,{key:'pure',spandrel:.4,bay:2.8,fin:'pure',finW:.5,tint:[.05,.07,.09]});}
function rahimtulla(m,vols){
  const v=vols.reduce((a,b)=>area(b.points)>area(a.points)?b:a),r=v.points,H=66;m.prism('stoneFace',r,0,H,{top:'flat'});
  for(const e of sides(m,r)){if(e.len<3){continue;}const n=Math.max(1,Math.floor(e.len/2.7));for(let y=5;y<H-3;y+=3.3)for(let j=0;j<n;j++){const t=e.len*(j+.5)/n;if(e.len>10&&Math.abs(t-e.len/2)<2)continue;e.pane(t,y,.95,1.7,.05,[.05,.07,.08]);e.put('greyWall',t,y+1.15,1.5,.1,.75,.35);}
    if(e.len>10){e.pane(e.len/2,H/2+2,3.1,H-8,.12,[.10,.24,.38]);for(let y=6;y<H-4;y+=3.3)e.put('steel',e.len/2,y,3.1,.12,.1,.16);}e.put('stoneFace',e.len/2,H-.5,e.len+1,1.2,1.2,.4);}
  const q=corners(r),c=middle(q);frustum(m,'greyRoof',shrink(q,1.6),H,shrink(q,far(q[1],q[2])/2-2.5),H+13);lid(m,'greyRoof',shrink(q,far(q[1],q[2])/2-2.5),H+13);m.column('steel',c.x,c.z,H+13,H+22,.22);
}
/** Mullions on a glazed wall, so that a curtain wall does not read as one sheet. */
const mullions=(e,v)=>{const n=Math.max(1,Math.round(e.len/1.7));for(let i=0;i<=n;i++)e.put('blueRib',e.len*i/n,(v.base+v.height)/2,.07,v.height-v.base,.09,.02);};
function mirage(m,vols){for(const v of vols){m.prism('deepBlue',v.points,v.base,v.height,{top:'flat'});for(const e of sides(m,v.points))if(e.len>1.4){mullions(e,v);for(let y=v.base+3.4;y<=v.height;y+=3.4)e.put('greyWall',e.len/2,y-.2,e.len,.35,.25,.05);}}}
function hospital(m,vols){for(const v of vols)slab(m,v,v.height>25?{key:'cream',spandrel:.46,bay:3.4,fin:'creamBand',finW:.4,out:.6,tint:[.05,.07,.08]}:{key:'cream',spandrel:.5,bay:3.4,out:.4,parapet:false});}
function mall(key,trim,roof='greyRoof'){return (m,vols)=>{for(const v of vols){m.prism(key,v.points,v.base,v.height,{top:roof});for(const e of sides(m,v.points)){if(e.len<5)continue;grid(m,e,{y0:.4,y1:5,floors:1,bay:4.4,key,spandrel:.1,out:.3,tint:[.05,.06,.07]});if(v.height>8)grid(m,e,{y0:5.4,y1:v.height-1.6,floors:Math.max(1,Math.round((v.height-7)/4)),bay:6,key,spandrel:.62,out:.35,tint:[.06,.08,.1]});const s=tight(m,e)?.1:1;e.put(trim,e.len/2,v.height-.5,e.len+.3*s,1.1,.9*s,.15);e.put(trim,e.len/2,5.2,e.len,.5,1.1*s,.3*s);}}};}
function temple(m,vols){ // tiered towers over a carved hall
  for(const v of vols){const q=corners(v.points),c=middle(q),w=Math.min(far(q[0],q[1]),far(q[1],q[2])),h=Math.min(14,v.height*.5);m.prism('sand',v.points,v.base,h,{top:'cream'});for(const e of sides(m,v.points)){if(e.len<3)continue;punched(m,e,{y:h*.45,w:1.4,h:3,bay:3.6,frame:'cream',arch:true});e.put('cream',e.len/2,h-.3,e.len+.2,.7,tight(m,e)?.1:.8,.1);}
    for(const [u,s] of [[.5,1],[.24,.55],[.76,.55]]){const a=mix(mix(q[0],q[1],u),mix(q[3],q[2],u),.5),R=w*.17*s,H=(v.height-h)*s;for(let i=0;i<7;i++){const k=1-(i/7)**1.6;m.prism(i%2?'cream':'sand',circle(a,R*k+.35,8,Math.PI/8),h+H*i/7,h+H*(i+1)/7);}m.column('gold',a.x,a.z,h+H,h+H+1.8*s+.4,.14);}}
}
function museum(m,vols){for(const v of vols){slab(m,{...v,height:Math.max(9,v.height)},{key:'sand',spandrel:.5,bay:4,parapet:false,top:'greyRoof'});hip(m,'tile',corners(v.points),Math.max(9,v.height)+.05,3,.2);}}
function park(m,vols){for(const v of vols)slab(m,v,{key:'ink',spandrel:.12,bay:2.4,fin:'steel',finW:.12,tint:[.03,.035,.04],parapet:false});}

const white={key:'pure',spandrel:.42,bay:3,fin:'pure',finW:.4,out:.55,tint:[.05,.07,.09]},glass={key:'greyWall',spandrel:.2,bay:2.4,fin:'steel',finW:.12,tint:[.05,.10,.14]},blue={key:'whiteFrame',spandrel:.22,bay:2.5,fin:'blueRib',finW:.14,tint:[.03,.08,.15]},tan={key:'tan',spandrel:.44,bay:2.6,fin:'sandDark',finW:.3,tint:[.05,.055,.06]},cream={key:'cream',spandrel:.42,bay:2.8,fin:'creamBand',finW:.34,tint:[.05,.07,.08]},brick={key:'brickRed',spandrel:.42,bay:3,fin:'cream',finW:.3,tint:[.05,.06,.07]},dark={key:'frame',spandrel:.16,bay:2.2,fin:'steel',finW:.1,tint:[.03,.04,.055]};
const C=n=>'File:'+n,L=(id,name,short,ways,build,text,x={})=>({id,name,short,ways,build,text,...x});
export const districtLandmarks={
  'upper-hill':[
    L('britam_tower','Britam Tower','Britam Tower',[1413935255],britam,'A square plan that turns as it rises, wrapped in louvre bands between inclined glass seams, under a mast with wind turbines.',{height:200.1,note:'200.1 m to the mast top published; roof 133 m mapped',use:'Offices',photo:C('Britam tower (cropped).jpg'),seen:true}),
    L('uap_tower','UAP Old Mutual Tower','Old Mutual Tower',[1577488302],uap,'Stepped stone tower with slit windows over a maroon podium, a pyramid roof and a spire.',{height:163,note:'163 m published; stages of 49, 99, 115 and 125 m mapped',use:'Offices',photo:C('Old Mutual Tower, Nairobi, KE.jpg'),seen:true}),
    L('88_nairobi','88 Nairobi Condominium Tower','88 Nairobi',[1154588450],stack({...white,spandrel:.3}),'Residential tower with continuous balcony slabs.',{use:'Apartments'}),
    L('prism_tower','Prism Tower','Prism Tower',[1189990505],prism,'White slabs with green glazing below a faceted hourglass of dark glass edged in white.',{note:'133 m mapped and published',use:'Offices',photo:C('Section of Upper Hill in 2018.jpg'),seen:true}),
    L('upper_hill_chambers','316 Upper Hill Chambers','Upper Hill Chambers',[1189990509],stack(glass),'Slab of recessed glazing between pale floor edges.',{note:'104 m mapped and published',use:'Offices'}),
    L('kcb_plaza','KCB Plaza','KCB Plaza',[239051782],stack({...glass,tint:[.05,.13,.12]}),'Curtain-walled office slab.',{note:'100 m mapped; 109.1 m in the published list',use:'Bank offices'}),
    L('rahimtulla_tower','Rahimtulla Tower','Rahimtulla Tower',[239064716],rahimtulla,'Stone tower with a blue glass strip on each side, projecting sunshades and a pyramid roof.',{height:80,note:'80 m published; the map gives 68 m',use:'Offices',photo:C('Rahimtulla Tower.jpg'),seen:true}),
    L('knh','Kenyatta National Hospital','Kenyatta National Hospital',[1419618225,1419311915],hospital,'Ward tower above a sprawling podium.',{use:'National referral hospital',identity:'Unnamed outlines; identified by position in the hospital grounds'}),
    L('radisson_upper_hill','Radisson Blu Hotel','Radisson Blu',[652292248],stack(brick),'Hotel wings with deep window bays.',{use:'Hotel'}),
    L('fourth_avenue','4th Avenue Towers','4th Avenue Towers',[1189990506],stack(blue),'Glazed office tower.',{use:'Offices'}),
    L('embankment_plaza','Embankment Plaza','Embankment Plaza',[1573418623],stack(tan),'Stepped tower built up from its mapped parts.',{use:'Offices'}),
    L('nairobi_hospital','The Nairobi Hospital Cancer Centre','Nairobi Hospital',[560142842,1144658647],hospital,'Hospital block.',{use:'Hospital'}),
    L('panafric','Sarova Panafric Hotel','Panafric Hotel',[125336234],stack(cream),'Hotel slab with banded windows.',{use:'Hotel'})
  ],
  westlands:[
    L('gtc_office','GTC Office Tower','GTC Office Tower',[1411388812],gtcOffice,'White side walls around a dark, closely ribbed centre.',{note:'184 m mapped and published',use:'Offices',photo:C('The Nairobi Expressway in Chiromo.jpg'),seen:true}),
    L('gtc_hotel','GTC Hotel Tower','GTC Hotel Tower',[1163591758],gtcHotel,'Dark glazed core rising past two white slabs.',{note:'143 m mapped and published',use:'Hotel',photo:C('The Nairobi Expressway in Chiromo.jpg'),seen:true}),
    L('gtc_residences','GTC residential towers','GTC Residences',[1163591764,1163591765,1163591766,1163591767],stack({...white,key:'greyWall',fin:'greyWall'}),'Four apartment towers with stacked balconies.',{height:133,note:'Tallest 133 m published; the others from 29 and 31 mapped storeys',use:'Apartments and serviced suites'}),
    L('gtc_mall','GTC podium','GTC podium',[1163591757,1163591756],mall('pure','greyWall'),'Shops and lobbies at the foot of the towers.',{use:'Shops'}),
    L('villa_rosa','Villa Rosa Kempinski','Villa Rosa Kempinski',[239044333],stack({key:'pinkWall',spandrel:.46,bay:3,fin:'cream',finW:.35,tint:[.05,.055,.06],cornice:'cream'}),'Pink hotel with cream cornices.',{use:'Hotel'}),
    L('mirage','The Mirage','The Mirage',[1590148021,1590148041],mirage,'Blue glass towers with stepped, sculpted tops, from their mapped parts.',{use:'Offices'}),
    L('delta_towers','Delta Corner Towers','Delta Corner Towers',[1189996821,1189996822],stack(glass),'Twin grey office towers.',{note:'61 m published; 18 storeys mapped',use:'Offices'}),
    L('one_africa','One Africa Place','One Africa Place',[1413798259],(m,V)=>{for(const v of V){m.prism('deepBlue',v.points,v.base,v.height,{top:'flat'});for(const e of sides(m,v.points))if(e.len>1.2){mullions(e,v);for(let y=v.base+3.6;y<v.height;y+=3.6)e.put('steel',e.len/2,y,e.len,.14,.16,.04);}}},'Rounded tower of dark blue glass on a low base.',{use:'Offices'}),
    L('le_mac','Le’Mac','Le’Mac',[1584799424],stack({...glass,key:'pure'}),'Slender residential and office slab with a curved crown.',{height:126,note:'126 m published; 124 m mapped',use:'Apartments and offices'}),
    L('sanlam_tower','Sanlam Tower','Sanlam Tower',[563204872],stack(blue),'Glazed office tower.',{note:'88 m mapped and published',use:'Offices'}),
    L('dunhill_towers','Dunhill Towers','Dunhill Towers',[1548671580],stack(cream),'Cream tower on a seven-storey base.',{use:'Offices'}),
    L('fortis_tower','Fortis Tower','Fortis Tower',[239006910],stack(dark),'Dark glazed office block.',{use:'Offices'}),
    L('sarit_centre','Sarit Centre','Sarit Centre',[962161279],mall('pure','greyWall'),'Shopping centre with long white bands.',{use:'Shopping centre'}),
    L('westgate','Westgate Shopping Mall','Westgate',[238852394],mall('cream','brickRed'),'Shopping mall with a stone-coloured front.',{use:'Shopping mall'}),
    L('the_mall','The Mall','The Mall',[239006904],mall('cream','creamBand'),'Shops and offices beside Waiyaki Way.',{use:'Shops and offices'}),
    L('hyatt_regency','Hyatt Regency Nairobi Westlands','Hyatt Regency',[1190876726],stack(tan),'Hotel tower.',{use:'Hotel'}),
    L('movenpick','Mövenpick Hotel & Residences','Mövenpick',[554695649],stack(white),'Curved hotel block.',{use:'Hotel'}),
    L('park_inn','Park Inn by Radisson','Park Inn',[1415832536],park,'Black glazed hotel, from its mapped parts.',{use:'Hotel'}),
    L('oshwal_centre','Oshwal Religious Centre','Oshwal Centre',[28243957],temple,'Temple hall with tiered towers.',{use:'Place of worship'})
  ],
  parklands:[
    L('aga_khan_hospital','Aga Khan University Hospital','Aga Khan Hospital',[244391833,244391831],hospital,'Hospital wings beside Third Parklands Avenue.',{use:'Teaching hospital',identity:'Unnamed outlines; identified by the mapped hospital car park beside them'}),
    L('diamond_plaza','Diamond Plaza','Diamond Plaza',[553277306,785431851,1020864099],stack(v=>v.height>50?glass:cream),'Shopping and office blocks of three phases.',{use:'Shops and offices'}),
    L('baps_mandir','BAPS Shri Swaminarayan Haveli','Swaminarayan Haveli',[698857252],temple,'Haveli with a carved hall and tiered towers.',{use:'Place of worship'}),
    L('satsang_temple','East Africa Satsang Swaminarayan Temple','Satsang Temple',[446049106],temple,'Temple hall with tiered towers.',{use:'Place of worship'}),
    L('stima_plaza','Stima Plaza','Stima Plaza',[129297646,129297639],stack(cream),'Electricity company offices, a slab and a lower wing.',{use:'Offices'}),
    L('national_museum','Nairobi National Museum','National Museum',[95122002],museum,'Museum building under a pitched roof.',{use:'Museum'}),
    L('valley_view','Valley View Plaza','Valley View Plaza',[524758048,524758049],stack(blue),'Pair of office blocks.',{use:'Offices'}),
    L('riya_residence','Riya Residence','Riya Residence',[1318103922],stack(white),'Apartment tower with balconies.',{use:'Apartments'}),
    L('jumeirah_heights','Jumeirah Heights','Jumeirah Heights',[1306852087],stack({...white,key:'cream',fin:'cream'}),'Apartment tower with balconies.',{use:'Apartments'}),
    L('hilal_residency','Hilal Residency','Hilal Residency',[1318131051],stack(white),'Apartment tower with balconies.',{use:'Apartments'})
  ],
  gigiri:[
    L('village_market','Village Market','Village Market',marketWays,villageMarket,'A 1995 market of white walls under stepped clay-tile roofs with dormers, kiosks and a rockery waterfall; a later wing with a pierced sandstone screen towards Limuru Road; an open court with white balconies and a water channel; and the eleven-storey Trademark Hotel of 2018, light grey with square blue windows.',{use:'Shopping centre and hotel',seen:true,clear:courts,note:'About 38 m for the hotel · from mapped storeys; other roofs about 10 to 15 m · estimated from photographs',identity:'Unnamed outlines; matched to the Village Market site on the map'}),
    L('tribe_hotel','Tribe Hotel','Tribe Hotel',[1322366858],stack({...dark,key:'sandDark'}),'Hotel beside Village Market.',{use:'Hotel'}),
    L('eaton_place','Eaton Place','Eaton Place',[1013847692],stack(glass),'Office block on United Nations Crescent.',{use:'Offices'})
  ],
  runda:[
    L('elysian_resort','Elysian Resort','Elysian Resort',[774541117],stack(cream),'Low resort building.',{use:'Hotel'})
  ],
  ruaka:[
    L('two_rivers','Two Rivers Mall','Two Rivers Mall',[963923390],twoRivers,'Boogertman + Partners, opened 2017. Brown walls with open parking decks along Two Rivers Road, five tiers of glazed terraces curving over the lake between white fins, painted waves on the car park side, solar canopies on the roof and a tower at each end.',{use:'Shopping mall, offices and hotel',seen:true,solids:mallSolids,height:52,note:'Mall roof about 20 m, towers about 50 m · estimated from photographs',photo:C('Two rivers mall - Nairobi, Tourism in Kenya (44119).jpg')}),
    L('two_rivers_hotel','Holiday Inn Nairobi Two Rivers Mall','Holiday Inn Two Rivers',[963923394],riversHotel,'Six storeys of white and grey round a court, with one red bay.',{use:'Hotel',seen:true}),
    L('rosslyn_riviera','Rosslyn Riviera Mall','Rosslyn Riviera',[554670292],mall('cream','greyWall','flat'),'Shopping mall beside Limuru Road.',{use:'Shopping mall'}),
    L('elizaphan_plaza','Elizaphan Plaza','Elizaphan Plaza',[1320122654],stack(white),'Twelve-storey block in Ruaka town.',{use:'Not recorded'}),
    L('ruaka_square','Ruaka Square','Ruaka Square',[1307989693],stack(glass),'Commercial block in Ruaka town.',{use:'Shops and offices'})
  ],
  'kiambu-road':[
    L('ciata_mall','Ciata Mall','Ciata Mall',[551713580],mall('cream','brickRed','flat'),'Shopping mall on Kiambu Road.',{use:'Shopping mall'}),
    L('aar_hospital','AAR Hospital','AAR Hospital',[1074442834],hospital,'Hospital on Kiambu Road.',{use:'Hospital'}),
    L('rosary_church','Our Lady of the Rosary Catholic Church','Our Lady of the Rosary',[239164593],stack({...cream,parapet:false,spandrel:.6,bay:4}),'Church in Ridgeways.',{use:'Church'}),
    L('evergreen_centre','Evergreen Centre','Evergreen Centre',[226609160],mall('pure','greyWall','flat'),'Shops near the Northern Bypass.',{use:'Shops'}),
    L('coral_bells','Coral Bells','Coral Bells',[1126501902],stack({...white,key:'cream',fin:'cream'}),'Eight-storey apartments.',{use:'Apartments'})
  ]
};
/** The chapel stands on its own detailed model; see mhc-in-city.js. */
const chapel={id:'mhc-auditorium',name:'Mamlaka Hill Chapel, Ruaka',short:'Mamlaka Hill Chapel',district:'ruaka',area:'Ruaka & Two Rivers'};
/** The Two Rivers wheel is drawn with the moving things; see eye-of-kenya.js. */
const wheel={id:'eye_of_kenya',name:'Eye of Kenya Ferris wheel',short:'Eye of Kenya',district:'ruaka',area:'Ruaka & Two Rivers'};
/** Draw one landmark from its mapped volumes. */
export function addDistrictLandmark(parent,lm,volumes,neighbours,surfaces){
  const model=new CityModel(volumes[0].points,lm.height||Math.max(...volumes.map(v=>v.height)),surfaces,3100+lm.ways[0]%997,neighbours);
  lm.build(model,volumes);const group=model.finish(lm.id);parent.add(group);return group;
}

/** Every modelled building of the districts, for search before a district has loaded. */
export const districtPlaces=[chapel,wheel,...Object.entries(districtLandmarks).flatMap(([district,list])=>list.map(({id,name,short})=>({id,name,short,district,area:{'upper-hill':'Upper Hill',westlands:'Westlands',parklands:'Parklands',gigiri:'Gigiri, Karura & Muthaiga',runda:'Runda',ruaka:'Ruaka & Two Rivers','kiambu-road':'Kiambu Road'}[district]})))];
