// Photo-referenced procedural surfaces and architectural massing, in metres.
// No photograph is baked onto a building; no facade dimensions are surveyed.
import * as THREE from 'three';
import {createScienceFinishes} from './campus-science-materials.js';
import {enhance,buildTrees,buildShrubs} from './realism.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function surface(base,variation,seed,kind='grain'){
  const size=128, data=new Uint8Array(size*size*4),random=rng(seed);
  const grid=Array.from({length:64},()=>random()-.5);
  function noise(x,y){
    const fx=x/16,fy=y/16,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
    const smooth=t=>t*t*(3-2*t),at=(a,b)=>grid[(a%8)+(b%8)*8];
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix,iy),at(ix+1,iy),smooth(u)),THREE.MathUtils.lerp(at(ix,iy+1),at(ix+1,iy+1),smooth(u)),smooth(v));
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    let n=(random()-.5)*variation*.65 + noise(x,y)*variation*.48;
    if(kind==='metal'){
      if(x%16===0)n-=25;else if(x%16===1)n+=14;
    }
    if(kind==='cladding'){
      // One square panel per repeat, with a thin recessed joint.
      if(x<2||y<2)n-=46;else if(x===2||y===2)n+=9;
    }
    if(kind==='pebble'){
      // Exposed river-pebble aggregate: overlapping rounded stones.
      const cx=Math.floor(x/8),cy=Math.floor(y/8),k=grid[(cx*7+cy*13)&63],dx=x%8-3.5-k*2,dy=y%8-3.5+k*2,r=(dx*dx+dy*dy)/18;
      n+=k*46+(r<1?(1-r)*20-3:-20);
    }
    if(kind==='rubble'){
      const row=Math.floor(y/16),xx=x+(row%2)*13,cell=Math.floor(xx/26),k=grid[(cell*11+row*17)&63];
      n+=k*52;if(y%16<1||xx%26<1)n-=24;
    }
    if(kind==='pavers'){
      const xx=(x+(Math.floor(y/16)%2)*16)%32;
      if(y%16<2||xx<2)n-=33;
      else n+=((Math.floor(x/32)*13+Math.floor(y/16)*19)%11)-5;
    }
    for(let k=0;k<3;k++)data[i+k]=clamp(base[k]+n,0,255);
    data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.anisotropy=4;t.needsUpdate=true;return t;
}
export function createCampusMaterials(){
  const maps={
    ivory:surface([205,200,186],14,12),stone:surface([177,161,141],30,39),
    terracotta:surface([174,126,103],24,15),roof:surface([128,127,119],30,21),
    roofMetal:surface([163,160,146],19,37,'metal'),roofBlue:surface([124,160,170],15,63,'metal'),
    wetstone:surface([105,96,79],30,29),sculpture:surface([119,79,58],33,57),
    grass:surface([64,97,38],32,7),asphalt:surface([55,56,54],17,9),
    pavers:surface([175,155,130],20,31,'pavers'),
    surround:surface([112,119,88],16,44),
    cladding:surface([232,231,226],9,71,'cladding'),pebble:surface([171,135,94],24,83,'pebble'),render:surface([238,236,230],7,55),rubble:surface([184,151,122],18,97,'rubble'),
  };
  for(const [key,t] of Object.entries(maps))t.repeat.setScalar(key==='cladding'?.80:key==='pebble'?.62:key==='rubble'?.30:key==='pavers'?.55:key==='roofMetal'||key==='roofBlue'?.42:key==='grass'||key==='surround'?.20:.35);
  const finish={render:['weather',.34],cladding:['weather',.30],pebble:['weather',.35],rubble:['weather',.35],grass:['grass',1],surround:['ground',.22],asphalt:['asphalt',1],pavers:['weather',.75],roofMetal:['weather',.9],roofBlue:['weather',.8]};
  const base=(key,extra={})=>{const [kind,amount]=finish[key]||['weather',.85];return enhance(new THREE.MeshStandardMaterial({map:maps[key],color:0xffffff,roughness:.92,...extra}),kind,{amount});};
  return {maps,base,science:createScienceFinishes(),building(lm){
    return base(({tower:'ivory',academic:'ivory',library:'stone',heritage:'terracotta',hall:'stone',green:'grass'})[lm.kind]||'stone',
      {side:THREE.DoubleSide,roughness:lm.kind==='tower'?.69:.92});
  }};
}
function batch(group,geometry,mat,items,cast=true){
  if(!items.length){geometry.dispose();mat.dispose();return;}
  const mesh=new THREE.InstancedMesh(geometry,mat,items.length),o=new THREE.Object3D();
  items.forEach((it,i)=>{
    o.position.set(...it.p);o.rotation.set(0,it.a||0,0);o.scale.set(...it.s);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
    if(it.c!==undefined)mesh.setColorAt(i,new THREE.Color(it.c));
  });
  mesh.castShadow=cast;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
export function decorateBuilding(group,pts,lm,materials){
  const batches=new Map(),h=lm.height,baseY=.20,random=rng(1301+Math.round(h*97));
  const specs={
    concrete:{color:0xe4ded0,roughness:.83},stone:{color:0xb7a18a,roughness:.94},
    tile:{color:0xb87b65,roughness:.82},glass:{color:0xffffff,roughness:.09,metalness:.38,envMapIntensity:1.15},
    darkglass:{color:0xffffff,roughness:.16,metalness:.3,envMapIntensity:1},
    trim:{color:0x3a4a4d,roughness:.55,metalness:.4},red:{color:0x883e32,roughness:.62},
    roof:{color:0x88877e,roughness:.91},shadow:{color:0x454846,roughness:.95}
  };
  function add(k,p,s,a=0){if(s.some(v=>v<=0))return;if(!batches.has(k))batches.set(k,[]);
    const item={p,s,a};
    // Panes differ in tint, and some rooms have pale curtains drawn. No two
    // neighbouring windows in a real facade reflect exactly the same colour.
    if(k==='glass'){const r=random(),t=.62+random()*.6;item.c=r<.13?new THREE.Color(.30,.285,.25).multiplyScalar(.7+random()*.5):new THREE.Color(...(lm.id==='towers'?[.052,.125,.185]:[.060,.098,.118])).multiplyScalar(t);}
    else if(k==='darkglass')item.c=new THREE.Color(.035,.052,.062).multiplyScalar(.75+random()*.5);
    batches.get(k).push(item);}
  let signed=0;
  for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];signed+=a.x*b.z-b.x*a.z;}
  const sign=signed>=0?1:-1;
  const edges=pts.map((a,i)=>{const b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);return {a,dx,dz,len};}).filter(e=>e.len>1.2);
  const longest=Math.max(...edges.map(e=>e.len));
  for(const {a,dx,dz,len} of edges){
    const ux=dx/len,uz=dz/len,nx=sign*uz,nz=-sign*ux,angle=-Math.atan2(dz,dx);
    const panel=(k,t,y,w,hh,d=.14,offset=.07)=>add(k,[a.x+ux*t+nx*offset,y+baseY,a.z+uz*t+nz*offset],[w,hh,d],angle);
    const tower=lm.id==='towers',lib=lm.id==='library',education=lm.id==='education',gandhi=lm.id==='gandhi',admin=lm.id==='admin',hall=lm.id==='taifa';
    const long=len>longest*.72;
    const floors=tower?Math.max(9,Math.round(h/3.8)):hall?2:Math.max(2,Math.round(h/4));
    const floorH=(h-(tower?4:1.1))/floors;
    if(tower){
      const width=len*.76, start=(len-width)/2, bays=long?3:2,bw=width/bays;
      for(let j=0;j<bays;j++){
        const x=start+bw*(j+.5);
        panel('darkglass',x,h*.48,bw*.84,h*.84,.16,.12);
        for(let f=0;f<floors;f++){
          const y=2.1+floorH*(f+.5);
          panel('glass',x,y,bw*.78,floorH*.71,.14,.24);
          panel('concrete',x,y-floorH*.43,bw*.93,.32,.56,.34);
          for(let m=1;m<3;m++)panel('trim',x+bw*.78*(m/3-.5),y,.055,floorH*.72,.05,.34);
        }
        panel('concrete',start+bw*j,h*.51,.68,h*.97,.55,.33);
      }
      panel('concrete',len-start,h*.51,.68,h*.97,.55,.33);
      for(const x of [start*.49,len-start*.49])for(let f=0;f<floors;f++)panel('glass',x,2+floorH*(f+.5),Math.min(1.3,start*.48),floorH*.38,.15,.12);
      panel('glass',len/2,1.5,width,2.7,.19,.14);
      panel('concrete',len/2,h-.35,len,.7,1.2,.25);
    }else{
      const bays=Math.max(1,Math.round(len/(lib?5:admin?4.1:education?3.2:3.8))),bw=len/bays;
      for(let f=0;f<floors;f++){
        const y=1.1+floorH*(f+.5);
        for(let j=0;j<bays;j++){
          const x=bw*(j+.5),ground=f===0;
          const ww=bw*(lib&&!ground?.76:hall?.51:admin?.78:.82);
          const wh=floorH*(lib&&!ground?.26:hall?.46:admin?.91:.69);
          if(hall&&ground&&j!==Math.floor(bays/2)&&j%2===0)continue;
          panel(ground?'darkglass':'glass',x,y,ww,wh,.16,.11);
          if(!lib||ground){
            panel(lib?'red':'trim',x,y,.07,wh,.08,.22);
            panel(lib?'red':'trim',x,y-wh*.49,ww,.09,.08,.21);
          }
          if(education||admin||gandhi)panel(admin?'stone':gandhi?'tile':'concrete',bw*j,y,bw*(admin?.24:.15),floorH,admin?.85:.52,admin?.42:.26);
        }
        if(!admin)panel(gandhi?'tile':'concrete',len/2,1.1+floorH*f,len,.22,.36,.15);
      }
      if(!admin)panel('concrete',len/2,h-.3,len,.35,.38,.10);
      if(long&&(lib||gandhi||hall||education)){
        const width=Math.min(len*.6,14);
        panel('concrete',len/2,3.6,width,.38,2.3,1.1);
        for(const x of [len/2-width*.40,len/2+width*.40])panel('concrete',x,1.8,.45,3.6,.45,1.65);
      }
    }
  }
  for(const [k,items] of batches)batch(group,new THREE.BoxGeometry(1,1,1),enhance(new THREE.MeshStandardMaterial({...specs[k],...(['concrete','stone','tile','roof'].includes(k)?{map:materials.maps[({concrete:'ivory',stone:'stone',tile:'terracotta',roof:'roof'})[k]],color:0xffffff}: {})}),['concrete','stone','tile','roof'].includes(k)?'weather':'plain',{amount:.85}),items);
}
// Tree positions stay exactly as mapped. Crown shape and leaves are illustrative.
export function addTrees(group,points){return buildTrees(group,points,{seed:427,cards:280});}
export function addRoadMarkings(group,points,width){
  const items=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<1)continue;
    const angle=Math.atan2(dx,dz),ux=dx/len,uz=dz/len;
    // Schematic lane paint; does not assert traffic geometry or lane counts.
    for(let t=3;t<len-2;t+=11)items.push({p:[a.x+ux*t,.174,a.z+uz*t],s:[.14,.026,Math.min(4,len-t)],a:angle});
    for(const side of [-1,1])items.push({p:[(a.x+b.x)/2+uz*(width/2-.55)*side,.174,(a.z+b.z)/2-ux*(width/2-.55)*side],s:[.13,.025,len],a:angle});
  }
  batch(group,new THREE.BoxGeometry(1,1,1),enhance(new THREE.MeshStandardMaterial({color:0xb9b39b,roughness:.95}),'asphalt'),items,false);
}

// Low formal planting follows the lawn boundary rather than filling the lawn.
export function addCourtPlanting(group,pts){
  const hedge=[],shrubs=[],flowers=[],random=rng(137);
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<12)continue;
    // Leave central openings for pedestrian circulation.
    for(let t=3;t<len-3;t+=1.35){
      if(Math.abs(t-len/2)<4)continue;
      const x=a.x+dx*t/len,z=a.z+dz*t/len;
      hedge.push({p:[x,.42,z],s:[.74,.42,.74],c:new THREE.Color().setHSL(.23+random()*.04,.40,.07)});
      shrubs.push({x,y:.22,z,r:1.05,h:.95});
      if(Math.abs(t-len/2)<9)for(let j=0;j<3;j++)flowers.push({p:[x+(random()-.5)*.9,.65+random()*.22,z+(random()-.5)*.9],s:[.20,.18,.20],c:random()>.5?0xb44b67:0xe7a7a4});
    }
  }
  batch(group,new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),hedge);
  buildShrubs(group,shrubs,{cards:9});
  batch(group,new THREE.IcosahedronGeometry(.6,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),flowers,false);
}
