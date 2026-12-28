// Seeded, original PBR finishes for the historic science precinct.
// All appearance is procedural; no photos or measured material samples are used.
import * as THREE from 'three';
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function hash(x,y,seed){
  let h=Math.imul(x+seed*101,374761393)^Math.imul(y+seed*37,668265263);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(u,v,cells,seed){
  const fx=u*cells,fy=v*cells,x=Math.floor(fx),y=Math.floor(fy);
  const h=(a,b)=>hash(((a%cells)+cells)%cells,((b%cells)+cells)%cells,seed);
  return mix(mix(h(x,y),h(x+1,y),smooth(fx-x)),mix(h(x,y+1),h(x+1,y+1),smooth(fx-x)),smooth(fy-y));
}
function texture(bytes,size,colour,repeat){
  const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);
  t.colorSpace=colour?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
export const scienceFinishSpecs={
  concrete:{rgb:[179,175,160],seed:13,repeat:[1.6,1.6],kind:'concrete',roughness:.91,scale:.46},
  tubes:{rgb:[190,185,169],seed:37,repeat:[1,1],kind:'concrete',roughness:.89,scale:.57},
  aggregate:{rgb:[157,142,121],seed:61,repeat:[2,3],kind:'aggregate',roughness:.97,scale:.73},
  art:{rgb:[143,142,132],seed:89,repeat:[1,1],kind:'art',roughness:.95,scale:.51},
  fascia:{rgb:[193,191,179],seed:71,repeat:[.53,.53],kind:'concrete',roughness:.92,scale:.42},
  roofPale:{rgb:[179,178,165],seed:91,repeat:[.24,.24],kind:'roof',roughness:.92,scale:.34},
  roofDark:{rgb:[94,94,90],seed:122,repeat:[.24,.24],kind:'roof',roughness:.96,scale:.35}
};
function makeFinish(spec){
  const size=256,height=new Float32Array(size*size),colour=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,i=y*size+x,k=i*4;
    const broad=noise(u,v,4,spec.seed)-.5,medium=noise(u,v,16,spec.seed+1)-.5;
    const fine=noise(u,v,64,spec.seed+2)-.5,grain=hash(x,y,spec.seed+7)-.5;
    const fleck=Math.max(0,hash(x,y,spec.seed+9)-.87),aggregate=spec.kind==='aggregate';
    const roof=spec.kind==='roof',art=spec.kind==='art';
    // Broad stains and much finer mineral grain. Roof joints are subdued,
    // not a claim about the original roofing product or construction system.
    const seam=roof?Math.pow(Math.max(0,Math.cos(2*Math.PI*(u*4+v*.16))),76):0;
    const stain=Math.max(0,noise(u,v,8,spec.seed+3)-.57)*(roof?25:22);
    const shade=broad*(roof?14:16)+medium*(roof?11:16)+fine*(aggregate?35:roof?8:14)+grain*(aggregate?25:9)-stain-seam*12-fleck*(aggregate?175:80);
    for(let c=0;c<3;c++)colour[k+c]=Math.round(clamp(spec.rgb[c]+shade,0,255));
    colour[k+3]=255;
    height[i]=.48+medium*.08+fine*(aggregate?.22:.09)+grain*(aggregate?.10:.045)-fleck*(aggregate?.3:.10)-seam*.055;
    const r=Math.round(clamp(spec.roughness+medium*.12+fine*.10+(art?.02:0))*255);
    rough.set([r,r,r,255],k);
  }
  const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x+1,y)-at(x-1,y))*2.4,dy=(at(x,y+1)-at(x,y-1))*2.4;
    const n=1/Math.hypot(dx,dy,1),k=(y*size+x)*4;
    normal.set([Math.round((-.5*dx*n+.5)*255),Math.round((-.5*dy*n+.5)*255),Math.round((.5*n+.5)*255),255],k);
  }
  return {map:texture(colour,size,true,spec.repeat),normalMap:texture(normal,size,false,spec.repeat),roughnessMap:texture(rough,size,false,spec.repeat)};
}
export function createScienceFinishes(){
  const cache=new Map();
  // Allocation is lazy and textures are shared by all materials/instances.
  return {
    material(key,overrides={}){
      const spec=scienceFinishSpecs[key];if(!spec)throw new Error('Unknown science finish: '+key);
      if(!cache.has(key))cache.set(key,makeFinish(spec));
      return new THREE.MeshStandardMaterial({...cache.get(key),color:0xffffff,roughness:1,metalness:0,
        normalScale:new THREE.Vector2(spec.scale,spec.scale),...overrides});
    }
  };
}
