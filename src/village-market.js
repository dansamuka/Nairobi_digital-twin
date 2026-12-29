// Village Market on its mapped outlines: the tile-roofed market of 1995, the stone-screened
// wing beside Limuru Road, the open court between the wings and the Trademark Hotel.
// Read by proportion from the photographs named in docs/DISTRICTS.md.
// Positions are metres from a point in the middle of the complex, x east and z south.
import * as THREE from 'three';
import {kit} from './cbd-landmarks.js';
const {P,mix,far,sides,shrink,v3,frustum,lid,hip,gable,grid,railing,circle,LIFT}=kit;
export const marketOrigin={x:-2024.15,z:-6632.6};
const spot=(x,z)=>P(x+marketOrigin.x,z+marketOrigin.z),rel=p=>[p.x-marketOrigin.x,p.z-marketOrigin.z],rad=Math.PI/180;
/** Every retail building of the complex, with the storeys read from the photographs. */
export const marketWays=[785864429,785864430,785864431,238006646,78307036,78307042,246663019,246663020];

// ------------------------------------------------------------- the hotel
function trademark(m,v){
  const H=v.height,low=11.5,all=v.points;m.prism('greyWall',all,0,low,{top:'flat'});
  for(const e of sides(m,all))if(e.len>4)grid(m,e,{y0:.6,y1:low-.8,floors:3,bay:3.4,key:'greyWall',spandrel:.4,out:.25,tint:[.07,.09,.10]});
  // The bedroom slab stands along the south-west side, stepped in three parts.
  const a=spot(-101,226),b=spot(-60,253),L=far(a,b),ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,at=(s,t)=>P(a.x+ux*s+uz*t,a.z+uz*s-ux*t),wing=(s0,s1,t0,t1)=>[at(s0,t0),at(s1,t0),at(s1,t1),at(s0,t1)];
  const parts=[[wing(1,17,2,17.5),H-3.4],[wing(17,33,.5,17.5),H],[wing(33,48,2,17.5),H-3.4]];
  for(const [r,h] of parts){
    m.prism('greyWall',r,low,h,{top:'flat'});const floors=Math.round((h-low-1.4)/3.35),fh=(h-low-1.4)/floors;
    for(const e of sides(m,r)){const n=Math.max(1,Math.floor(e.len/3.1)),end=e.len<15.8&&e.len>15;
      for(let f=0;f<floors;f++)for(let j=0;j<n;j++){const t=e.len*(j+.5)/n,y=low+1+fh*(f+.5);if(end&&j===Math.floor(n/2))continue;e.pane(t,y,1.75,1.75,.06,[.06,.13,.20]);e.put('pure',t,y-1,2.1,.16,.3,.1);e.put('greyWall',t,y+1,2.1,.12,.2,.08);}
      if(end)e.put('greyGlass',e.len*(Math.floor(n/2)+.5)/n,(low+h)/2,2.3,h-low-2,.2,.1);
      e.put('pure',e.len/2,h+.4,e.len+.2,.9,.4,.02);}
  }
  // Blue glazed slots where the parts meet, and the lantern under its oversailing cap.
  for(const s of [17,33])for(const t of [1.4,17.6]){const p=at(s,t);m.box('blueGlass',[p.x,(low+H-3)/2,p.z],[1.6,H-low-4,1],-Math.atan2(uz,ux));}
  const lantern=wing(20,30,4,14);m.prism('blueGlass',lantern,H,H+2.8);m.prism('pure',shrink(lantern,-1.6),H+2.8,H+3.3);
  // Roof terrace: pool, dark pergola and planters over the lower floors.
  const pool=spot(-40,214),turn=.45;m.box('timber',[pool.x,low+.1,pool.z],[26,.16,15],turn);m.box('skyGlass',[pool.x-2,low+.22,pool.z-1],[17,.08,6],turn);m.box('white',[pool.x-2,low+.17,pool.z-1],[18,.1,7],turn);
  const g=spot(-33,226),cs=Math.cos(turn),sn=Math.sin(turn),q=(u,w)=>P(g.x+u*cs+w*sn,g.z-u*sn+w*cs);for(let i=0;i<=5;i++){const o=q(-7.5+i*3,0);m.box('frame',[o.x,low+3.1,o.z],[.16,.22,6],turn);for(const w of [-2.8,2.8]){const c=q(-7.5+i*3,w);m.box('frame',[c.x,low+1.5,c.z],[.16,3,.16],turn);}}
  for(const w of [-2.8,2.8]){const o=q(0,w);m.box('frame',[o.x,low+3.1,o.z],[15.4,.22,.16],turn);}
  // Sandstone porch with round arches and a glass canopy, facing the court.
  const door=sides(m,all).filter(e=>rel(e.at(e.len/2))[1]<215&&e.len>18).sort((s,t)=>t.len-s.len)[0];
  if(door){const n=5,w=Math.min(door.len,30)/n;for(let i=0;i<n;i++){const t=door.len/2+(i-(n-1)/2)*w,o=[[t-w/2,0],[t-w*.33,0],[t-w*.33,3.4]];for(let k=0;k<=8;k++)o.push([t-Math.cos(k/8*Math.PI)*w*.33,3.4+Math.sin(k/8*Math.PI)*w*.33]);o.push([t+w*.33,0],[t+w/2,0],[t+w/2,7.4],[t-w/2,7.4]);door.plate('sand',o,.25,.75);door.put('nightGlass',t,2.7,w*.64,5,.1,.12);}door.put('skyGlass',door.len/2,5.9,w*3,.12,2.6,2);door.put('steel',door.len/2,6.02,w*3.05,.1,.1,3.25);}
}

// ------------------------------------------- the wing beside Limuru Road
/** Curved stone screen pierced by leaning ovals: flat panels along a curve, each with whole openings. */
function screen(m,line,H){
  const curve=new THREE.CatmullRomCurve3(line.map(p=>new THREE.Vector3(p.x,0,p.z))),n=Math.round(curve.getLength()/5.6),at=curve.getSpacedPoints(n).map(p=>P(p.x,p.z)),T=.55;
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647,oval=(cx,cy,w,h,lean)=>Array.from({length:18},(_,k)=>{const t=k/18*Math.PI*2,v=Math.sin(t)*h,u=Math.cos(t)*w*(1-.22*v/h);return new THREE.Vector2(cx+u+v*lean,cy+v);});
  for(let i=0;i<n;i++){const a=at[i],b=at[i+1],L=far(a,b),ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,holes=[];
    // One tall slot shows the stair; elsewhere one, two or three openings.
    if(i===Math.round(n*.55))holes.push([[L/2-1.3,2.6],[L/2+1.3,2.6],[L/2+1.3,H-1.2],[L/2-1.3,H-1.2]].map(q=>new THREE.Vector2(...q)));
    else{const k=i%3===1?1:2;for(let j=0;j<k;j++){const w=.85+rnd()*.75,h=1.25+rnd()*.95,y=k===1?H*(.42+rnd()*.24):H*(j?.76:.36)+rnd()*.8;holes.push(oval(L/2+(rnd()-.5)*(L-2*w-2),y,w,h,(rnd()-.5)*.5));}}
    const rim=[[0,0],[L,0],[L,H],[0,H]].map(q=>new THREE.Vector2(...q)),all=[...rim,...holes.flat()],v=(q,o)=>[a.x+ux*q.x-uz*o,q.y+LIFT,a.z+uz*q.x+ux*o];
    for(const ids of THREE.ShapeUtils.triangulateShape(rim,holes))for(const o of [0,T]){const t=ids.map(k=>all[k]);m.tri('stoneFace',v(t[0],o),v(t[1],o),v(t[2],o),t.map(q=>[q.x+i*5.6,q.y]));}
    for(const h of holes)h.forEach((q,k)=>{const e=h[(k+1)%h.length],l=q.distanceTo(e);m.quad('sand',v(q,0),v(e,0),v(e,T),v(q,T),[[0,0],[l,0],[l,T],[0,T]]);});
    const c=v(new THREE.Vector2(L/2,0),T/2);m.box('sand',[c[0],H+.12,c[2]],[L+.2,.26,.9],-Math.atan2(uz,ux));}
}
/** Shopfronts and doors behind a balcony. */
function shops(e,y,h){const n=Math.max(1,Math.round(e.len/3.2)),w=e.len/n;for(let j=0;j<n;j++){e.pane(w*(j+.5),y,w*.8,h,.04,j%3===1?[.30,.25,.18]:[.13,.14,.14]);}}
function newWing(m,v){
  const H=13.2,R=v.points;m.prism('greyWall',R,0,H,{top:'flat'});
  for(const e of sides(m,R)){const [x,z]=rel(e.at(e.len/2)),court=x>-40-.42*(z-80)&&z<175;
    if(e.len<2)continue;
    if(court)for(let f=1;f<=3;f++){const y=f*3.6;shops(e,y-1.6,2.7);e.put('pure',e.len/2,y+.25,e.len+.8,.6,1.7,.8);e.put('greyGlass',e.len/2,y+1,e.len+.7,.9,.05,1.58);e.put('steel',e.len/2,y+1.48,e.len+.7,.06,.1,1.58);}
    else for(let y=3.2;y<H-1;y+=4){e.put('pure',e.len/2,y,e.len+.2,.35,.7,.3);const n=Math.max(1,Math.round(e.len/4));for(let j=0;j<n;j++)e.pane(e.len*(j+.5)/n,y+1.9,2.4,2.2,.06,[.06,.08,.09]);}
    e.put('pure',e.len/2,H+.4,e.len+.2,.9,.4,.02);}
  // The screen follows the road front a step outside the glass.
  screen(m,[[-45.5,79],[-53.5,96],[-57,104],[-58.4,114],[-66,133],[-77,159],[-86,181],[-89.2,190]].map(([x,z],i)=>spot(x-.6+(i%2?-.5:.5),z)),15);
  for(const [x,z] of [[-46,120],[-60,160],[-66,175]]){const p=spot(x,z);m.box('greyWall',[p.x,H+1.5,p.z],[9,3,6],1.18);}
  for(let i=0;i<5;i++){const p=spot(-43-i*8,112+i*19);m.box('deepBlue',[p.x,H+.8,p.z],[6,.14,8],1.18);}
}
function eastWing(m,v){
  const H=v.height;m.prism('pure',v.points,0,H,{top:'flat'});
  for(const e of sides(m,v.points)){if(e.len<2)continue;const [x]=rel(e.at(e.len/2)),inner=e.nx<-.2;
    if(inner){for(let f=0;f<4;f++){const y=f*3.4;shops(e,y+1.7,2.8);if(f){e.put('pure',e.len/2,y,e.len+.7,.55,1.5,.7);e.put('greyGlass',e.len/2,y+.75,e.len+.6,.9,.05,1.4);}}
      const n=Math.floor(e.len/4.2);for(let j=0;j<n;j++){const t=e.len*(j+.5)/n,w=e.len/n,o=[[t-w/2,0],[t-w*.34,0],[t-w*.34,1.7]];for(let k=0;k<=8;k++)o.push([t-Math.cos(k/8*Math.PI)*w*.34,1.7+Math.sin(k/8*Math.PI)*w*.34]);o.push([t+w*.34,0],[t+w/2,0],[t+w/2,3.2],[t-w/2,3.2]);e.plate('cream',o,1.05,1.4);}}
    else grid(m,e,{y0:.4,y1:H-1,floors:4,bay:3.6,key:'pure',spandrel:.45,out:.3,tint:[.06,.08,.09]});
    e.put('pure',e.len/2,H+.45,e.len+.2,1,.4,.02);}
  const p=spot(-8,150);m.box('greyWall',[p.x,H+1.6,p.z],[7,3.2,12],-.36);
}

// ------------------------------------------------------ the market of 1995
/** Rectangles laid over an outline, each under its own tiled roof. */
function tiled(m,v,H,wings,floors,dormers=true){
  m.prism('pure',v.points,0,H,{top:'tile'});
  for(const e of sides(m,v.points)){if(e.len<2.4||m.abuts(e))continue;
    e.put('timber',e.len/2,3.35,e.len+.1,.4,.5,.2);e.put('nightGlass',e.len/2,1.7,e.len-1,2.7,.1,.04);
    for(let f=1;f<floors;f++){const y=f*(H/floors),n=Math.max(1,Math.floor(e.len/3.4));for(let j=0;j<n;j++){const t=e.len*(j+.5)/n;e.pane(t,y+1.7,1.35,1.6,.08,[.05,.06,.07]);e.put('brickRed',t,y+.8,1.7,.14,.26,.1);if((j+f)%3===0){const o=[];for(let k=0;k<=8;k++)o.push([t-Math.cos(k/8*Math.PI)*.85,y+2.5+Math.sin(k/8*Math.PI)*.85]);e.plate('brickRed',o,.02,.12);}}}
    // A skirt of tiles runs round the outside above the shops.
    const a=e.at(0,.1),b=e.at(e.len,.1),c=e.at(e.len,1.7),d=e.at(0,1.7),y=H/floors;m.quad('tile',v3(d,y-.5),v3(c,y-.5),v3(b,y+.5),v3(a,y+.5),[[0,0],[0,e.len],[2,e.len],[2,0]]);}
  for(const [x,z,L,D,turn,rise] of wings){const c=spot(x,z),k=Math.cos(turn*rad),s=Math.sin(turn*rad),q=(u,w)=>P(c.x+u*k-w*s,c.z+u*s+w*k),r=[q(-L/2,-D/2),q(L/2,-D/2),q(L/2,D/2),q(-L/2,D/2)];
    hip(m,'tile',r,H+.35,rise,.7,'pure');
    const n=dormers?Math.floor(L/11):0;for(let i=0;i<n;i++)for(const g of [-1,1]){const u=(i-(n-1)/2)*(L/n)*.8,w0=g*D*.46,w1=g*D*.2,A=q(u-1.5,w0),B=q(u+1.5,w0),C=q(u+1.5,w1),E=q(u-1.5,w1);m.prism('pure',[A,B,C,E],H+.3,H+2.1,{top:null});gable(m,'tile',[A,B,C,E],H+2.1,1.3,'pure');const o=q(u,w0+g*.12);m.box('nightGlass',[o.x,H+1.5,o.z],[1.3,1.3,.16],-turn*rad);m.box('brickRed',[o.x,H+.75,o.z],[1.8,.16,.3],-turn*rad);}
  }
}
function slateBay(m,x,z,w,d,H,turn){ // the dark glazed gable between white ones
  const c=spot(x,z),k=Math.cos(turn*rad),s=Math.sin(turn*rad),q=(u,o)=>P(c.x+u*k-o*s,c.z+u*s+o*k),r=[q(-w/2,-d/2),q(w/2,-d/2),q(w/2,d/2),q(-w/2,d/2)];
  m.prism('darkStone',r,0,H,{top:null});gable(m,'greyRoof',shrink(r,-.4),H,3.4,'darkStone');for(const g of [-1,1])for(let f=0;f<4;f++)for(const u of [-1,0,1]){const o=q(u*w*.27,g*(d/2+.08));m.box('greyGlass',[o.x,2+f*(H/4),o.z],[w*.22,H/4-1,.12],-turn*rad);}
}
function kiosk(m,x,z,r=2.6){const c=spot(x,z),o=circle(c,r,8,Math.PI/8);m.prism('pure',o,0,1);for(const p of o)m.column('red',p.x,p.z,1,3,.12);m.prism('nightGlass',shrink(o,.4),1,2.8,{top:null});frustum(m,'tile',circle(c,r+.7,8,Math.PI/8),2.9,circle(c,.25,8,Math.PI/8),5);m.column('brickRed',c.x,c.z,4.9,5.7,.16);}
function sail(m,x,z,r,y,turn=0){const c=spot(x,z),o=circle(c,r,4,turn);o.forEach((a,i)=>{m.tri('cream',v3(a,i%2?y:y+1.6),v3(o[(i+1)%4],i%2?y+1.6:y),v3(c,y+2.9),[[0,0],[r,0],[r/2,r]]);if(i%2)m.column('steel',a.x,a.z,0,y+.2,.08);});}
function umbrella(m,x,z,c){const p=spot(x,z);m.column('steel',p.x,p.z,0,2.6,.05);frustum(m,c,circle(p,1.5,8),2.2,circle(p,.05,8),2.9);m.prism('timber',circle(p,.55,10),.68,.74);}

/** Paved courts between the buildings, kept free of invented trees. */
export const courts=[[[-13,86],[12,92],[8,112],[-12,170],[-36,182],[-58,172],[-62,150],[-56,120],[-50,98],[-40,84]],[[-38,57],[-14,40],[8,44],[36,50],[26,96],[-14,92],[-40,78]],[[8,24],[26,4],[36,28],[22,50],[8,46]]].map(r=>r.map(([x,z])=>spot(x,z)));
export function villageMarket(m,V){
  const by=Object.fromEntries(V.map(v=>[v.id,v]));
  trademark(m,by[785864431]);newWing(m,by[785864429]);eastWing(m,by[785864430]);
  // Roofs keep inside the mapped walls of each block; ridges follow its long side.
  tiled(m,by[238006646],10.4,[[79,-70,78,16,112.5,3.6],[51,-52,14,24,22,2.8]],3);
  tiled(m,by[246663019],10.4,[[45,-79,42,12,112,3],[51,-31,16,20,20,3],[31,-48,20,13,112,2.6],[26,-14,30,9,112,2.6]],3);
  tiled(m,by[246663020],7.2,[[67,-117,30,9,112,2.2]],2);
  tiled(m,by[78307036],10.4,[[39,28,56,15,112,3.6],[46,-2,20,9,170,2.6],[26,68,18,12,112,2.6]],3);
  tiled(m,by[78307042],10.4,[[0,8,44,12,112,3.2],[-8,28,12,10,20,2.4]],3);
  slateBay(m,43,9,7,8,14.2,22);
  // The court: a water channel between planters, sails, umbrellas and red-framed kiosks.
  for(const q of courts)m.prism('courtConcrete',q,-.12,.04);
  const c0=spot(-10,96),c1=spot(-31,150),L=far(c0,c1),turn=-Math.atan2(c1.z-c0.z,c1.x-c0.x),mid=mix(c0,c1,.5);m.box('sand',[mid.x,.16,mid.z],[L,.32,3.2],turn);m.box('greyGlass',[mid.x,.36,mid.z],[L-.8,.08,2.1],turn);
  for(let i=0;i<6;i++){const p=mix(c0,c1,(i+.5)/6),q=P(p.x+Math.sin(turn)*2.6,p.z+Math.cos(turn)*2.6);m.box('darkStone',[q.x,.45,q.z],[2.4,.9,1],turn);m.box('greenRoof',[q.x,1.5,q.z],[2.1,1.4,.8],turn);}
  sail(m,-15.5,107,4.6,7.2,.4);sail(m,-23,127,4.6,7.6,.4);sail(m,-31,146,4.6,7.2,.4);
  [[-5,98,'red'],[-13,117,'white'],[-19,133,'red'],[-26,141,'white'],[-27,158,'red']].forEach(a=>umbrella(m,...a));
  // Food court of the old market: kiosks, stepped plaza and the rockery waterfall.
  kiosk(m,15,53);kiosk(m,10,66);kiosk(m,24,-62,2.2);[[7,57,'red'],[17,61,'white'],[4,69,'white'],[12,75,'red'],[-1,60,'red']].forEach(a=>umbrella(m,...a));
  const rock=spot(18,12);let r=11;const rnd=()=>(r=r*16807%2147483647)/2147483647;for(let i=0;i<44;i++){const k=rnd(),a=rnd()*6.28,d=(1-k)*3.6;m.box('stoneBlock',[rock.x+Math.cos(a)*d*.8,k*2.4,rock.z+Math.sin(a)*d*1.5],[1.1+rnd(),1+rnd(),1+rnd()],rnd()*3);}
  for(let i=0;i<4;i++)m.box('skyGlass',[rock.x-.3+i*.55-1,3.1-i*.85,rock.z+1+i*.9],[1.5,.9,.14],.35);
  m.prism('stoneBlock',circle(spot(15.5,17.5),2.8,12),0,.5);m.prism('skyGlass',circle(spot(15.5,17.5),2.4,12),.5,.56);
  // White canopy on masts at the Limuru Road gate.
  sail(m,-31,49,5,4.8,.2);sail(m,-23,45,4.6,4.6,.2);
}
