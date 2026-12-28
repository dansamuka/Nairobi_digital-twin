// Architectural roof profiles derived from the linked campus photographs.
// The shape, approximate pitch and materials are visual interpretations, not
// measured roof dimensions. Footprint clipping preserves mapped irregular ways.
import * as THREE from 'three';

export const roofProfiles={
  towers:{type:'crown',label:'Flat roof, taller east core and hexagonal helipad',confidence:'Photo-referenced · rooftop plan inferred',source:'https://ipmo.uonbi.ac.ke/node/259'},
  taifa:{type:'hall',label:'Low-pitched auditorium massing',confidence:'Provisional · exterior roof not verified',source:'https://dca.uonbi.ac.ke/basic-page/taifa-hall'},
  gandhi:{type:'terrace',label:'Low pale gables along each wing',confidence:'Aerial-photo interpretation',source:'https://humanresource.uonbi.ac.ke/'},
  education:{type:'gable',label:'Light-blue shallow double-slope roof',confidence:'Aerial-photo interpretation',source:'https://humanresource.uonbi.ac.ke/'},
  library:{type:'double',label:'Brown sheeted wings around a white saw-tooth atrium roof',confidence:'Aerial-photo interpretation',source:'https://erepository.uonbi.ac.ke/items/ae4c210c-47f6-473c-a1e7-4b80bda6d713'},
  admin:{type:'folded',label:'Repeated folded, peaked gables and deep eaves',confidence:'Photo-referenced · former library / administration identity',source:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/08110ce3-2e25-49b8-a1e6-13c85d166618/content#page=2'},
  hyslop:{type:'hyslop',label:'Pale roof with a raised central clerestory, highest at mid-length',confidence:'Photo-referenced roofline and aerial appearance; pitch estimated',source:'https://humanresource.uonbi.ac.ke/'},
  'science-theatre':{type:'science',label:'Two rounded low-profile roof lobes: pale shallow crown, darker recessed deck and continuous coping',confidence:'Aerial-photo interpretation; roof construction, split line, pitch and material estimates',source:'https://humanresource.uonbi.ac.ke/'}
};

export function roofFrame(points){
  let best=null;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(!best||len>best.len)best={dx,dz,len};
  }
  if(!best||best.len<.01)return null;
  const ux=best.dx/best.len,uz=best.dz/best.len,vx=-uz,vz=ux;
  const local=points.map(p=>({u:p.x*ux+p.z*uz,v:p.x*vx+p.z*vz}));
  const u0=Math.min(...local.map(p=>p.u)),u1=Math.max(...local.map(p=>p.u)),v0=Math.min(...local.map(p=>p.v)),v1=Math.max(...local.map(p=>p.v));
  return {local,u0,u1,v0,v1,ux,uz,vx,vz,angle:-Math.atan2(uz,ux),world:(u,v)=>({x:u*ux+v*vx,z:u*uz+v*vz})};
}
function clip(poly,axis,limit,keepAbove){
  const result=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const av=a[axis]-limit,bv=b[axis]-limit,ai=keepAbove?av>=-1e-8:av<=1e-8,bi=keepAbove?bv>=-1e-8:bv<=1e-8;
    if(ai)result.push(a);
    if(ai!==bi){const t=av/(av-bv);result.push({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t});}
  }
  return result;
}
function meshFrom(vertices,uvs,mat,group){
  if(!vertices.length){mat.dispose();return null;}
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
// Each triangulated footprint fragment is clipped to roof slope intervals.
// This avoids drawing a rectangular gable across L-shaped OSM footprints.
export function foldedRoofGeometry(points,axis,folds,rise,y){
  const frame=roofFrame(points);if(!frame)return null;
  const {local,world}=frame;const lo=axis==='u'?frame.u0:frame.v0,hi=axis==='u'?frame.u1:frame.v1,span=hi-lo;
  if(span<.1)return null;
  const step=span/(folds*2);
  const roofHeight=p=>{
    const n=THREE.MathUtils.clamp((p[axis]-lo)/span*folds,0,folds);
    return y+rise*(1-Math.abs((n%1)*2-1));
  };
  const tris=THREE.ShapeUtils.triangulateShape(local.map(p=>new THREE.Vector2(p.u,p.v)),[]);
  const roof=[],roofUV=[],side=[],sideUV=[];
  const add=(arr,uv,p,h)=>{const w=world(p.u,p.v);arr.push(w.x,h,w.z);uv.push(p.u,p.v);};
  function tri(arr,uv,a,b,c,ha,hb,hc){
    const cross=(b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);
    // local +u/+v is clockwise seen from above in Three's XZ plane.
    if(arr===roof&&cross>0){[b,c]=[c,b];[hb,hc]=[hc,hb];}
    add(arr,uv,a,ha);add(arr,uv,b,hb);add(arr,uv,c,hc);
  }
  for(const indices of tris){
    const triangle=indices.map(i=>local[i]);
    for(let k=0;k<folds*2;k++){
      let chunk=clip(triangle,axis,lo+k*step,true);
      if(chunk.length<3)continue;
      chunk=clip(chunk,axis,lo+(k+1)*step,false);
      for(let j=1;j+1<chunk.length;j++){
        const a=chunk[0],b=chunk[j],c=chunk[j+1];tri(roof,roofUV,a,b,c,roofHeight(a),roofHeight(b),roofHeight(c));
      }
    }
  }
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length],d=b[axis]-a[axis],cuts=[0,1];
    if(Math.abs(d)>.00001)for(let k=1;k<folds*2;k++){const t=(lo+k*step-a[axis])/d;if(t>0&&t<1)cuts.push(t);}
    cuts.sort((a,b)=>a-b);
    for(let j=1;j<cuts.length;j++){
      const at=t=>({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t}),p=at(cuts[j-1]),q=at(cuts[j]);
      const hp=roofHeight(p),hq=roofHeight(q);
      tri(side,sideUV,p,q,q,y,y,hq);tri(side,sideUV,p,q,p,y,hq,hp);
    }
  }
  return {roof,roofUV,side,sideUV,frame};
}
function box(group,frame,center,size,mat){
  const [u,y,v]=center,p=frame.world(u,v);
  const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(p.x,y,p.z);m.rotation.y=frame.angle;m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function inside(p,poly){
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];if((a.v>p.v)!==(b.v>p.v)&&p.u<(b.u-a.u)*(p.v-a.v)/(b.v-a.v)+a.u)yes=!yes;
  }return yes;
}
// A thin, continuous inward offset along the mapped rounded perimeter.
// Mitred corners preserve the lobe shape without disconnected parapet boxes.
export function scienceRoofInset(local,width=.36){
  let cross=0;
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length];cross+=a.u*b.v-b.u*a.v;
  }
  const sign=cross>=0?1:-1;
  return local.map((p,i)=>{
    const a=local[(i+local.length-1)%local.length],b=local[(i+1)%local.length];
    const ux=p.u-a.u,uy=p.v-a.v,vx=b.u-p.u,vy=b.v-p.v;
    const ul=Math.hypot(ux,uy),vl=Math.hypot(vx,vy);
    if(ul<1e-8||vl<1e-8)return {...p};
    const nx=-sign*uy/ul,ny=sign*ux/ul,mx=-sign*vy/vl,my=sign*vx/vl;
    const k=width/Math.max(.34,1+nx*mx+ny*my);
    return {u:p.u+k*(nx+mx),v:p.v+k*(ny+my)};
  });
}
export function scienceRoofGeometry(points,y){
  const frame=roofFrame(points);if(!frame)return null;
  const {local,world,u0,u1,v0,v1}=frame,U=u1-u0,V=v1-v0,u=(u0+u1)/2,v=(v0+v1)/2;
  const inner=scienceRoofInset(local,Math.min(.36,V*.035)),southAtU0=world(u0,v).z>world(u1,v).z,split=u0+U*.50;
  const data={frame,inner,split,southAtU0,pale:[],dark:[],coping:[],wall:[],joint:[]};
  for(const key of ['pale','dark','coping','wall','joint'])data[key+'UV']=[];
  function push(key,p,h,axis){const w=world(p.u,p.v);data[key].push(w.x,h,w.z);data[key+'UV'].push(...(axis?[p[axis],h]:[p.u,p.v]));}
  function tri(key,a,b,c,ha,hb,hc,top=true){
    const cross=(b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);
    if(top&&Math.abs(cross)<1e-8)return;
    if(top&&cross>0){[b,c]=[c,b];[hb,hc]=[hc,hb];}
    const axis=top?null:Math.max(a.u,b.u,c.u)-Math.min(a.u,b.u,c.u)>Math.max(a.v,b.v,c.v)-Math.min(a.v,b.v,c.v)?'u':'v';
    push(key,a,ha,axis);push(key,b,hb,axis);push(key,c,hc,axis);
  }
  // Continuous coping ring: exterior apron plus raised top and inner lip.
  const rim=y+.41,low=y-.035,deck=y+.027;
  for(let i=0;i<local.length;i++){
    const j=(i+1)%local.length,a=local[i],b=local[j],c=inner[j],d=inner[i];
    tri('coping',a,b,c,rim,rim,rim);tri('coping',a,c,d,rim,rim,rim);
    tri('wall',a,b,b,low,low,rim,false);tri('wall',a,b,a,low,rim,rim,false);
    tri('wall',d,c,c,deck,deck,rim,false);tri('wall',d,c,d,deck,rim,rim,false);
  }
  const tris=THREE.ShapeUtils.triangulateShape(inner.map(p=>new THREE.Vector2(p.u,p.v)),[]);
  const paleHeight=p=>{
    const across=THREE.MathUtils.clamp((p.v-v)/Math.max(.1,V*.5),-1,1);
    return y+.105+.13*(1-across*across);
  };
  const darkHeight=p=>y+.029+.035*Math.abs((p.u-split)/Math.max(1,U*.5));
  for(const ids of tris){
    const source=ids.map(i=>inner[i]);
    for(const side of [-1,1]){
      const southern=(side<0)===southAtU0,key=southern?'pale':'dark',fn=southern?paleHeight:darkHeight;
      const poly=clip(source,'u',split,side>0);
      // Clip small cross-roof bands so a subtle shallow crown is represented
      // by geometry, not invented steep roof sections or a normal-only effect.
      const count=southern?8:1;
      for(let k=0;k<count;k++){
        let part=clip(poly,'v',v0+V*k/count,true);
        part=clip(part,'v',v0+V*(k+1)/count,false);
        if(part.length<3)continue;
        for(let j=1;j+1<part.length;j++){
          const a=part[0],b=part[j],c=part[j+1];tri(key,a,b,c,fn(a),fn(b),fn(c));
        }
      }
    }
    // A narrow pale transverse coping/reveal at the waist ties the lobes
    // together. Clipping to the inset shape avoids a seam outside the roof.
    const part=clip(clip(source,'u',split-.085,true),'u',split+.085,false);
    for(let j=1;j+1<part.length;j++)tri('joint',part[0],part[j],part[j+1],y+.275,y+.275,y+.275);
    for(let i=0;i<part.length;i++){
      const a=part[i],b=part[(i+1)%part.length];
      for(const side of [-1,1])if(Math.abs(a.u-split-side*.085)<1e-6&&Math.abs(b.u-split-side*.085)<1e-6&&Math.abs(b.v-a.v)>.001){
        const fn=(side<0)===southAtU0?paleHeight:darkHeight;
        tri('wall',a,b,b,fn(a),fn(b),y+.275,false);
        tri('wall',a,b,a,fn(a),y+.275,y+.275,false);
      }
    }
  }
  return data;
}
export function addCampusRoof(group,points,lm,surfaces){
  const profile=roofProfiles[lm.id];if(!profile)return;
  const y=lm.height+.23,frame=roofFrame(points);if(!frame)return;
  const {u0,u1,v0,v1,local}=frame,U=u1-u0,V=v1-v0,u=(u0+u1)/2,v=(v0+v1)/2;
  const bounded=(cu,cv,w,d)=>[-1,1].every(x=>[-1,1].every(z=>inside({u:cu+x*w/2,v:cv+z*d/2},local)));
  const mk=(key,extra={})=>surfaces.base(key,{side:THREE.DoubleSide,...extra});
  const slab=(key='roof')=>{
    const data=foldedRoofGeometry(points,'v',1,0,y);
    if(data)meshFrom(data.roof,data.roofUV,mk(key),group);
  };
  const parapet=(height=.55,thickness=.25)=>{
    const mat=mk('ivory');
    for(let i=0;i<local.length;i++){
      const a=local[i],b=local[(i+1)%local.length],dx=b.u-a.u,dz=b.v-a.v,l=Math.hypot(dx,dz);
      if(l<.1)continue;
      const m=box(group,frame,[(a.u+b.u)/2,y+height/2,(a.v+b.v)/2],[l+.08,height,thickness],mat);
      m.rotation.y-=Math.atan2(dz,dx);
    }
  };
  const metal=(axis,folds,rise,key)=>{
    const data=foldedRoofGeometry(points,axis,folds,rise,y);
    if(!data)return;
    meshFrom(data.roof,data.roofUV,mk(key,{roughness:.7,metalness:.12}),group);
    meshFrom(data.side,data.sideUV,mk('ivory'),group);
  };
  switch(profile.type){
    case 'crown': {
      slab();parapet(.85,.38);
      const w=U*.18,d=V*.52,core=mk('ivory');
      for(const side of [-1,1]){
        const cu=u+side*U*.33;
        if(bounded(cu,v,w,d))box(group,frame,[cu,y+1.9,v],[w,3.8,d],core);
      }
      // Open-sided, raised canopy across central portion, pale steel roof and
      // slender columns, rather than the old generic rooftop box.
      const cw=U*.59,cd=V*.43;
      if(bounded(u,v,cw,cd)){
        const steel=mk('roofMetal',{metalness:.48,roughness:.42});
        for(const a of [-1,1])for(const b of [-1,1])box(group,frame,[u+a*cw*.42,y+1.5,v+b*cd*.42],[.26,3,.26],steel);
        box(group,frame,[u,y+3.05,v],[cw,.30,cd],steel);
        for(let i=-2;i<=2;i++)box(group,frame,[u+i*cw*.18,y+2.73,v],[.15,.28,cd],steel);
        box(group,frame,[u,y+.4,v],[cw*.8,.8,cd*.77],mk('ivory'));
      }break;
    }
    case 'hyslop': {
      // Pale shallow roof plane and low edge following the mapped rectangle.
      metal('v',1,.19,'roofMetal');parapet(.25,.16);
      // Clerestory monitor along the centre line, highest at mid-length, with
      // white fins facing the court side and a roof plane falling to the west.
      const e=frame.vx>0?1:-1,edge=v-e*V*.49,rise=2.3,roof=[],roofUV=[],face=[],faceUV=[];
      const top=t=>y+.24+rise*(1-Math.abs(2*t-1)),at=(t,vv,h)=>{const p=frame.world(u0+U*(.02+.96*t),vv);return [p.x,h,p.z];};
      for(const [a,b] of [[0,.5],[.5,1]]){
        const q=[at(a,v,top(a)),at(b,v,top(b)),at(b,edge,y+.22),at(a,edge,y+.22)];for(const i of [0,1,2,0,2,3]){roof.push(...q[i]);roofUV.push(i<2?0:V/2,(i===0||i===3?a:b)*U);}
        const w=[at(a,v,y+.1),at(b,v,y+.1),at(b,v,top(b)),at(a,v,top(a))];for(const i of [0,1,2,0,2,3]){face.push(...w[i]);faceUV.push((i===0||i===3?a:b)*U,i<2?0:rise);}
      }
      meshFrom(roof,roofUV,mk('roofMetal',{color:0xf2f4e2}),group);meshFrom(face,faceUV,mk('stone',{color:0x6d6a64}),group);
      const fins=Math.round(U/1.15),fin=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mk('ivory',{color:0xffffff}),fins),o=new THREE.Object3D();
      for(let i=0;i<fins;i++){const t=(i+.5)/fins,h=Math.max(.12,top(t)-y-.1),p=frame.world(u0+U*(.02+.96*t),v+e*.16);o.position.set(p.x,y+.1+h/2,p.z);o.rotation.y=frame.angle;o.scale.set(.34,h,.30);o.updateMatrix();fin.setMatrixAt(i,o.matrix);}
      fin.castShadow=fin.receiveShadow=true;group.add(fin);
      break;
    }
    case 'science': {
      // Aerial-derived two-part roof: pale gently crowned southern deck,
      // weathered darker recessed northern deck, distinct raised edge.
      const data=scienceRoofGeometry(points,y);if(!data)break;
      const add=(key,material,name)=>{
        const mesh=meshFrom(data[key],data[key+'UV'],material,group);
        if(mesh)mesh.name=name;
      };
      const finish=key=>surfaces.science.material(key,{side:THREE.DoubleSide});
      add('pale',finish('roofPale'),'Science Theatre pale shallow roof');
      add('dark',finish('roofDark'),'Science Theatre dark recessed roof');
      add('coping',finish('fascia'),'Science Theatre continuous rounded coping');
      add('wall',finish('fascia'),'Science Theatre roof coping returns');
      add('joint',finish('fascia'),'Science Theatre transverse roof joint');
      const su=u+(data.southAtU0?-1:1)*U*.25;
      if(bounded(su,v,1.6,1.6)){
        // Small pale raised protrusion in the reference aerial; exact
        // hardware type and dimensions are unverified.
        const p=frame.world(su,v),cap=surfaces.science.material('fascia');
        for(const [name,r0,r1,height,cy] of [
          ['Roof protrusion base',.55,.68,.12,y+.29],
          ['Roof protrusion shaft',.36,.42,.27,y+.45],
          ['Roof protrusion rounded cap',.37,.45,.13,y+.64]
        ]){
          const vent=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,height,20),cap);
          vent.name='Science Theatre '+name;vent.position.set(p.x,cy,p.z);
          vent.castShadow=true;vent.receiveShadow=true;group.add(vent);
        }
      }
      break;
    }
    case 'folded': metal('u',Math.max(3,Math.min(9,Math.round(U/5.6))),Math.min(2.2,U*.07),'roofMetal');break;
    case 'gable': metal('v',1,Math.min(1.7,V*.075),'roofBlue');break;
    case 'double': metal('v',2,Math.min(2.2,V*.10),'roofMetal');break;
    case 'hall': metal('v',1,Math.min(1.25,V*.055),'roofMetal');break;
    case 'terrace': {
      slab();parapet(.7,.3);
      const w=U*.30,d=V*.52;
      if(bounded(u-U*.18,v,w,d)){
        box(group,frame,[u-U*.18,y+.32,v],[w,.64,d],mk('ivory'));
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>frame.world(u-U*.18+a*w/2,v+b*d/2));
        const data=foldedRoofGeometry(corners,'v',1,.85,y+.65);
        if(data){meshFrom(data.roof,data.roofUV,mk('roofMetal'),group);meshFrom(data.side,data.sideUV,mk('ivory'),group);}
      }break;
    }
  }
}
