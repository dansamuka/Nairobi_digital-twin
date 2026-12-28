// Lines and ribbons shared by the campus and CBD street models.
import * as THREE from 'three';

export function distanceToRoute(p,route){
  let min=Infinity;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    min=Math.min(min,Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t));
  }
  return min;
}
export function atDistance(route,t){
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=Math.hypot(b.x-a.x,b.z-a.z);
    if(d<.01)continue;
    if(t<=d){const ux=(b.x-a.x)/d,uz=(b.z-a.z)/d;return {x:a.x+t*ux,z:a.z+t*uz,ux,uz,angle:Math.atan2(ux,uz)};}
    t-=d;
  }
  return null;
}
export const length=route=>route.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-route[i].x,p.z-route[i].z),0);
export function offsetRoute(route,offset){
  const closed=route.length>3&&Math.hypot(route[0].x-route.at(-1).x,route[0].z-route.at(-1).z)<.01;
  return route.map((p,i)=>{
    const a=route[closed&&i===0?route.length-2:Math.max(0,i-1)],b=route[closed&&i===route.length-1?1:Math.min(route.length-1,i+1)],d=Math.hypot(b.x-a.x,b.z-a.z)||1;
    return {x:p.x+(b.z-a.z)/d*offset,z:p.z-(b.x-a.x)/d*offset,y:p.y};
  });
}
export function resample(route,step){
  const n=Math.max(2,Math.ceil(length(route)/step)),total=length(route);
  return Array.from({length:n+1},(_,i)=>atDistance(route,Math.min(total-.001,total*i/n))).filter(Boolean).map(({x,z})=>({x,z}));
}
// Continuous mitered deck surface. Join vertices exactly at each OSM bend,
// rather than a row of overlapping boxes/cylinders; bevel sharp mitres.
export function ribbon(route,width,height=.15,thickness=.12){
  const positions=[],uv=[],left=offsetRoute(route,width/2),right=offsetRoute(route,-width/2);
  let len=0;
  function tri(a,b,c,ua,ub,uc){positions.push(...a,...b,...c);uv.push(...ua,...ub,...uc);}
  for(let i=1;i<route.length;i++){
    const d=Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z);if(d<.01)continue;
    const y=j=>typeof height==='function'?height(j):height;
    const p=(q,j,dy=0)=>[q[j].x,y(j)+dy,q[j].z];
    const a=p(left,i-1),b=p(right,i-1),c=p(right,i),d1=p(left,i);
    // Cross product for top triangles points upward in XZ.
    tri(a,b,c,[0,len],[width,len],[width,len+d]);
    tri(a,c,d1,[0,len],[width,len+d],[0,len+d]);
    if(thickness>0){
      const aa=p(left,i-1,-thickness),bb=p(right,i-1,-thickness),cc=p(right,i,-thickness),dd=p(left,i,-thickness);
      tri(aa,cc,bb,[0,len],[width,len+d],[width,len]);tri(aa,dd,cc,[0,len],[0,len+d],[width,len+d]);
      for(const [q,r] of [[left,right],[right,left]]){
        const s=p(q,i-1),t=p(q,i),ss=p(q,i-1,-thickness),tt=p(q,i,-thickness);
        tri(s,ss,tt,[len,0],[len,thickness],[len+d,thickness]);tri(s,tt,t,[len,0],[len+d,thickness],[len+d,0]);
      }
    }
    len+=d;
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return g;
}
