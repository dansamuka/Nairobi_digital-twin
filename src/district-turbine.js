// The three helical wind turbines on the Britam Tower mast: slender blades wound round the shaft.
export function addTurbine(m,c,y0,y1,radius){
  const each=(y1-y0)/3;
  for(let k=0;k<3;k++)for(let b=0;b<3;b++){const n=16;for(let i=0;i<n;i++){const t=(i+.5)/n,a=b*2.094+t*2.4+k*.6,r=radius*Math.sin(Math.PI*(.12+.76*t));m.box('steel',[c.x+Math.cos(a)*r,y0+each*(k+t),c.z+Math.sin(a)*r],[.16,each/n+.12,.55],-a);}}
}
