// Photo-referenced procedural surfaces and architectural massing, in metres.
// No photograph is baked onto a building; no facade dimensions are surveyed.
import * as THREE from 'three';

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
    grass:surface([64,97,38],32,7),asphalt:surface([55,56,54],17,9),
    pavers:surface([175,155,130],20,31,'pavers'),
    surround:surface([112,119,88],16,44),
  };
  for(const [key,t] of Object.entries(maps))t.repeat.setScalar(key==='pavers'?.55:key==='grass'||key==='surround'?.20:.35);
  const base=(key,extra={})=>new THREE.MeshStandardMaterial({map:maps[key],color:0xffffff,roughness:.92,...extra});
  return {maps,base,building(lm){
    return base(({tower:'ivory',academic:'ivory',library:'stone',heritage:'terracotta',hall:'stone',green:'grass'})[lm.kind]||'stone',
      {side:THREE.DoubleSide,roughness:lm.kind==='tower'?.69:.92});
  }};
}
// Equirectangular synthetic daylight environment for sky and glass reflections.
// Its ground half is intentionally mute; no location photography is implied.
export function createDaylight(renderer,scene){
  const w=256,h=128,d=new Uint8Array(w*h*4),random=rng(23);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=1-y/(h-1),u=x/w,i=(y*w+x)*4;
    const horizon=Math.pow(1-Math.min(1,Math.abs(v-.5)*2),2);
    const cloud=v<.48?Math.max(0,Math.sin(u*34+Math.sin(v*27)*2)*Math.cos(v*38+u*19)-.46)*.28:0;
    const floor=v>.5;
    const rgb=floor?[112+65*horizon,115+67*horizon,101+79*horizon]:[82+144*horizon,143+85*horizon,205+28*horizon];
    for(let k=0;k<3;k++)d[i+k]=clamp(rgb[k]*(1-cloud)+246*cloud+(random()-.5)*2,0,255);
    d[i+3]=255;
  }
  const sky=new THREE.DataTexture(d,w,h,THREE.RGBAFormat);sky.colorSpace=THREE.SRGBColorSpace;
  sky.mapping=THREE.EquirectangularReflectionMapping;sky.magFilter=THREE.LinearFilter;sky.minFilter=THREE.LinearFilter;sky.needsUpdate=true;
  const generator=new THREE.PMREMGenerator(renderer),env=generator.fromEquirectangular(sky);
  generator.dispose();scene.background=sky;scene.environment=env.texture;scene.environmentIntensity=.65;
  scene.fog=new THREE.FogExp2(0xc9d4d6,.00047);
  return env;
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
  const batches=new Map(),h=lm.height,baseY=.20;
  const specs={
    concrete:{color:0xe4ded0,roughness:.83},stone:{color:0xb7a18a,roughness:.94},
    tile:{color:0xb87b65,roughness:.82},glass:{color:0x36728d,roughness:.14,metalness:.65,envMapIntensity:1.4},
    darkglass:{color:0x244454,roughness:.24,metalness:.5,envMapIntensity:1.25},
    trim:{color:0x3a4a4d,roughness:.55,metalness:.4},red:{color:0x883e32,roughness:.62},
    roof:{color:0x88877e,roughness:.91},shadow:{color:0x454846,roughness:.95}
  };
  function add(k,p,s,a=0){if(s.some(v=>v<=0))return;if(!batches.has(k))batches.set(k,[]);batches.get(k).push({p,s,a});}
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
          const ww=bw*(lib&&!ground?.76:hall?.51:admin?.62:.82);
          const wh=floorH*(lib&&!ground?.26:hall?.46:admin?.83:.69);
          if(hall&&ground&&j!==Math.floor(bays/2)&&j%2===0)continue;
          panel(ground?'darkglass':'glass',x,y,ww,wh,.16,.11);
          if(!lib||ground){
            panel(lib?'red':'trim',x,y,.07,wh,.08,.22);
            panel(lib?'red':'trim',x,y-wh*.49,ww,.09,.08,.21);
          }
          if(education||admin||gandhi)panel(admin?'stone':gandhi?'tile':'concrete',bw*j,y,bw*(admin?.28:.15),floorH,.52,.26);
        }
        if(!admin)panel(gandhi?'tile':'concrete',len/2,1.1+floorH*f,len,.22,.36,.15);
      }
      panel('concrete',len/2,h-.3,len,.55,.38,.10);
      if(long&&(lib||gandhi||hall||education)){
        const width=Math.min(len*.6,14);
        panel('concrete',len/2,3.6,width,.38,2.3,1.1);
        for(const x of [len/2-width*.40,len/2+width*.40])panel('concrete',x,1.8,.45,3.6,.45,1.65);
      }
    }
  }
  // Low roof equipment and crown are inset and represent visual articulation only.
  const cx=pts.reduce((n,p)=>n+p.x,0)/pts.length,cz=pts.reduce((n,p)=>n+p.z,0)/pts.length;
  // Only add inset roof features to convex footprints, avoiding protrusions
  // into holes or concave courtyards. Orientation follows the longest edge.
  const e=edges.find(x=>x.len===longest);
  if(e){
    const ux=e.dx/e.len,uz=e.dz/e.len,angle=-Math.atan2(uz,ux);
    const distances=pts.map(p=>(p.x-cx)*uz-(p.z-cz)*ux),depth=Math.max(...distances)-Math.min(...distances);
    const inset=Math.min(...edges.map(({a,dx,dz,len})=>sign*(dx*(cz-a.z)-dz*(cx-a.x))/len));
    if(inset>3){
      const width=Math.min(inset*.9,longest*.35),d=Math.min(inset*.8,depth*.35);
      if(lm.id==='towers'){
        add('concrete',[cx,h+.9,cz],[width,1.8,d],angle);
        add('concrete',[cx,h+2,cz],[width*1.32,.45,d*1.45],angle);
        add('darkglass',[cx,h+.9,cz],[width*.83,1.3,d*1.02],angle);
      }else if(lm.id==='admin'){
        // Sawtooth-inspired modernist roof forms, not a measured roof survey.
        for(let j=-1;j<=1;j++)add('roof',[cx+ux*j*width*.33,h+.36,cz+uz*j*width*.33],[width*.30,.72,d],angle);
      }else add('roof',[cx,h+.35,cz],[width,.7,d],angle);
    }
  }
  for(const [k,items] of batches)batch(group,new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({...specs[k],...(['concrete','stone','tile','roof'].includes(k)?{map:materials.maps[({concrete:'ivory',stone:'stone',tile:'terracotta',roof:'roof'})[k]],color:0xffffff}: {})}),items);
}
export function addTrees(group,points){
  const random=rng(427),trunks=[],crowns=[],branches=[];
  for(const p of points){
    const size=3.2+random()*2.4, height=4.6+random()*3.8;
    trunks.push({p:[p.x,height*.45,p.z],s:[.42+random()*.25,height,.42+random()*.25],c:0x8a7460});
    const color=new THREE.Color().setHSL(.24+random()*.07,.48+random()*.20,.075+random()*.065);
    for(let i=0;i<11;i++){
      const a=i*Math.PI*2/9,r=i>=9?size*.15:size*(.38+random()*.31),dy=i>=9?size*.55:random()*1.4;
      crowns.push({p:[p.x+Math.cos(a)*r,height+dy,p.z+Math.sin(a)*r],s:[size*(.48+random()*.20),size*(.49+random()*.22),size*(.48+random()*.20)],a:random()*6.28,c:color.clone().multiplyScalar(.85+random()*.27)});
    }
    branches.push({p:[p.x,height*.72,p.z],s:[.9,height*.43,.9],c:0x776351});
  }
  batch(group,new THREE.CylinderGeometry(.48,1,1,7),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),trunks);
  batch(group,new THREE.CylinderGeometry(.55,1,1,6),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),branches);
  const canopy=new THREE.IcosahedronGeometry(1,2),pos=canopy.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const rough=1+.095*Math.sin(21*x+13*z)*Math.cos(19*y-17*z);
    pos.setXYZ(i,x*rough,y*rough,z*rough);
  }
  canopy.computeVertexNormals();
  batch(group,canopy,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),crowns);
}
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
  batch(group,new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xe0d9bd,roughness:.95}),items,false);
}

// Low formal planting follows the lawn boundary rather than filling the lawn.
export function addCourtPlanting(group,pts){
  const hedge=[],flowers=[],random=rng(137);
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<12)continue;
    // Leave central openings for pedestrian circulation.
    for(let t=3;t<len-3;t+=1.35){
      if(Math.abs(t-len/2)<4)continue;
      const x=a.x+dx*t/len,z=a.z+dz*t/len;
      hedge.push({p:[x,.58,z],s:[.89,.61,.89],c:new THREE.Color().setHSL(.24+random()*.045,.52,.09+random()*.05)});
      if(Math.abs(t-len/2)<9)for(let j=0;j<3;j++)flowers.push({p:[x+(random()-.5)*.9,.65+random()*.22,z+(random()-.5)*.9],s:[.20,.18,.20],c:random()>.5?0xb44b67:0xe7a7a4});
    }
  }
  batch(group,new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),hedge);
  batch(group,new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),flowers,false);
}
