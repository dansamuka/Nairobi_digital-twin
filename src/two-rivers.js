// Two Rivers Mall on its mapped outline, and the hotel beside it. Towers, terraces, roof deck
// and colours are read by proportion from the photographs named in docs/DISTRICTS.md.
// Positions are metres from the middle of the mall's outline, x east and z south.
import {kit} from './cbd-landmarks.js';
const {P,mix,far,sides,middle,shrink,v3,frustum,lid,grid,punched,railing,circle}=kit;
export const mallOrigin={x:-3142.4,z:-8597.05};
export const spot=(x,z)=>P(x+mallOrigin.x,z+mallOrigin.z);
const ring=list=>list.map(([x,z])=>spot(x,z));
const ROOF=20,STRIPES=[0x2f62b5,0xe8b526,0xc8323a,0x3f9ad0];

/** Wavy painted bands on a blank wall, as on the car park side. */
function waves(e,y,from=.04,to=.96){
  const n=Math.max(4,Math.round(e.len*(to-from)/1.1)),w=e.len*(to-from)/n;
  STRIPES.forEach((c,k)=>{for(let i=0;i<n;i++){const u=i/n,t=e.len*from+w*(i+.5);e.put('white',t,y+k*1.05+1.7*Math.sin(u*6.4+k*.35)-u*2.2,w+.06,.8,.1,.09,c);}});
}
/** Open terraces around a glazed drum: floor edge, rail and recessed shopfronts. */
function terraces(m,e,top){
  const levels=5,h=top/levels;
  for(let f=0;f<levels;f++){const y=f*h;
    e.put('nightGlass',e.len/2,y+h/2,e.len+.1,h-.7,.1,.02);const n=Math.max(1,Math.round(e.len/3));for(let j=0;j<n;j++)e.pane(e.len*(j+.5)/n,y+h/2+.1,e.len/n*.9,h-1.2,.1,f===3?[.30,.05,.07]:[.10,.09,.08]);
    if(!f)continue;e.put('greyWall',e.len/2,y,e.len+1.5,.5,2.5,1.1);e.put('bronze',e.len/2,y+.75,e.len+1.6,.75,.08,2.28);e.put('steel',e.len/2,y+1.2,e.len+1.6,.08,.12,2.28);
  }
  e.put('steel',e.len/2,top+.15,e.len+1.4,.35,3,1.2);
}
/** The road side: open parking decks behind fins and planters. */
function decks(e,top){
  e.put('frame',e.len/2,top/2,e.len,top-.4,.1,.03);
  for(let y=4.4;y<top;y+=4.4){e.put('bronzeLight',e.len/2,y,e.len,1.15,.7,.34);e.put('rail',e.len/2,y+1.05,e.len,.07,.07,.6);}
  const bays=Math.round(e.len/9.5);for(let i=0;i<=bays;i++)e.put('bronze',e.len*i/bays,top/2,.8,top,.95,.42);
  const n=Math.round(e.len/1.3);for(let i=0;i<n;i++){const t=e.len*(i+.5)/n,bay=Math.floor(t/(e.len/bays));if(bay%4===1)e.put('steel',t,11.2,.14,12,.3,.72);else if(bay%4===3)e.put('timber',t,8.8,.3,7.4,.3,.72);}
}
function northTower(m){ // twelve storeys over the lake end, the hotel entrance towards the wheel
  const r=ring([[83.4,-159],[117,-114],[96.5,-98.5],[62.8,-137.6]]),H=52,[a,b,c,d]=r;m.prism('bronzeLight',r,0,H,{top:'flat'});
  const E=sides(m,r),face=(p,q)=>E.find(e=>(far(e.a,p)<.1&&far(e.b,q)<.1)||(far(e.a,q)<.1&&far(e.b,p)<.1));
  const lake=face(a,b),road=face(d,a),back=face(b,c),deck=face(c,d);
  // Lake side: a blank brown base, window storeys above and one large white frame.
  for(const e of [lake,deck])grid(m,e,{y0:e===lake?20:ROOF+1,y1:H-1.4,floors:e===lake?9:8,bay:3.1,key:'bronzeLight',spandrel:.36,out:.34,tint:[.05,.07,.09]});
  const frameAt=lake.len*.56;lake.put('whiteFrame',frameAt,25.4,19,.9,1.5,.7);lake.put('whiteFrame',frameAt,33,19,.9,1.5,.7);for(const s of [-9.1,9.1])lake.put('whiteFrame',frameAt+s,29.2,.9,8.4,1.5,.7);lake.put('blueGlass',frameAt,29.2,17.4,6.8,.2,.55);
  for(let y=5;y<19;y+=4.6)lake.put('nightGlass',lake.len*.2,y,lake.len*.3,2.6,.12,.05);for(const [t,y,w,k] of [[.62,16,12,0],[.62,12.4,9,2],[.84,14.5,7,3],[.84,10.5,7,1]])lake.put('white',lake.len*t,y,w,2,.16,.1,STRIPES[k]);
  // Road side: stepped balconies between brown piers.
  for(let f=0;f<13;f++){const y=1+f*3.9;if(y>H-3)break;road.put('nightGlass',road.len/2,y+2.1,road.len-3,2.7,.12,.05);road.put('whiteFrame',road.len*(f%2?.38:.62),y+.35,road.len*.58,.7,1.9,.9);road.put('rail',road.len*(f%2?.38:.62),y+1.3,road.len*.58,.9,.06,1.8);}
  for(const t of [1.1,road.len-1.1])road.put('bronzeLight',t,H/2,2.2,H,1.3,.5);
  // The white service fin, with its column of small windows, stands on the south corner.
  back.put('pure',back.len*.72,(H+3)/2,back.len*.46,H+3,1.2,.4);for(let y=ROOF+3;y<H;y+=3.6)back.pane(back.len*.72,y,1.1,1.3,1.02,[.05,.06,.07]);grid(m,back,{y0:ROOF+1,y1:H-2,floors:8,bay:3,key:'bronzeLight',spandrel:.4,out:.2,tint:[.05,.06,.08]});
  const top=shrink(r,3.5);m.prism('greyGlass',top,H,H+3);m.prism('steel',shrink(r,.2),H+3,H+3.6);for(const p of shrink(r,1))m.box('steel',[p.x,H+1.5,p.z],[.5,3,.5]);
}
function southTower(m){ // offices by the first roundabout: a curved louvred front and a white slab
  const r=ring([[-142,87],[-137.6,74.5],[-128.6,67],[-116.4,62.8],[-100,75],[-104,97],[-117.4,95.4]]),H=50;m.prism('bronzeLight',r,0,H,{top:'flat'});
  for(const e of sides(m,r)){const mid=e.at(e.len/2),x=mid.x-mallOrigin.x,z=mid.z-mallOrigin.z;
    if(z<78&&x<-112){e.put('greyGlass',e.len/2,H/2+3,e.len,H-8,.14,.06);for(let y=8;y<H-1;y+=3.7)e.put('greyWall',e.len/2,y,e.len+.3,.5,.55,.3);const n=Math.round(e.len/.9);for(let i=0;i<=n;i++)e.put('steel',e.len*i/n,H/2+3,.09,H-9,.34,.5);}
    else{grid(m,e,{y0:x<-125?4:ROOF+1,y1:H-1.5,floors:x<-125?12:8,bay:2.8,key:'pure',spandrel:.4,out:.4,fin:'pure',finW:.3,tint:[.05,.07,.09]});}
    e.put('bronzeLight',e.len/2,H+.6,e.len+.2,1.4,.5,.1);}
  // White slab with a red and a blue fin beside the road.
  const s=ring([[-118,57.5],[-105,47],[-99.5,54],[-112.5,64.5]]);m.prism('pure',s,0,H+5,{top:'flat'});for(const e of sides(m,s))if(e.len>10)for(let y=6;y<H+3;y+=3.7)for(const k of [.3,.7])e.pane(e.len*k,y,1.6,1.7,.06,[.05,.07,.09]);
  for(const [x,z,c] of [[-98.6,60,2],[-97.4,63.4,0]]){const p=spot(x,z);m.box('white',[p.x,(H+9)/2,p.z],[1.1,H+7,3.2],.7,STRIPES[c]);}
  // The faceted grey hall at its foot.
  const f=ring([[-96.5,40],[-82,24.6],[-68,38],[-82.5,53.6]]);m.prism('greyWall',f,0,27,{top:null});frustum(m,'greyWall',f,27,shrink(f,4.2),33);lid(m,'greyRoof',shrink(f,4.2),33);for(const e of sides(m,f))for(let k=1;k<5;k++)e.put('steel',e.len*k/5,20,.12,14,.1,.05);
  const front=sides(m,r).reduce((a,b)=>b.len>a.len?b:a);m.sign3d?.('TWO RIVERS',front,front.len/2,H-5,front.len*.72,3,.75,'#f4f2ec');
}
/** Pale folded metal: alternating ridges and valleys over a long rectangle. */
function fold(m,[a,b,c,d],y){const L=far(a,b),n=Math.max(4,Math.round(L/7));for(let i=0;i<n;i++){const A=mix(a,b,i/n),B=mix(a,b,(i+1)/n),D=mix(d,c,i/n),C=mix(d,c,(i+1)/n),k=i%2?2.4:.3,l=i%2?.3:2.4,W=far(a,d),A2=mix(A,D,.5),B2=mix(B,C,.5);
  m.quad('whiteRoof',v3(A,y+k*.5),v3(B,y+l*.5),v3(B2,y+l+.5),v3(A2,y+k+.5),[[0,0],[7,0],[7,W/2],[0,W/2]]);m.quad('whiteRoof',v3(A2,y+k+.5),v3(B2,y+l+.5),v3(C,y+l*.5),v3(D,y+k*.5),[[0,0],[7,0],[7,W/2],[0,W/2]]);}}
function roof(m){
  // Parking under rows of solar canopies along the road, as on the mapped rooftop aisles.
  const u={x:.675,z:-.738},v={x:.738,z:.675},at=(s,t)=>spot(-16+u.x*s+v.x*t,-26+u.z*s+v.z*t),turn=-Math.atan2(u.z,u.x);
  for(const t of [-11,-2,16,25])for(let s=-74;s<=62;s+=17){const p=at(s,t);m.box('deepBlue',[p.x,ROOF+3.3,p.z],[15.6,.16,5.4],turn);for(let k=-1;k<=1;k++)m.box('steel',[p.x+u.x*k*5.2,ROOF+3.42,p.z+u.z*k*5.2],[.1,.06,5.4],turn);for(const k of [-6,6])m.box('steel',[p.x+u.x*k,ROOF+1.6,p.z+u.z*k],[.24,3.2,.24]);}
  // Raised metal roofs over the shopping streets.
  for(const [a,b,w,h] of [[[-52,92],[18,44],15,4.6],[[18,44],[72,-40],15,4.6],[[72,-40],[84,-84],13,4],[[-52,92],[-92,84],13,4]]){const p=spot(...a),q=spot(...b),l=far(p,q),nx=(q.z-p.z)/l*w/2,nz=-(q.x-p.x)/l*w/2,r=[P(p.x+nx,p.z+nz),P(q.x+nx,q.z+nz),P(q.x-nx,q.z-nz),P(p.x-nx,p.z-nz)];m.prism('greyGlass',shrink(r,1),ROOF,ROOF+h-1,{top:null});for(const e of sides(m,shrink(r,1)))for(let j=0,n=Math.round(e.len/4);j<=n;j++)e.put('steel',e.len*j/n,ROOF+(h-1)/2,.2,h-1,.2,.1);const e=shrink(r,-1.2),c=mix(p,q,.5),in1=e.map(o=>mix(o,mix(o,c,.32),1));fold(m,e,ROOF+h-1);}
  // Cinema and plant boxes, the sports court on the south lobe, stair heads.
  for(const [x,z,w,d,h,k] of [[-66,92,26,20,9,'greyWall'],[-44,72,18,14,7,'pure'],[34,68,14,10,5,'greyWall'],[88,-22,12,16,4.5,'greyWall'],[104,-66,10,12,4,'bronzeLight']]){const p=spot(x,z);m.box(k,[p.x,ROOF+h/2,p.z],[w,h,d],turn);}
  const c=spot(-52,130);m.box('green',[c.x,ROOF+.1,c.z],[32,.16,19],.86);m.box('white',[c.x,ROOF+.2,c.z],[28,.05,15],.86,0x2f62b5);m.box('white',[c.x,ROOF+.24,c.z],[.15,.04,15],.86);
  const net=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>P(c.x+Math.cos(.86)*a*16.2+Math.sin(.86)*b*9.7,c.z-Math.sin(.86)*a*16.2+Math.cos(.86)*b*9.7));railing(m,net,ROOF,4,'green');
}
/** Parked cars on the roof, under and between the solar canopies. */
export const roofCars=(()=>{const list=[],turn=Math.atan2(.738,.675);let r=5;const rnd=()=>(r=r*16807%2147483647)/2147483647;for(const t of [-11,-2,7,16,25])for(let s=-80;s<=66;s+=2.9)if(rnd()<.62)list.push({...spot(-16+.675*s+.738*t,-26-.738*s+.675*t),y:ROOF+.24,angle:turn+(rnd()<.5?Math.PI:0),pick:rnd()});return list;})();
export function twoRivers(m,[v]){
  const R=v.points;m.prism('bronzeLight',R,0,ROOF,{top:'deckTop'});
  for(const e of sides(m,R)){
    const c=e.at(e.len/2),x=c.x-mallOrigin.x,z=c.z-mallOrigin.z;
    if(e.len>200)decks(e,ROOF);
    else if(x>96&&z<-24&&z>-128)terraces(m,e,ROOF);
    else if(x>100&&z<-8)terraces(m,e,ROOF);
    else if(x>70&&z>3){if(e.len>14)waves(e,8.5);else e.put('nightGlass',e.len/2,4.4,e.len*.8,6,.1,.05);}
    else if(x<-60&&z>98){ // the long wall towards Limuru Road, with its striped panels
      const n=26;for(let i=0;i<n;i++)if(i%7<5)e.put('white',e.len*(.1+.8*(i+.5)/n),11+3*Math.sin(i*1.7),e.len*.018,5+2.6*Math.cos(i*2.3),.12,.09,i%7<3?STRIPES[0]:0xd9dee2);
      for(let y=5;y<17;y+=6)e.put('bronze',e.len/2,y,e.len,.25,.12,.05);
    }
    else if(x<-10&&z>112)waves(e,9);
    else if(x>-20&&x<100&&z>0){ // entrance court: tall glazing under a thin oversailing roof
      e.put('greyGlass',e.len/2,8.4,e.len,15.6,.14,.05);const n=Math.max(1,Math.round(e.len/2));for(let i=0;i<=n;i++)e.put('steel',e.len*i/n,8.4,.12,15.6,.24,.14);e.put('bronze',e.len/2,8.2,e.len+.2,.9,.5,.2);e.put('steel',e.len/2,17,e.len+1.6,.35,2.8,1.2);
    }
    else if(e.len>2.5)grid(m,e,{y0:.6,y1:ROOF-1.4,floors:4,bay:3.4,key:'bronzeLight',spandrel:.46,out:.3,tint:[.05,.06,.07]});
    e.put('bronze',e.len/2,ROOF+.5,e.len+.2,1.1,.4,.02);
  }
  // White prows at the two ends of the terraces.
  for(const [x,z,turn,h] of [[141.6,2.2,.65,25],[116.6,-116.4,-.95,26]]){const p=spot(x,z);m.box('pure',[p.x,h/2,p.z],[1.5,h,7.5],turn);}
  // Cream sails over the lakeside restaurants.
  for(const [x,z] of [[127,-22],[121,-34],[112,-28]]){const p=spot(x,z),o=circle(p,5.6,4,.3);o.forEach((a,i)=>{const b=o[(i+1)%4];m.tri('cream',v3(a,i%2?5.2:7.4),v3(b,i%2?7.4:5.2),v3(p,9.6),[[0,0],[6,0],[3,5]]);});m.column('steel',p.x,p.z,0,9.7,.12);}
  roof(m);northTower(m);southTower(m);
  // Glass dome in the entrance roundabout.
  const o=spot(65.4,66.8);for(let i=0;i<4;i++){const a=i/4*1.45,b=(i+1)/4*1.45;frustum(m,'skyGlass',circle(o,5*Math.cos(a),16),.7+3*Math.sin(a),circle(o,5*Math.cos(b),16),.7+3*Math.sin(b));}m.prism('darkStone',circle(o,5.6,16),0,.7);
}
/** Towers and hotel block above the roof, for picking and for the camera to keep out of. */
export const mallSolids=[{y0:0,y1:52,points:ring([[83.4,-159],[117,-114],[96.5,-98.5],[62.8,-137.6]])},{y0:0,y1:50,points:ring([[-142,87],[-137.6,74.5],[-128.6,67],[-116.4,62.8],[-100,75],[-104,97],[-117.4,95.4]])}];
/** Six white and grey storeys round a court, with one red bay. */
export function riversHotel(m,[v]){
  const H=v.height;m.prism('greyWall',v.points,0,H,{top:'flat'});
  sides(m,v.points).forEach((e,i)=>{if(e.len<5)return;const key=e.len>24?'pure':i%3?'greyWall':'pure';e.put(key,e.len/2,H/2,e.len,H,.12,.02);punched(m,e,{y:H/12+.2,w:1.7,h:1.6,bay:3.6,frame:key});for(let f=1;f<6;f++)punched(m,e,{y:H*(f+.5)/6,w:1.7,h:1.7,bay:3.6,frame:key});if(e.len>24)e.put('brickRed',e.len*.14,H*.56,5,H*.76,.5,.2);e.put('steel',e.len/2,H+.3,e.len+.5,.5,.8,.2);});
}
