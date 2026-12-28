// Architectural roof profiles derived from the linked campus photographs.
// The shape, approximate pitch and materials are visual interpretations, not
// measured roof dimensions. Footprint clipping preserves mapped irregular ways.
import * as THREE from 'three';

export const roofProfiles={
  towers:{type:'crown',label:'Flat roof, taller east core and octagonal helipad',confidence:'Photo-referenced · rooftop plan inferred',source:'https://ipmo.uonbi.ac.ke/node/259'},
  taifa:{type:'hall',label:'Low-pitched auditorium massing',confidence:'Provisional · exterior roof not verified',source:'https://dca.uonbi.ac.ke/basic-page/taifa-hall'},
  gandhi:{type:'terrace',label:'Low pale gables along each wing',confidence:'Aerial-photo interpretation',source:'https://humanresource.uonbi.ac.ke/'},
  education:{type:'gable',label:'Light-blue shallow double-slope roof',confidence:'Aerial-photo interpretation',source:'https://humanresource.uonbi.ac.ke/'},
  library:{type:'double',label:'Brown sheeted wings around a white saw-tooth atrium roof',confidence:'Aerial-photo interpretation',source:'https://erepository.uonbi.ac.ke/items/ae4c210c-47f6-473c-a1e7-4b80bda6d713'},
  admin:{type:'folded',label:'Eight folded gables · green soffit · continuous pale zigzag fascia',confidence:'Photo-referenced · pitch and former library / administration identity inferred',source:'https://erepository.uonbi.ac.ke/server/api/core/bitstreams/08110ce3-2e25-49b8-a1e6-13c85d166618/content#page=2'},
  hyslop:{type:'hyslop',label:'Pale roof with a raised central clerestory, highest at mid-length',confidence:'Photo-referenced roofline and aerial appearance; pitch estimated',source:'https://humanresource.uonbi.ac.ke/'},
  'science-theatre':{type:'science',label:'Waisted roof dish behind a raised pale coping, with a mushroom vent and darker roofing at the flared end',confidence:'Photo-referenced from the campus aerial; levels estimated',source:'https://humanresource.uonbi.ac.ke/'}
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
export function clip(poly,axis,limit,keepAbove){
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
    case 'folded': metal('u',7,1.75,'roofMetal');break;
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
